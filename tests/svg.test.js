'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { generateTemplateSVG } = require('../src/svg-export.js');

function sha256(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

test('SVG export is deterministic for identical parameters', () => {
  const first = generateTemplateSVG({ heightRatio: 0.45, pendulumLength: 50 });
  const second = generateTemplateSVG({ heightRatio: 0.45, pendulumLength: 50 });
  assert.equal(first, second);
  assert.equal(sha256(first), sha256(second));
  assert.ok(first.length > 1000);
});

test('SVG export is a local standalone XML document with no external references', () => {
  const svg = generateTemplateSVG({});
  assert.ok(svg.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<svg'));
  assert.match(svg, /xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.doesNotMatch(svg, /(?:href|src)=/i);
  assert.doesNotMatch(svg, /<script/i);
  assert.doesNotMatch(svg, /@import/i);
});

test('SVG encodes mortise clearance, pivot spacing, and tunable h/L coupling height', () => {
  const svg = generateTemplateSVG({ heightRatio: 0.6, pendulumLength: 50, clearance: 0.4 });
  assert.match(svg, /clearance 0.4 mm/);
  assert.match(svg, /h\/L=0.6/);
  assert.match(svg, /h=30 mm/);
  assert.match(svg, /rod center spacing 40 mm/);
});

test('changing parameters changes deterministic SVG output', () => {
  const a = generateTemplateSVG({ heightRatio: 0.4 });
  const b = generateTemplateSVG({ heightRatio: 0.7 });
  assert.notEqual(sha256(a), sha256(b));
});
