/* HTML5 Canvas renderer for the offline coupled-pendulum studio. */
(function attachRenderer(root) {
  root.CPLRenderer = (function createRenderer() {
    'use strict';

    const colors = {
      ink: '#18212f',
      muted: '#667085',
      grid: '#dfe5ee',
      frame: '#556274',
      beam: '#7b5e45',
      a: '#e76f51',
      b: '#2a9d8f',
      total: '#22223b',
      qs: '#4361ee',
      qa: '#9b5de5',
      spring: '#687d12'
    };

    function line(ctx, x1, y1, x2, y2, color, width) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width || 1;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    function text(ctx, value, x, y, color, size, align) {
      ctx.fillStyle = color || colors.ink;
      ctx.font = (size || 12) + 'px ui-monospace, SFMono-Regular, Consolas, monospace';
      ctx.textAlign = align || 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(value, x, y);
    }

    function drawFrame(ctx, cx, pivotY, scale) {
      const halfBase = 80 * scale;
      const baseY = pivotY + 65.5 * scale;
      ctx.lineCap = 'round';
      line(ctx, cx - halfBase, baseY, cx + halfBase, baseY, colors.frame, 8);
      for (const sx of [-1, 1]) {
        const x = cx + sx * 64 * scale;
        const apexY = pivotY - 4.5 * scale;
        line(ctx, x - 34 * scale, baseY, x, apexY, colors.frame, 5);
        line(ctx, x + 34 * scale, baseY, x, apexY, colors.frame, 5);
      }
      line(ctx, cx - 62 * scale, pivotY - 0.5 * scale, cx + 62 * scale, pivotY - 0.5 * scale, colors.beam, 9);
    }

    function drawSerpentine(ctx, a, b, phase, color) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const nx = -uy;
      const ny = ux;
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      const steps = 72;
      for (let i = 0; i <= steps; i += 1) {
        const t = i / steps;
        const taper = Math.sin(Math.PI * t);
        const wave = Math.sin(3 * 2 * Math.PI * t + phase) * 8 * taper;
        const x = a.x + dx * t + nx * wave;
        const y = a.y + dy * t + ny * wave;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    function drawPendulum(ctx, pivot, lengthPx, angle, color, label) {
      const bob = {
        x: pivot.x + lengthPx * Math.sin(angle),
        y: pivot.y + lengthPx * Math.cos(angle)
      };
      line(ctx, pivot.x, pivot.y, bob.x, bob.y, color, 5);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(bob.x, bob.y, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.beginPath();
      ctx.arc(bob.x, bob.y, 8, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, label, bob.x - 5, bob.y + 4, '#173042', 11);
      return bob;
    }

    function drawPlotFrame(ctx, box, title, yLabel) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(box.x, box.y, box.w, box.h);
      ctx.strokeStyle = colors.grid;
      ctx.lineWidth = 1;
      ctx.strokeRect(box.x, box.y, box.w, box.h);
      for (let i = 1; i < 4; i += 1) {
        const y = box.y + (box.h * i) / 4;
        line(ctx, box.x, y, box.x + box.w, y, colors.grid, 0.7);
      }
      text(ctx, title, box.x + 8, box.y + 16, colors.ink, 12);
      text(ctx, yLabel, box.x + 8, box.y + box.h - 8, colors.muted, 10);
    }

    function plotSeries(ctx, box, history, pick, color, scale) {
      if (history.length < 2) return;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      const n = history.length;
      for (let i = 0; i < n; i += 1) {
        const x = box.x + (box.w * i) / (n - 1);
        const value = pick(history[i]);
        const y = box.y + box.h / 2 - value * scale;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    function drawPlots(ctx, width, height, history, amplitude) {
      const top = Math.round(height * 0.52);
      const gap = 14;
      const boxW = (width - gap * 3) / 2;
      const boxH = height - top - gap * 1.5;
      const energyBox = { x: gap, y: top + gap / 2, w: boxW, h: boxH };
      const modeBox = { x: gap * 2 + boxW, y: top + gap / 2, w: boxW, h: boxH };
      drawPlotFrame(ctx, energyBox, 'individual vs total mechanical energy', 'centered, normalized');
      drawPlotFrame(ctx, modeBox, 'normal-mode coordinate decomposition', '(q1+q2)/2 and (q1-q2)/2');

      const maxEnergy = Math.max(1e-12, ...history.map((h) => Math.max(h.eA, h.eB, h.total)));
      const eScale = (energyBox.h * 0.42) / maxEnergy;
      const totalMean = history.reduce((sum, h) => sum + h.total, 0) / Math.max(1, history.length);
      plotSeries(ctx, energyBox, history, (h) => h.eA - totalMean / 2, colors.a, eScale);
      plotSeries(ctx, energyBox, history, (h) => h.eB - totalMean / 2, colors.b, eScale);
      plotSeries(ctx, energyBox, history, (h) => h.total - totalMean, colors.total, eScale * 8);

      const qScale = (modeBox.h * 0.38) / Math.max(amplitude, 1e-9);
      plotSeries(ctx, modeBox, history, (h) => h.qs, colors.qs, qScale);
      plotSeries(ctx, modeBox, history, (h) => h.qa, colors.qa, qScale);
    }

    function draw(canvas, model) {
      const ctx = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = '#fbfcfe';
      ctx.fillRect(0, 0, width, height);

      const cx = width / 2;
      const pivotY = Math.round(height * 0.16);
      const scale = Math.min(4.2, (height * 0.34) / 65.5, (width * 0.82) / 160);
      const lengthPx = model.geomLengthMm * scale;
      const halfSeparationPx = 20 * scale;
      drawFrame(ctx, cx, pivotY, scale);

      const pivotA = { x: cx - halfSeparationPx, y: pivotY };
      const pivotB = { x: cx + halfSeparationPx, y: pivotY };
      ctx.fillStyle = colors.ink;
      for (const p of [pivotA, pivotB]) {
        ctx.beginPath();
        ctx.moveTo(p.x - 8, p.y - 7);
        ctx.lineTo(p.x, p.y + 2);
        ctx.lineTo(p.x + 8, p.y - 7);
        ctx.strokeStyle = colors.ink;
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      const bobA = drawPendulum(ctx, pivotA, lengthPx, model.state[0], colors.a, 'A');
      const bobB = drawPendulum(ctx, pivotB, lengthPx, model.state[1], colors.b, 'B');

      const attachLength = lengthPx * model.params.heightRatio;
      const attachA = {
        x: pivotA.x + attachLength * Math.sin(model.state[0]),
        y: pivotA.y + attachLength * Math.cos(model.state[0])
      };
      const attachB = {
        x: pivotB.x + attachLength * Math.sin(model.state[1]),
        y: pivotB.y + attachLength * Math.cos(model.state[1])
      };
      drawSerpentine(ctx, attachA, attachB, model.time * 0.15, colors.spring);

      const e = model.energy;
      const maxOwn = Math.max(e.pendulumA + e.pendulumB, 1e-12);
      const barW = 70;
      const barH = 8;
      ctx.fillStyle = '#e7ebf1';
      ctx.fillRect(bobA.x - barW / 2, bobA.y + 26, barW, barH);
      ctx.fillRect(bobB.x - barW / 2, bobB.y + 26, barW, barH);
      ctx.fillStyle = colors.a;
      ctx.fillRect(bobA.x - barW / 2, bobA.y + 26, barW * e.pendulumA / maxOwn, barH);
      ctx.fillStyle = colors.b;
      ctx.fillRect(bobB.x - barW / 2, bobB.y + 26, barW * e.pendulumB / maxOwn, barH);

      text(ctx, 't = ' + model.time.toFixed(2) + ' s', 18, 28, colors.ink, 14);
      text(ctx, 'small-angle exact linear normal modes; bridge referred stiffness k_eff=k(h/L)^2', 18, 48, colors.muted, 12);
      text(ctx, 'q1=' + model.state[0].toFixed(4) + ' rad   q2=' + model.state[1].toFixed(4) + ' rad', 18, 68, colors.muted, 12);
      drawPlots(ctx, width, height, model.history, model.amplitude);
    }

    return { draw };
  })();
})(typeof self !== 'undefined' ? self : globalThis);
