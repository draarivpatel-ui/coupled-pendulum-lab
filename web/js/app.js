/* Offline application wiring: controls, RK4 animation, plots, and exports. */
(function attachApp() {
  'use strict';

  const physics = window.CPLPhysics;
  const geometry = window.CPLGeometry;
  const stl = window.CPLSTL;
  const svgExport = window.CPLSVG;
  const renderer = window.CPLRenderer;

  const el = {};
  for (const id of [
    'studio', 'length', 'mass', 'stiffness', 'heightRatio', 'angle', 'speed',
    'lengthOut', 'massOut', 'stiffnessOut', 'heightOut', 'angleOut', 'speedOut',
    'omegaS', 'omegaA', 'beat', 'kEff', 'drift', 'pause', 'reset', 'exportStl', 'exportSvg'
  ]) el[id] = document.getElementById(id);

  let running = true;
  let state = [0, 0, 0, 0];
  let time = 0;
  let history = [];
  let initialEnergy = 1;
  let lastStamp = 0;

  function readInputs() {
    return {
      geomLengthMm: Number(el.length.value),
      amplitude: Number(el.angle.value) * Math.PI / 180,
      speed: Number(el.speed.value),
      params: {
        length: Number(el.length.value) / 1000,
        mass: Number(el.mass.value) / 1000,
        gravity: 9.80665,
        bridgeStiffness: Number(el.stiffness.value),
        heightRatio: Number(el.heightRatio.value)
      }
    };
  }

  function updateOutputs() {
    const input = readInputs();
    el.lengthOut.value = el.length.value + ' mm';
    el.massOut.value = el.mass.value + ' g';
    el.stiffnessOut.value = Number(el.stiffness.value).toFixed(1) + ' N/m';
    el.heightOut.value = Number(el.heightRatio.value).toFixed(2);
    el.angleOut.value = Number(el.angle.value).toFixed(2).replace(/\.00$/, '') + ' deg';
    el.speedOut.value = input.speed.toFixed(1) + '×';
    const modes = physics.normalModeFrequencies(input.params);
    el.omegaS.textContent = modes.symmetric.toFixed(4) + ' rad/s';
    el.omegaA.textContent = modes.antisymmetric.toFixed(4) + ' rad/s';
    el.beat.textContent = physics.beatPeriod(input.params).toFixed(4) + ' s';
    el.kEff.textContent = modes.kEff.toFixed(5) + ' N/m';
  }

  function reset() {
    const input = readInputs();
    state = [input.amplitude, 0, 0, 0];
    time = 0;
    history = [];
    initialEnergy = physics.energy(state, input.params).total;
    pushHistory(input);
  }

  function pushHistory(input) {
    const e = physics.energy(state, input.params);
    const q = physics.normalModeCoordinates(state);
    history.push({
      t: time,
      eA: e.pendulumA,
      eB: e.pendulumB,
      total: e.total,
      qs: q.symmetric,
      qa: q.antisymmetric
    });
    if (history.length > 900) history.splice(0, history.length - 900);
  }

  function resizeCanvas() {
    const ratio = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    const rect = el.studio.getBoundingClientRect();
    const width = Math.max(640, Math.round(rect.width * ratio));
    const height = Math.max(520, Math.round(rect.height * ratio));
    if (el.studio.width !== width || el.studio.height !== height) {
      el.studio.width = width;
      el.studio.height = height;
    }
  }

  function advance(realDt) {
    const input = readInputs();
    const target = Math.min(0.05, realDt) * input.speed;
    const dt = 0.0005;
    const steps = Math.max(1, Math.round(target / dt));
    for (let i = 0; i < steps; i += 1) {
      state = physics.rk4Step(state, dt, input.params);
      time += dt;
    }
    pushHistory(input);
    const current = physics.energy(state, input.params).total;
    const drift = Math.abs(current - initialEnergy) / Math.max(initialEnergy, 1e-300);
    el.drift.textContent = drift.toExponential(2);
    return input;
  }

  function frame(stamp) {
    resizeCanvas();
    const realDt = lastStamp ? (stamp - lastStamp) / 1000 : 1 / 60;
    lastStamp = stamp;
    const input = running ? advance(realDt) : readInputs();
    renderer.draw(el.studio, {
      state,
      time,
      params: input.params,
      geomLengthMm: input.geomLengthMm,
      amplitude: input.amplitude,
      energy: physics.energy(state, input.params),
      history
    });
    window.requestAnimationFrame(frame);
  }

  function download(filename, blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportStl() {
    const input = readInputs();
    const kit = geometry.generateKit({
      heightRatio: input.params.heightRatio,
      pendulumLength: input.geomLengthMm
    });
    const encoded = stl.encodeBinarySTL(kit.assembly.triangles, 'coupled-pendulum-assembly-preview');
    download('coupled-pendulum-assembly-preview.stl', new Blob([encoded], { type: 'model/stl' }));
  }

  function exportSvg() {
    const input = readInputs();
    const source = svgExport.generateTemplateSVG({
      heightRatio: input.params.heightRatio,
      pendulumLength: input.geomLengthMm
    });
    download('coupled-pendulum-layout-template.svg', new Blob([source], { type: 'image/svg+xml' }));
  }

  for (const input of [el.length, el.mass, el.stiffness, el.heightRatio, el.angle]) {
    input.addEventListener('input', () => {
      updateOutputs();
      if (input === el.angle || input === el.length || input === el.mass || input === el.stiffness || input === el.heightRatio) reset();
    });
  }
  el.speed.addEventListener('input', updateOutputs);
  el.pause.addEventListener('click', () => {
    running = !running;
    el.pause.textContent = running ? 'Pause' : 'Resume';
  });
  el.reset.addEventListener('click', reset);
  el.exportStl.addEventListener('click', exportStl);
  el.exportSvg.addEventListener('click', exportSvg);
  window.addEventListener('resize', resizeCanvas);

  updateOutputs();
  reset();
  window.requestAnimationFrame(frame);
})();
