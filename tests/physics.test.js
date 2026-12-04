'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const physics = require('../src/physics.js');

function closeTo(actual, expected, tolerance = 1e-10) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `expected ${actual} to be within ${tolerance} of ${expected}`);
}

const params = {
  length: 0.5,
  mass: 2,
  gravity: 9.8,
  bridgeStiffness: 3,
  heightRatio: 0.5
};

test('normal-mode eigenfrequencies match exact coupled-oscillator equations', () => {
  const modes = physics.normalModeFrequencies(params);
  closeTo(modes.kEff, 0.75);
  closeTo(modes.symmetric, Math.sqrt(9.8 / 0.5));
  closeTo(modes.antisymmetric, Math.sqrt(9.8 / 0.5 + 2 * 0.75 / 2));
  assert.ok(modes.antisymmetric > modes.symmetric);
});

test('coupling height ratio enters effective stiffness as k(h/L)^2', () => {
  closeTo(physics.effectiveCouplingStiffness(params), 3 * 0.25);
  closeTo(physics.effectiveCouplingStiffness(Object.assign({}, params, { heightRatio: 0.25 })), 3 * 0.0625);
});

test('beat period is exactly 2*pi divided by eigenfrequency separation', () => {
  const modes = physics.normalModeFrequencies(params);
  closeTo(physics.beatPeriod(params), (2 * Math.PI) / (modes.antisymmetric - modes.symmetric));
});

test('normal-mode coordinate decomposition is exact', () => {
  const q = physics.normalModeCoordinates([0.12, -0.04, 0.3, 0.1]);
  closeTo(q.symmetric, 0.04);
  closeTo(q.antisymmetric, 0.08);
  closeTo(q.symmetricVelocity, 0.2);
  closeTo(q.antisymmetricVelocity, 0.1);
});

test('symmetric initial condition excites only the symmetric mode acceleration', () => {
  const state = [0.1, 0.1, 0, 0];
  const d = physics.derivatives(state, params);
  closeTo(d[2], -(9.8 / 0.5) * 0.1);
  closeTo(d[3], d[2]);
});

test('antisymmetric initial condition excites only the antisymmetric mode acceleration', () => {
  const state = [0.1, -0.1, 0, 0];
  const d = physics.derivatives(state, params);
  const wa2 = 9.8 / 0.5 + 2 * physics.effectiveCouplingStiffness(params) / 2;
  closeTo(d[2], -wa2 * 0.1);
  closeTo(d[3], wa2 * 0.1);
});

test('RK4 trajectory agrees with the analytic normal-mode solution', () => {
  const initial = [0.12, 0, 0, 0];
  const dt = 0.0001;
  const steps = 10000;
  const result = physics.integrate(initial, dt, steps, params);
  const exact = physics.analyticSingleDisplacementState(1, 0.12, params);
  for (let i = 0; i < 4; i += 1) closeTo(result.state[i], exact[i], 2e-7);
});

test('RK4 total mechanical energy drift remains below 1e-6 relative', () => {
  const initial = [0.12, 0, 0, 0];
  const result = physics.integrate(initial, 0.0001, 20000, params);
  const drift = physics.energyDrift(result.trace, params);
  assert.ok(drift.maxRelative < 1e-6, `relative drift ${drift.maxRelative}`);
  assert.ok(drift.maxAbsolute < 1e-8, `absolute drift ${drift.maxAbsolute}`);
});

test('energy decomposition partitions coupling energy without changing total', () => {
  const state = [0.08, -0.02, 0.01, -0.03];
  const e = physics.energy(state, params);
  closeTo(e.pendulumA + e.pendulumB, e.total, 1e-14);
  assert.ok(e.coupling > 0);
  assert.ok(e.total > 0);
});

test('invalid physical parameters are rejected deterministically', () => {
  assert.throws(() => physics.normalizeParams({ length: 0 }), /length/);
  assert.throws(() => physics.normalizeParams({ heightRatio: 1 }), /heightRatio/);
  assert.throws(() => physics.rk4Step([0, 0, 0, 0], 0, params), /dt/);
});
