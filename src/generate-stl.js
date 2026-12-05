#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const geometry = require('./geometry.js');
const { encodeBinarySTL } = require('./stl.js');
const { generateTemplateSVG } = require('./svg-export.js');

function usage() {
  return [
    'Usage: node src/generate-stl.js [options]',
    '',
    'Options (dimensions in mm):',
    '  --height-ratio 0.45       coupling attachment height ratio h/L',
    '  --pendulum-length 50      pivot-to-bob-center length',
    '  --clearance 0.35          radial mortise/tenon clearance',
    '  --bridge-width 2.4        serpentine flexure in-plane width',
    '  --bridge-waves 3          serpentine wave count',
    '  --bridge-amplitude 2.4    serpentine wave amplitude',
    '  --out dist                output directory',
    '  --help                    show this help'
  ].join('\n');
}

function parseArgs(argv) {
  const values = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') return { help: true };
    if (!arg.startsWith('--')) throw new Error('unexpected argument: ' + arg);
    const eq = arg.indexOf('=');
    const key = arg.slice(2, eq === -1 ? undefined : eq);
    const raw = eq === -1 ? argv[++i] : arg.slice(eq + 1);
    if (raw === undefined) throw new Error('missing value for ' + arg);
    values[key] = raw;
  }
  return values;
}

function numeric(args, cliName, fallback) {
  if (args[cliName] === undefined) return fallback;
  const value = Number(args[cliName]);
  if (!Number.isFinite(value)) throw new Error('--' + cliName + ' must be numeric');
  return value;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(usage());
    return;
  }
  const params = {
    heightRatio: numeric(args, 'height-ratio', geometry.DEFAULTS.heightRatio),
    pendulumLength: numeric(args, 'pendulum-length', geometry.DEFAULTS.pendulumLength),
    clearance: numeric(args, 'clearance', geometry.DEFAULTS.clearance),
    bridgeWidth: numeric(args, 'bridge-width', geometry.DEFAULTS.bridgeWidth),
    bridgeWaves: numeric(args, 'bridge-waves', geometry.DEFAULTS.bridgeWaves),
    bridgeAmplitude: numeric(args, 'bridge-amplitude', geometry.DEFAULTS.bridgeAmplitude)
  };
  const outDir = path.resolve(args.out || 'dist');
  const kit = geometry.generateKit(params);
  const check = geometry.geometrySelfCheck(params);
  fs.mkdirSync(outDir, { recursive: true });

  const manifest = {
    generator: 'CoupledPendulumLab pure-Node binary STL generator',
    units: 'mm',
    params: kit.params,
    files: [],
    checks: {
      valid: check.valid,
      totalTriangles: check.totalTriangles,
      constraints: check.constraints,
      assembly: check.assemblyReport ? {
        valid: check.assemblyReport.valid,
        manifold: check.assemblyReport.manifold,
        positiveVolume: check.assemblyReport.positiveVolume,
        triangleCount: check.assemblyReport.triangleCount,
        degenerateTriangles: check.assemblyReport.degenerateTriangles,
        bounds: check.assemblyReport.bounds
      } : null,
      meshes: check.meshReports.map((report) => ({
        name: report.name,
        valid: report.valid,
        manifold: report.manifold,
        positiveVolume: report.positiveVolume,
        triangleCount: report.triangleCount,
        degenerateTriangles: report.degenerateTriangles,
        closedVolume: report.closedVolume,
        bounds: report.bounds
      }))
    }
  };

  function writeMesh(mesh, filename) {
    const encoded = encodeBinarySTL(mesh.triangles, mesh.name || filename);
    fs.writeFileSync(path.join(outDir, filename), Buffer.from(encoded));
    manifest.files.push({ file: filename, triangles: mesh.triangles.length, role: mesh.name || filename });
  }

  for (const mesh of kit.parts) writeMesh(mesh, mesh.name + '.stl');
  writeMesh(kit.assembly, 'assembly-preview.stl');
  fs.writeFileSync(path.join(outDir, 'layout-template.svg'), generateTemplateSVG(kit.params));
  manifest.files.push({ file: 'layout-template.svg', triangles: 0, role: 'deterministic-layout-template' });
  fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

  console.log('wrote ' + manifest.files.length + ' files to ' + outDir);
  console.log('geometry self-check: ' + (check.valid ? 'PASS' : 'FAIL'));
  console.log('clearance ' + check.constraints.clearance.toFixed(3) + ' mm; minimum wall ' + check.constraints.minimumWall.toFixed(3) + ' mm; bed ' + check.constraints.bedWidth.toFixed(1) + 'x' + check.constraints.bedDepth.toFixed(1) + ' mm');
  console.log('triangles: ' + check.totalTriangles + ' part triangles');
  if (!check.valid) process.exitCode = 2;
}

try {
  main();
} catch (error) {
  console.error('generation failed: ' + error.message);
  console.error(usage());
  process.exitCode = 1;
}
