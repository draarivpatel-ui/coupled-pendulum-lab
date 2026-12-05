'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const geometry = require('../src/geometry.js');

test('default printable kit passes manifold, positive-volume, clearance, wall, and bed checks', () => {
  const report = geometry.geometrySelfCheck({});
  assert.deepEqual(report.errors, []);
  assert.equal(report.valid, true);
  assert.equal(report.constraints.clearancePass, true);
  assert.equal(report.constraints.wallPass, true);
  assert.equal(report.constraints.bedPass, true);
  assert.equal(report.assemblyReport.valid, true);
  assert.equal(report.assemblyReport.manifold, true);
  assert.equal(report.assemblyReport.positiveVolume, true);
  assert.ok(report.totalTriangles > 1000);
});

test('every printable part is watertight, nondegenerate, and positive volume', () => {
  const kit = geometry.generateKit({});
  assert.equal(kit.parts.length, 9);
  for (const mesh of kit.parts) {
    const report = geometry.validateMesh(mesh);
    assert.equal(report.valid, true, mesh.name);
    assert.equal(report.manifold, true, mesh.name);
    assert.equal(report.degenerateTriangles, 0, mesh.name);
    assert.equal(report.positiveVolume, true, mesh.name);
    assert.ok(report.closedVolume > 1, mesh.name);
    assert.equal(report.bounds.minZ, 0, mesh.name);
  }
});

test('FDM process bounds are exact at the documented default design point', () => {
  const c = geometry.constraintReport({});
  assert.equal(c.clearance, 0.35);
  assert.equal(c.minimumWall, 2.4);
  assert.equal(c.bedWidth, 160);
  assert.equal(c.bedDepth, 90);
  assert.ok(c.bedWidth <= 180);
  assert.ok(c.bedDepth <= 180);
  assert.equal(c.couplingHeight, 22.5);
});

test('clearance below 0.35 mm and wall thinning are rejected', () => {
  assert.equal(geometry.constraintReport({ clearance: 0.2 }).clearancePass, false);
  assert.equal(geometry.geometrySelfCheck({ clearance: 0.2 }).valid, false);
  assert.equal(geometry.constraintReport({ bridgeWidth: 1.8 }).wallPass, false);
  assert.equal(geometry.geometrySelfCheck({ bridgeWidth: 1.8 }).valid, false);
});

test('oversized bed footprint is rejected', () => {
  const report = geometry.constraintReport({ baseWidth: 181 });
  assert.equal(report.bedPass, false);
  assert.equal(geometry.geometrySelfCheck({ baseWidth: 181 }).valid, false);
});

test('mortise slots scale with frame thickness plus two-sided clearance', () => {
  const c = geometry.constraintReport({ clearance: 0.5 });
  assert.equal(c.slotX, 8 + 2 * 0.5);
  assert.equal(c.slotY, 68 + 2 * 0.5);
});

test('frame, saddle, pendulum, and serpentine profiles are simple polygons', () => {
  for (const [name, profile] of [
    ['frame', geometry.frameProfile({})],
    ['saddle', geometry.saddleBeamProfile({})],
    ['pendulum', geometry.pendulumProfile({})],
    ['serpentine', geometry.serpentineRibbonProfile({})]
  ]) {
    assert.ok(profile.length >= 8, name);
    assert.ok(Math.abs(geometry.signedArea(profile)) > 10, name);
    assert.deepEqual(geometry.polygonSelfIntersections(profile), [], name);
  }
});

test('two pendulum bodies are identical apart from translation', () => {
  const kit = geometry.generateKit({});
  const a = kit.parts.find((mesh) => mesh.name === 'pendulum-a');
  const b = kit.parts.find((mesh) => mesh.name === 'pendulum-b');
  assert.equal(a.triangles.length, b.triangles.length);
  const va = geometry.validateMesh(a);
  const vb = geometry.validateMesh(b);
  assert.ok(Math.abs(va.closedVolume - vb.closedVolume) < 1e-7);
  assert.equal(vb.bounds.minX - va.bounds.minX, 40);
});

test('geometry generation is deterministic byte-for-byte at the vertex level', () => {
  const first = geometry.generateKit({ heightRatio: 0.5, bridgeWaves: 3 });
  const second = geometry.generateKit({ heightRatio: 0.5, bridgeWaves: 3 });
  assert.deepEqual(first.parts.map((mesh) => mesh.triangles), second.parts.map((mesh) => mesh.triangles));
});

test('coupling bridge height follows tunable h/L ratio', () => {
  const low = geometry.generateKit({ heightRatio: 0.25 });
  const high = geometry.generateKit({ heightRatio: 0.75 });
  const lowBridge = low.assemblyParts.find((mesh) => mesh.name === 'serpentine-coupling-bridge');
  const highBridge = high.assemblyParts.find((mesh) => mesh.name === 'serpentine-coupling-bridge');
  const lz = geometry.validateMesh(lowBridge).bounds.minZ;
  const hz = geometry.validateMesh(highBridge).bounds.minZ;
  assert.ok(hz < lz - 15, `expected larger h/L bridge ${hz} to sit lower than low-ratio bridge ${lz}`);
});

test('assembly bounding box stays within the 180 mm square print bed in x/y', () => {
  const report = geometry.geometrySelfCheck({});
  const b = report.assemblyReport.bounds;
  assert.ok(b.maxX - b.minX <= 180);
  assert.ok(b.maxY - b.minY <= 180);
  assert.ok(b.minZ >= 0);
});
