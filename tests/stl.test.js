'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const geometry = require('../src/geometry.js');
const stl = require('../src/stl.js');

function closeTo(actual, expected, tolerance = 1e-6) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `expected ${actual} to be within ${tolerance} of ${expected}`);
}

test('binary STL has exact 84-plus-50n byte layout and correct winding normal', () => {
  const triangle = {
    vertices: [
      { x: 0, y: 0, z: 0 },
      { x: 1, y: 0, z: 0 },
      { x: 0, y: 1, z: 0 }
    ]
  };
  const encoded = stl.encodeBinarySTL([triangle], 'unit');
  assert.equal(encoded.byteLength, 134);
  const view = new DataView(encoded);
  assert.equal(view.getUint32(80, true), 1);
  closeTo(view.getFloat32(84, true), 0);
  closeTo(view.getFloat32(88, true), 0);
  closeTo(view.getFloat32(92, true), 1);
  assert.equal(stl.validateBinarySTL(encoded).valid, true);
});

test('every generated printable part encodes as a valid watertight binary STL', () => {
  const kit = geometry.generateKit({});
  for (const mesh of kit.parts) {
    const encoded = stl.encodeBinarySTL(mesh.triangles, mesh.name);
    const parsed = stl.parseBinarySTL(encoded);
    assert.equal(parsed.triangleCount, mesh.triangles.length, mesh.name);
    assert.equal(encoded.byteLength, 84 + 50 * mesh.triangles.length, mesh.name);
    const validation = stl.validateBinarySTL(encoded);
    assert.equal(validation.valid, true, mesh.name);
    const meshValidation = geometry.validateMesh(mesh);
    assert.equal(meshValidation.manifold, true, mesh.name);
    assert.equal(meshValidation.positiveVolume, true, mesh.name);
  }
});

test('assembly binary STL is parseable, finite, watertight by edge closure, and positive volume', () => {
  const kit = geometry.generateKit({});
  const encoded = stl.encodeBinarySTL(kit.assembly.triangles, 'assembly');
  assert.equal(stl.validateBinarySTL(encoded).valid, true);
  const report = geometry.validateMesh(kit.assembly);
  assert.equal(report.valid, true);
  assert.equal(report.manifold, true);
  assert.ok(report.closedVolume > 100000);
});

test('STL parser rejects truncated byte streams and nonfinite vertices', () => {
  const kit = geometry.generateKit({});
  const encoded = stl.encodeBinarySTL(kit.parts[0].triangles, 'truncated');
  assert.throws(() => stl.parseBinarySTL(encoded.slice(0, encoded.byteLength - 1)), /byte length mismatch/);
  assert.throws(() => stl.encodeBinarySTL([{ vertices: [
    { x: 0, y: 0, z: 0 },
    { x: NaN, y: 0, z: 0 },
    { x: 0, y: 1, z: 0 }
  ] }]), /finite/);
});

test('CLI generation writes STLs, SVG template, and passing manifest', (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'coupled-pendulum-lab-test-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const repoRoot = path.resolve(__dirname, '..');
  const output = execFileSync(process.execPath, [
    path.join(repoRoot, 'src', 'generate-stl.js'),
    '--height-ratio', '0.5',
    '--out', tmp
  ], { cwd: repoRoot, encoding: 'utf8' });
  assert.match(output, /geometry self-check: PASS/);
  const manifest = JSON.parse(fs.readFileSync(path.join(tmp, 'manifest.json'), 'utf8'));
  assert.equal(manifest.checks.valid, true);
  assert.equal(manifest.files.length, 11);
  assert.ok(manifest.files.some((file) => file.file === 'assembly-preview.stl'));
  assert.equal(manifest.params.heightRatio, 0.5);
  for (const entry of manifest.files.filter((file) => file.file.endsWith('.stl'))) {
    const bytes = fs.readFileSync(path.join(tmp, entry.file));
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    assert.equal(stl.validateBinarySTL(buffer).valid, true, entry.file);
    assert.equal(stl.parseBinarySTL(buffer).triangleCount, entry.triangles, entry.file);
  }
  const svg = fs.readFileSync(path.join(tmp, 'layout-template.svg'), 'utf8');
  assert.match(svg, /h\/L=0.5/);
});
