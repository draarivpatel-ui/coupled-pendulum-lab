# CoupledPendulumLab — Normal-Mode Eigenfrequency & Energy-Beat Exchange CAD Kit

A complete, zero-dependency, local-only educational entry for the Instructables **Made with Math** contest. The project combines:

- an exact small-angle coupled-oscillator model,
- fourth-order Runge–Kutta (RK4) numerical integration,
- normal-mode eigenfrequency and beat-period analysis,
- a parametric pure-JavaScript binary STL generator,
- a printable desktop coupled-pendulum bench CAD kit,
- a parametric OpenSCAD companion model,
- a deterministic SVG layout-template exporter, and
- an offline HTML5 Canvas interactive studio.

No npm packages, CDN assets, network services, build tools, accounts, deployment steps, or submission endpoints are required.

## CAD kit contents

The default parametric kit is dimensioned in millimetres and includes:

1. an interlocking tabletop gantry:
   - a slotted base plate,
   - two identical A-frame supports with mortise/tenon registration,
   - a crossbeam with two low-friction V-notch pivot saddles;
2. two identical pendulum bodies:
   - narrow rods,
   - top pivot tabs,
   - weighted-cavity bob profiles;
3. two cylindrical pivot pins; and
4. a compliant serpentine flexure coupling bridge with end clamp blocks.

Default process guardrails:

- nominal radial FDM clearance: **0.35 mm**,
- minimum structural wall or ribbon width: **2.4 mm**,
- default bed footprint: **160 × 90 mm**, within the **180 × 180 mm** limit,
- watertight manifold topology and positive signed volume for every generated printable part.

The generated assembly is a CAD model. This repository does not claim that the design has been physically printed, assembled, measured, or certified.

## Repository layout

```text
src/physics.js              exact normal modes, energy, RK4 integration
src/geometry.js             parametric printable geometry and mesh validation
src/stl.js                  binary STL encoder/parser/validator
src/svg-export.js           deterministic SVG template exporter
src/generate-stl.js         command-line STL/SVG/manifest generator
openscad/coupled_pendulum_lab.scad
web/index.html              offline interactive studio
web/js/app.js               controls, animation loop, exports
web/js/renderer.js          HTML5 Canvas renderer
web/css/style.css           offline studio styling
tests/                      deterministic node:test suites
INSTRUCTABLES_GUIDE.md      draft contest guide
```

## Requirements

- Node.js 20 or newer for tests and STL generation.
- OpenSCAD 2021.01 or newer only for compiling the `.scad` companion.
- A modern browser only for opening the offline studio.

There are no package dependencies. Do not run `npm install`; there is nothing to install.

## Run the deterministic test suite

```sh
node --test
```

Equivalent npm script:

```sh
npm test
```

The tests verify:

- symmetric eigenfrequency `omega_s = sqrt(g/L)`,
- antisymmetric eigenfrequency `omega_a = sqrt(g/L + 2*k_eff/m)`,
- beat period `T_beat = 2*pi/(omega_a - omega_s)`,
- height-ratio referred stiffness `k_eff = k_bridge (h/L)^2`,
- RK4 total mechanical energy drift below `1e-6` relative,
- clearance, wall, coupling-height, and print-bed bounds,
- watertight manifold positive-volume mesh topology,
- binary STL byte layout, parseability, normals, and degenerate-triangle checks, and
- deterministic SVG export.

## Generate printable STL files

```sh
node src/generate-stl.js --out dist
```

Parametric example:

```sh
node src/generate-stl.js \
  --height-ratio 0.55 \
  --pendulum-length 52 \
  --clearance 0.4 \
  --bridge-width 2.6 \
  --bridge-waves 3 \
  --bridge-amplitude 2.2 \
  --out dist-custom
```

The generator writes individual print-seated part STL files, the non-printable `assembly-preview.stl`, `layout-template.svg`, and `manifest.json`. The manifest records triangle counts, manifold checks, positive-volume checks, bounds, clearance, wall thickness, and bed-fit results. Generation exits nonzero if a guardrail fails.

## Open the offline interactive studio

Open:

```text
web/index.html
```

directly in a browser. The studio uses only local files and HTML5 Canvas. It animates energy exchange between Pendulum A and Pendulum B, plots individual and total mechanical energy, plots `(q1+q2)/2` and `(q1-q2)/2`, reports both eigenfrequencies and beat period, and exports the parametric assembly-preview STL and SVG template locally.

## OpenSCAD companion

Open `openscad/coupled_pendulum_lab.scad` in OpenSCAD. Parameters are grouped at the top of the file for the Customizer. A command-line binary STL compile can be performed with an OpenSCAD executable using arguments equivalent to:

```sh
openscad --export-format binstl --hardwarnings -o coupled-pendulum-lab.stl openscad/coupled_pendulum_lab.scad
```

Remove the temporary compiled STL after inspection if it is not needed. The companion is a visual/parametric CAD model; the pure-Node generator is the deterministic artifact pipeline used by the tests.

## Mathematical model

For identical pendulums in the small-angle regime, let `q1` and `q2` be angular displacements. With coupling referred to bob displacement,

```text
q1'' = -(g/L) q1 - (k_eff/m) (q1-q2)
q2'' = -(g/L) q2 - (k_eff/m) (q2-q1)
```

The normal coordinates are

```text
q_s = (q1+q2)/2
q_a = (q1-q2)/2
```

and their exact eigenfrequencies are

```text
omega_s = sqrt(g/L)
omega_a = sqrt(g/L + 2*k_eff/m)
```

The modeled beat period is defined as the full separation-frequency cycle

```text
T_beat = 2*pi/(omega_a - omega_s)
```

A bridge spring of physical stiffness `k_bridge` attached at fractional height `r=h/L` is referred to bob displacement as `k_eff=k_bridge r^2` in the small-angle model.

Total mechanical energy is computed as the sum of pendulum kinetic energy, gravitational small-angle potential energy, and coupling potential energy. Since coupling energy is shared, the interactive plot transparently assigns half of it to each pendulum for visualization while keeping the plotted total exact.

## Honesty and scope

This is mathematics, simulation, and CAD geometry. It is not a structural, safety, metrology, or physical-performance certification. No physical print, assembly, measurement, or contest submission is claimed. Any future physical fabrication should be documented separately with real photographs, measured dimensions, material details, and honest limitations.
