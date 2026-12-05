# Draft Instructables Guide: CoupledPendulumLab

**Working title:** CoupledPendulumLab — Normal-Mode Eigenfrequency & Energy-Beat Exchange CAD Kit

**Contest context:** drafted for the Instructables *Made with Math* contest with a stated deadline of January 25, 2027.

**Documentation status:** CAD-render-only draft. This guide intentionally contains no fabricated physical print claims, no invented measurements, no personal information, no account details, and no machine-specific filesystem paths.

---

## Step 1 — The mathematical idea

Two identical pendulums can exchange energy when a compliant bridge connects them. In the small-angle model, each pendulum is a harmonic oscillator and the bridge contributes a restoring term proportional to the difference in displacement.

Let `q1` and `q2` be the angular displacements, `L` the pendulum length, `m` the bob mass, `g` gravitational acceleration, and `k_eff` the coupling stiffness referred to bob displacement:

```text
q1'' = -(g/L) q1 - (k_eff/m)(q1-q2)
q2'' = -(g/L) q2 - (k_eff/m)(q2-q1)
```

The coordinates decouple into two normal modes:

```text
q_s = (q1+q2)/2      symmetric mode
q_a = (q1-q2)/2      antisymmetric mode
```

Their exact eigenfrequencies are

```text
omega_s = sqrt(g/L)
omega_a = sqrt(g/L + 2*k_eff/m)
```

When only one pendulum is initially displaced, the motion is a sum of those two modes. The frequency separation produces the visible energy-beat exchange:

```text
T_beat = 2*pi/(omega_a - omega_s)
```

The coupling bridge is attached at a tunable height ratio `h/L`. If the physical bridge stiffness at the attachment point is `k_bridge`, the small-angle stiffness referred to bob displacement is

```text
k_eff = k_bridge (h/L)^2
```

This makes the beat rate mathematically tunable through geometry.

## Step 2 — What the digital kit contains

The CAD kit is a printable desktop bench concept containing:

1. a slotted tabletop base plate;
2. two interlocking A-frame gantry supports;
3. a crossbeam with two low-friction V-notch pivot saddles;
4. two identical pendulum rods with weighted-cavity bob profiles;
5. two pivot pins; and
6. a compliant serpentine coupling bridge with clamp blocks.

The default digital design uses these guardrails:

```text
FDM clearance       >= 0.35 mm
structural width    >= 2.4 mm
print-bed footprint <= 180 x 180 mm
```

The default generated footprint is 160 × 90 mm. The computational mesh checks require watertight edge closure, nondegenerate triangles, finite coordinates, and positive signed volume.

## Step 3 — Generate the CAD artifacts locally

From the project directory, generate the deterministic artifacts with:

```sh
node src/generate-stl.js --out dist
```

A parametric variation can be generated without editing source code:

```sh
node src/generate-stl.js --height-ratio 0.55 --pendulum-length 52 --out dist-h055
```

The output directory contains individual print-seated binary STL files, a non-printable assembly-preview STL, a layout SVG, and a machine-readable manifest. The manifest is part of the evidence trail: it records geometry bounds, mesh validity, triangle counts, clearance, wall thickness, and bed fit.

## Step 4 — Inspect the OpenSCAD companion

Open the parametric file:

```text
openscad/coupled_pendulum_lab.scad
```

in OpenSCAD. The Customizer-exposed parameters control base dimensions, clearance, pivot spacing, pendulum length, coupling-height ratio, bridge width, wave count, wave amplitude, and serpentine discretization.

For a command-line geometry check, use an OpenSCAD executable with arguments equivalent to:

```sh
openscad --export-format binstl --hardwarnings -o inspection.stl openscad/coupled_pendulum_lab.scad
```

Inspect the compiler report for syntax errors, warnings, and the CGAL manifold result. Delete the temporary `inspection.stl` after verification if it is not needed.

## Step 5 — Explore the physics before printing anything

Open the offline studio:

```text
web/index.html
```

The studio is local-only and uses HTML5 Canvas. It provides sliders for:

- pendulum length,
- bob mass,
- bridge stiffness,
- coupling-height ratio `h/L`,
- initial displacement angle, and
- time scale.

The animation shows the two pendulums and serpentine bridge. The plots show:

- Pendulum A energy,
- Pendulum B energy,
- total mechanical energy,
- symmetric coordinate `(q1+q2)/2`, and
- antisymmetric coordinate `(q1-q2)/2`.

Coupling energy is shared between the bodies. For visualization only, half of the shared coupling energy is assigned to each pendulum; the total remains the exact sum.

## Step 6 — Suggested honest experiments in the simulator

These are computational experiments, not physical-performance claims:

1. **Frequency separation:** increase bridge stiffness and observe that `omega_a` increases while `omega_s` remains fixed.
2. **Geometric tuning:** increase `h/L` and observe the change in `k_eff=k_bridge(h/L)^2`.
3. **Single-sided excitation:** displace only Pendulum A and watch the energy envelope move toward Pendulum B and back.
4. **Normal modes:** compare the symmetric and antisymmetric coordinate traces. A single-sided initial displacement excites both modes equally.
5. **Energy conservation:** verify that total energy remains nearly constant in the RK4 simulation while individual pendulum energies oscillate.

## Step 7 — Optional future fabrication plan, clearly separated from present claims

No physical print is claimed in this draft. If a builder later fabricates the design, that future documentation should separately record:

- printer, material, nozzle diameter, layer height, orientation, and slicer settings;
- measured as-printed slot and tenon dimensions;
- pivot-pin material and surface condition;
- mass added to the weighted cavities;
- measured pendulum length and attachment height;
- high-speed or time-stamped video evidence of beats;
- frequency estimates and uncertainty intervals; and
- failures, friction, misalignment, or nonlinear effects honestly.

Until such evidence exists, the correct wording is: **“These are generated CAD models and simulations intended for fabrication evaluation,”** not **“this printed device demonstrates measured results.”**

## Step 8 — Design-for-FDM notes for future evaluation

The CAD intent is:

- mortise/tenon registration between the A-frames and the slotted base;
- V-notch saddles that locate round pivot pins with small contact patches;
- identical pendulum bodies to reduce frequency mismatch;
- weighted bob cavities so mass can be adjusted in a future physical build;
- a serpentine bridge that gains compliance through geometric path length rather than sub-process wall thickness; and
- a minimum modeled serpentine width of 2.4 mm at the default design point.

These notes describe CAD intent only. Actual printability and friction depend on machine calibration, material, orientation, tolerances, surface finish, assembly, and measurement practice.

## Step 9 — Reproducibility checklist

Before using the draft as contest material, verify:

- `node --test` passes locally;
- generated STL files are binary and parseable;
- the manifest reports passing manifold, positive-volume, clearance, wall, and bed checks;
- the OpenSCAD compile reports no syntax errors or warnings and a simple CGAL result;
- the SVG template exports deterministically;
- every visual is labeled as a CAD render or simulation unless it is genuine future physical documentation; and
- no personal information, credentials, network endpoints, or machine-specific paths appear in the submitted text.

## Step 10 — License and reuse statement

The project source is provided under the license in `LICENSE`. The guide draft should be edited only with truthful evidence. Do not add photographs, print claims, measurements, or performance statements unless they are real and independently documented.
