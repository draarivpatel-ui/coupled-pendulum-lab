/* Exact linear coupled-pendulum normal modes and deterministic RK4 integration. */
(function attachPhysics(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.CPLPhysics = factory();
  }
})(typeof self !== 'undefined' ? self : globalThis, function createPhysics() {
  'use strict';

  const DEFAULTS = Object.freeze({
    length: 0.050,
    mass: 0.018,
    gravity: 9.80665,
    bridgeStiffness: 2.4,
    heightRatio: 0.45
  });

  function finitePositive(value, name) {
    if (!Number.isFinite(value) || value <= 0) throw new RangeError(name + ' must be positive and finite');
    return value;
  }

  function normalizeParams(input) {
    const p = Object.assign({}, DEFAULTS, input || {});
    finitePositive(p.length, 'length');
    finitePositive(p.mass, 'mass');
    finitePositive(p.gravity, 'gravity');
    finitePositive(p.bridgeStiffness, 'bridgeStiffness');
    if (!Number.isFinite(p.heightRatio) || p.heightRatio <= 0 || p.heightRatio >= 1) {
      throw new RangeError('heightRatio h/L must be finite and strictly between 0 and 1');
    }
    return Object.freeze({
      length: p.length,
      mass: p.mass,
      gravity: p.gravity,
      bridgeStiffness: p.bridgeStiffness,
      heightRatio: p.heightRatio
    });
  }

  function effectiveCouplingStiffness(paramsInput) {
    const p = normalizeParams(paramsInput);
    // A bridge spring of stiffness k attached at fractional rod height r=h/L
    // is referred to bob displacement by k_eff = k r^2.
    return p.bridgeStiffness * p.heightRatio * p.heightRatio;
  }

  function normalModeFrequencies(paramsInput) {
    const p = normalizeParams(paramsInput);
    const kEff = effectiveCouplingStiffness(p);
    const omegaS = Math.sqrt(p.gravity / p.length);
    const omegaA = Math.sqrt(p.gravity / p.length + (2 * kEff) / p.mass);
    return {
      symmetric: omegaS,
      antisymmetric: omegaA,
      kEff,
      separation: omegaA - omegaS
    };
  }

  function beatPeriod(paramsInput) {
    const modes = normalModeFrequencies(paramsInput);
    return (2 * Math.PI) / (modes.antisymmetric - modes.symmetric);
  }

  function derivatives(state, paramsInput) {
    const p = normalizeParams(paramsInput);
    const kEff = effectiveCouplingStiffness(p);
    const q1 = state[0];
    const q2 = state[1];
    const w1 = state[2];
    const w2 = state[3];
    const pend = p.gravity / p.length;
    const coupling = kEff / p.mass;
    return [
      w1,
      w2,
      -pend * q1 - coupling * (q1 - q2),
      -pend * q2 - coupling * (q2 - q1)
    ];
  }

  function addScaled(state, derivative, scale) {
    return state.map((value, i) => value + derivative[i] * scale);
  }

  function rk4Step(state, dt, params) {
    if (!Number.isFinite(dt) || dt <= 0) throw new RangeError('dt must be positive and finite');
    const k1 = derivatives(state, params);
    const k2 = derivatives(addScaled(state, k1, dt / 2), params);
    const k3 = derivatives(addScaled(state, k2, dt / 2), params);
    const k4 = derivatives(addScaled(state, k3, dt), params);
    return state.map((value, i) => value + (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
  }

  function integrate(stateInput, dt, steps, params) {
    if (!Number.isInteger(steps) || steps < 0) throw new RangeError('steps must be a non-negative integer');
    let state = stateInput.slice();
    const trace = new Array(steps + 1);
    trace[0] = state.slice();
    for (let i = 0; i < steps; i += 1) {
      state = rk4Step(state, dt, params);
      trace[i + 1] = state.slice();
    }
    return { state, trace };
  }

  function energy(state, paramsInput) {
    const p = normalizeParams(paramsInput);
    const kEff = effectiveCouplingStiffness(p);
    const q1 = state[0];
    const q2 = state[1];
    const w1 = state[2];
    const w2 = state[3];
    const kinetic1 = 0.5 * p.mass * p.length * p.length * w1 * w1;
    const kinetic2 = 0.5 * p.mass * p.length * p.length * w2 * w2;
    const gravity1 = 0.5 * p.mass * p.gravity * p.length * q1 * q1;
    const gravity2 = 0.5 * p.mass * p.gravity * p.length * q2 * q2;
    const coupling = 0.5 * kEff * p.length * p.length * (q1 - q2) * (q1 - q2);
    const own1 = kinetic1 + gravity1;
    const own2 = kinetic2 + gravity2;
    return {
      kinetic1,
      kinetic2,
      gravity1,
      gravity2,
      coupling,
      pendulumA: own1 + coupling / 2,
      pendulumB: own2 + coupling / 2,
      total: own1 + own2 + coupling
    };
  }

  function normalModeCoordinates(state) {
    return {
      symmetric: (state[0] + state[1]) / 2,
      antisymmetric: (state[0] - state[1]) / 2,
      symmetricVelocity: (state[2] + state[3]) / 2,
      antisymmetricVelocity: (state[2] - state[3]) / 2
    };
  }

  function analyticSingleDisplacementState(t, amplitude, paramsInput) {
    const p = normalizeParams(paramsInput);
    const modes = normalModeFrequencies(p);
    const qs = (amplitude / 2) * Math.cos(modes.symmetric * t);
    const qa = (amplitude / 2) * Math.cos(modes.antisymmetric * t);
    const vs = -(amplitude / 2) * modes.symmetric * Math.sin(modes.symmetric * t);
    const va = -(amplitude / 2) * modes.antisymmetric * Math.sin(modes.antisymmetric * t);
    return [qs + qa, qs - qa, vs + va, vs - va];
  }

  function energyDrift(trace, params) {
    if (!trace.length) throw new RangeError('trace must not be empty');
    const e0 = energy(trace[0], params).total;
    let maxAbsolute = 0;
    let maxRelative = 0;
    for (const state of trace) {
      const e = energy(state, params).total;
      const absolute = Math.abs(e - e0);
      maxAbsolute = Math.max(maxAbsolute, absolute);
      maxRelative = Math.max(maxRelative, absolute / Math.max(Math.abs(e0), 1e-300));
    }
    return { initial: e0, maxAbsolute, maxRelative };
  }

  return {
    DEFAULTS,
    normalizeParams,
    effectiveCouplingStiffness,
    normalModeFrequencies,
    beatPeriod,
    derivatives,
    rk4Step,
    integrate,
    energy,
    normalModeCoordinates,
    analyticSingleDisplacementState,
    energyDrift
  };
});
