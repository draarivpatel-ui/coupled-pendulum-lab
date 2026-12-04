// CoupledPendulumLab — parametric coupled-pendulum physics bench CAD kit.
// Units: millimeters. Educational CAD model; no physical fabrication claim.

/* [Base and gantry] */
base_width = 160;
base_depth = 90;
base_thickness = 6;
frame_inset_x = 64;
frame_thickness = 8;
frame_width = 68;
frame_height = 76;
clearance = 0.35;

/* [Twin V-notch saddle beam] */
beam_length = 124;
beam_depth = 12;
beam_bottom_z = 68;
beam_top_z = 76;
pivot_x = 20;
pivot_z = 71.5;
notch_half_width = 4;
notch_depth = 5;

/* [Pendulums] */
pendulum_length = 50;
pendulum_thickness = 6;
rod_width = 4;
bob_radius = 11;
cavity_width = 8;
cavity_depth = 3.2;

/* [Serpentine coupling bridge] */
height_ratio = 0.45; // h/L
bridge_width = 2.4;
bridge_depth = 3;
bridge_amplitude = 2.4;
bridge_waves = 3;
bridge_span = 32;
bridge_segments = 36;

$fn = 32;

slot_x = frame_thickness + 2 * clearance;
slot_y = frame_width + 2 * clearance;
bob_z = pivot_z - pendulum_length;
bridge_z = pivot_z - height_ratio * pendulum_length;

module base_plate() {
  color([0.50, 0.55, 0.59])
    difference() {
      translate([-base_width / 2, -base_depth / 2, 0])
        cube([base_width, base_depth, base_thickness], center = false);
      for (sx = [-1, 1])
        translate([sx * frame_inset_x - slot_x / 2, -slot_y / 2, -0.1])
          cube([slot_x, slot_y, base_thickness + 0.2], center = false);
    }
}

// Polygon coordinates are [vertical z, horizontal y]; rotation places the
// extrusion thickness on x and the profile in the vertical y/z frame plane.
module a_frame(xpos) {
  color([0.24, 0.42, 0.58])
    translate([xpos, 0, 0])
      rotate([0, -90, 0])
        linear_extrude(height = frame_thickness, center = true)
          polygon(points = [
            [0, -frame_width / 2],
            [0, frame_width / 2],
            [base_thickness, frame_width / 2],
            [frame_height - 18, 11],
            [frame_height - 18, 5],
            [frame_height - 24, 0],
            [frame_height - 18, -5],
            [frame_height - 18, -11],
            [base_thickness, -frame_width / 2]
          ]);
}

module saddle_beam() {
  x0 = -beam_length / 2;
  x1 = beam_length / 2;
  color([0.58, 0.39, 0.22])
    rotate([90, 0, 0])
      linear_extrude(height = beam_depth, center = true)
        polygon(points = [
          [x0, beam_bottom_z],
          [x1, beam_bottom_z],
          [x1, beam_top_z],
          [pivot_x + notch_half_width, beam_top_z],
          [pivot_x, beam_top_z - notch_depth],
          [pivot_x - notch_half_width, beam_top_z],
          [-pivot_x + notch_half_width, beam_top_z],
          [-pivot_x, beam_top_z - notch_depth],
          [-pivot_x - notch_half_width, beam_top_z],
          [x0, beam_top_z]
        ]);
}

module pivot_pin(xpos) {
  color([0.15, 0.15, 0.16])
    translate([xpos, 0, pivot_z])
      rotate([90, 0, 0])
        cylinder(h = 18, r = 2, center = true);
}

module pendulum(xpos, tint) {
  color(tint)
    difference() {
      union() {
        translate([xpos - rod_width / 2, -pendulum_thickness / 2, bob_z])
          cube([rod_width, pendulum_thickness, pivot_z + 1.5 - bob_z], center = false);
        translate([xpos, 0, bob_z])
          rotate([90, 0, 0])
            cylinder(h = pendulum_thickness, r = bob_radius, center = true);
      }
      translate([xpos - cavity_width / 2, -pendulum_thickness / 2 - 0.1, bob_z - cavity_width / 2])
        cube([cavity_width, cavity_depth + 0.1, cavity_width], center = false);
    }
}

module bridge_segment(x1, z1, x2, z2) {
  hull() {
    translate([x1, 0, z1])
      cube([bridge_width, bridge_depth, bridge_width], center = true);
    translate([x2, 0, z2])
      cube([bridge_width, bridge_depth, bridge_width], center = true);
  }
}

module coupling_bridge() {
  color([0.43, 0.58, 0.12]) {
    for (i = [0:bridge_segments - 1])
      bridge_segment(
        -bridge_span / 2 + bridge_span * i / bridge_segments,
        bridge_z + bridge_amplitude * sin(360 * bridge_waves * i / bridge_segments),
        -bridge_span / 2 + bridge_span * (i + 1) / bridge_segments,
        bridge_z + bridge_amplitude * sin(360 * bridge_waves * (i + 1) / bridge_segments)
      );
    for (sx = [-1, 1])
      translate([sx * pivot_x - 4, -4, bridge_z - 3])
        cube([8, 8, 6], center = false);
  }
}

module coupled_pendulum_lab() {
  base_plate();
  a_frame(-frame_inset_x);
  a_frame(frame_inset_x);
  saddle_beam();
  pivot_pin(-pivot_x);
  pivot_pin(pivot_x);
  pendulum(-pivot_x, [0.82, 0.30, 0.20]);
  pendulum(pivot_x, [0.12, 0.50, 0.43]);
  coupling_bridge();
}

coupled_pendulum_lab();
