/* Deterministic SVG template export for layout, drilling, and inspection. */
(function attachSvg(root, factory) {
  if (typeof module === 'object' && module.exports) {
    const geometry = require('./geometry.js');
    module.exports = factory(geometry);
  } else {
    root.CPLSVG = factory(root.CPLGeometry);
  }
})(typeof self !== 'undefined' ? self : globalThis, function createSvgExport(geometry) {
  'use strict';

  function fmt(value) {
    return Number(value).toFixed(3).replace(/\.000$/, '').replace(/(\.\d*?)0+$/, '$1');
  }

  function attrs(values) {
    return Object.keys(values).sort().map((key) => key + '="' + values[key] + '"').join(' ');
  }

  function rect(x, y, width, height, extra) {
    return '  <rect ' + attrs(Object.assign({
      x: fmt(x), y: fmt(y), width: fmt(width), height: fmt(height), fill: 'none'
    }, extra || {})) + '/>';
  }

  function line(x1, y1, x2, y2, extra) {
    return '  <line ' + attrs(Object.assign({
      x1: fmt(x1), y1: fmt(y1), x2: fmt(x2), y2: fmt(y2)
    }, extra || {})) + '/>';
  }

  function circle(cx, cy, r, extra) {
    return '  <circle ' + attrs(Object.assign({
      cx: fmt(cx), cy: fmt(cy), r: fmt(r), fill: 'none'
    }, extra || {})) + '/>';
  }

  function text(x, y, content, size) {
    return '  <text x="' + fmt(x) + '" y="' + fmt(y) + '" font-family="monospace" font-size="' + fmt(size || 3.2) + '" fill="#222">' + content + '</text>';
  }

  function generateTemplateSVG(paramsInput) {
    const p = geometry.normalizeParams(paramsInput || {});
    const margin = 12;
    const ox = margin + p.baseWidth / 2;
    const oy = margin + p.baseDepth / 2;
    const width = p.baseWidth + margin * 2;
    const height = p.baseDepth + margin * 2 + 12;
    const slotX = p.frameThickness + 2 * p.clearance;
    const slotY = p.frameWidth + 2 * p.clearance;
    const couplingZ = p.pivotZ - p.heightRatio * p.pendulumLength;
    const lines = [];
    lines.push('<?xml version="1.0" encoding="UTF-8"?>');
    lines.push('<svg xmlns="http://www.w3.org/2000/svg" version="1.1" width="' + fmt(width) + 'mm" height="' + fmt(height) + 'mm" viewBox="0 0 ' + fmt(width) + ' ' + fmt(height) + '">');
    lines.push('  <desc>CoupledPendulumLab deterministic base layout and coupling-height template</desc>');
    lines.push(rect(0.25, 0.25, width - 0.5, height - 0.5, { stroke: '#999', 'stroke-width': '0.25' }));
    lines.push(rect(ox - p.baseWidth / 2, oy - p.baseDepth / 2, p.baseWidth, p.baseDepth, { stroke: '#111', 'stroke-width': '0.55' }));
    for (const cx of [-p.frameInsetX, p.frameInsetX]) {
      lines.push(rect(ox + cx - slotX / 2, oy - slotY / 2, slotX, slotY, { stroke: '#0a57a4', 'stroke-width': '0.45', 'stroke-dasharray': '2 1' }));
      lines.push(text(ox + cx - slotX / 2, oy - slotY / 2 - 1.5, 'A-frame mortise, clearance ' + fmt(p.clearance) + ' mm'));
    }
    for (const cx of [-p.pivotX, p.pivotX]) {
      lines.push(circle(ox + cx, oy, 1.2, { stroke: '#b00020', 'stroke-width': '0.4' }));
      lines.push(line(ox + cx - 2.8, oy, ox + cx + 2.8, oy, { stroke: '#b00020', 'stroke-width': '0.28' }));
      lines.push(line(ox + cx, oy - 2.8, ox + cx, oy + 2.8, { stroke: '#b00020', 'stroke-width': '0.28' }));
    }
    lines.push(line(ox - p.pivotX, oy + 8, ox + p.pivotX, oy + 8, { stroke: '#4d7c0f', 'stroke-width': '0.45' }));
    lines.push(text(ox - p.pivotX, oy + 12, 'rod center spacing ' + fmt(2 * p.pivotX) + ' mm'));
    lines.push(text(margin, height - 8, 'Coupling attachment: h/L=' + fmt(p.heightRatio) + ', h=' + fmt(p.heightRatio * p.pendulumLength) + ' mm, bridge z=' + fmt(couplingZ) + ' mm'));
    lines.push(text(margin, height - 4, 'Scale 1:1 when printed at 100%; generated deterministically by CoupledPendulumLab'));
    lines.push('</svg>');
    return lines.join('\n') + '\n';
  }

  return { generateTemplateSVG };
});
