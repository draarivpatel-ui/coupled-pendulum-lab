/* Parametric printable geometry and manifold mesh checks for CoupledPendulumLab. */
(function attachGeometry(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.CPLGeometry = factory();
  }
})(typeof self !== 'undefined' ? self : globalThis, function createGeometry() {
  'use strict';

  const EPS = 1e-10;

  const DEFAULTS = Object.freeze({
    baseWidth: 160,
    baseDepth: 90,
    baseThickness: 6,
    frameInsetX: 64,
    frameThickness: 8,
    frameWidth: 68,
    frameHeight: 76,
    beamLength: 124,
    beamDepth: 12,
    beamBottomZ: 68,
    beamTopZ: 76,
    pivotX: 20,
    pivotZ: 71.5,
    pendulumLength: 50,
    pendulumThickness: 6,
    rodWidth: 4,
    pivotTabWidth: 5,
    bobRadius: 11,
    cavityWidth: 8,
    cavityCeilingZ: -54,
    clearance: 0.35,
    wallThickness: 2.4,
    heightRatio: 0.45,
    bridgeWidth: 2.4,
    bridgeDepth: 3,
    bridgeAmplitude: 2.4,
    bridgeWaves: 3,
    bridgeSpan: 32,
    bedWidth: 180,
    bedDepth: 180
  });

  function numericDefaults(input) {
    const p = Object.assign({}, DEFAULTS, input || {});
    for (const [key, value] of Object.entries(p)) {
      if (!Number.isFinite(value)) throw new RangeError(key + ' must be finite');
    }
    if (p.heightRatio <= 0 || p.heightRatio >= 1) throw new RangeError('heightRatio must be between 0 and 1');
    return Object.freeze(p);
  }

  function signedArea(poly) {
    let area = 0;
    for (let i = 0; i < poly.length; i += 1) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      area += a.x * b.y - b.x * a.y;
    }
    return area / 2;
  }

  function distance2d(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function cleanPolygon(poly) {
    const out = [];
    for (const p of poly) {
      const last = out[out.length - 1];
      if (!last || distance2d(last, p) > 1e-9) out.push({ x: p.x, y: p.y });
    }
    while (out.length > 1 && distance2d(out[0], out[out.length - 1]) <= 1e-9) out.pop();
    let changed = true;
    while (changed && out.length > 3) {
      changed = false;
      for (let i = 0; i < out.length; i += 1) {
        const prev = out[(i - 1 + out.length) % out.length];
        const cur = out[i];
        const next = out[(i + 1) % out.length];
        const cross = (cur.x - prev.x) * (next.y - cur.y) - (cur.y - prev.y) * (next.x - cur.x);
        if (Math.abs(cross) < 1e-11) {
          out.splice(i, 1);
          changed = true;
          break;
        }
      }
    }
    return out;
  }

  function cross2(a, b, c) {
    return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  }

  function pointInTriangle(p, a, b, c) {
    const c1 = cross2(a, b, p);
    const c2 = cross2(b, c, p);
    const c3 = cross2(c, a, p);
    const hasNeg = c1 < -EPS || c2 < -EPS || c3 < -EPS;
    const hasPos = c1 > EPS || c2 > EPS || c3 > EPS;
    return !(hasNeg && hasPos);
  }

  function triangulatePolygon(inputPoly) {
    let poly = inputPoly.map((p) => ({ x: p.x, y: p.y }));
    if (signedArea(poly) < 0) poly.reverse();
    const indices = poly.map((_, i) => i);
    const triangles = [];
    let guard = 0;
    while (indices.length > 3 && guard < 20000) {
      guard += 1;
      let clipped = false;
      for (let i = 0; i < indices.length; i += 1) {
        const ia = indices[(i - 1 + indices.length) % indices.length];
        const ib = indices[i];
        const ic = indices[(i + 1) % indices.length];
        const a = poly[ia];
        const b = poly[ib];
        const c = poly[ic];
        if (cross2(a, b, c) <= EPS) continue;
        let contains = false;
        for (const j of indices) {
          if (j === ia || j === ib || j === ic) continue;
          if (pointInTriangle(poly[j], a, b, c)) {
            contains = true;
            break;
          }
        }
        if (!contains) {
          triangles.push([ia, ib, ic]);
          indices.splice(i, 1);
          clipped = true;
          break;
        }
      }
      if (!clipped) throw new Error('unable to triangulate polygon; check for self-intersection or duplicate vertices');
    }
    if (indices.length === 3) triangles.push([indices[0], indices[1], indices[2]]);
    return triangles;
  }

  function orientation(a, b, c) {
    const value = cross2(a, b, c);
    if (Math.abs(value) < EPS) return 0;
    return value > 0 ? 1 : -1;
  }

  function segmentsProperlyIntersect(a, b, c, d) {
    const o1 = orientation(a, b, c);
    const o2 = orientation(a, b, d);
    const o3 = orientation(c, d, a);
    const o4 = orientation(c, d, b);
    return o1 !== 0 && o2 !== 0 && o3 !== 0 && o4 !== 0 && o1 !== o2 && o3 !== o4;
  }

  function polygonSelfIntersections(poly) {
    const intersections = [];
    const n = poly.length;
    for (let i = 0; i < n; i += 1) {
      for (let j = i + 1; j < n; j += 1) {
        if (i === j || (i + 1) % n === j || (j + 1) % n === i) continue;
        if (segmentsProperlyIntersect(poly[i], poly[(i + 1) % n], poly[j], poly[(j + 1) % n])) intersections.push([i, j]);
      }
    }
    return intersections;
  }

  function extrudePolygon(inputPoly, depth) {
    if (!Number.isFinite(depth) || depth <= 0) throw new RangeError('extrusion depth must be positive');
    let polygon = cleanPolygon(inputPoly);
    if (polygon.length < 3) throw new Error('polygon must contain at least three vertices');
    if (signedArea(polygon) < 0) polygon = polygon.slice().reverse();
    if (polygonSelfIntersections(polygon).length > 0) throw new Error('polygon self-intersection detected before extrusion');
    const capTriangles = triangulatePolygon(polygon);
    const zFront = depth / 2;
    const zBack = -depth / 2;
    const front = polygon.map((p) => ({ x: p.x, y: p.y, z: zFront }));
    const back = polygon.map((p) => ({ x: p.x, y: p.y, z: zBack }));
    const triangles = [];
    for (const tri of capTriangles) {
      triangles.push({ vertices: [front[tri[0]], front[tri[1]], front[tri[2]]] });
      triangles.push({ vertices: [back[tri[0]], back[tri[2]], back[tri[1]]] });
    }
    for (let i = 0; i < polygon.length; i += 1) {
      const j = (i + 1) % polygon.length;
      triangles.push({ vertices: [back[i], back[j], front[j]] });
      triangles.push({ vertices: [back[i], front[j], front[i]] });
    }
    return { triangles, polygon, depth };
  }

  function signedVolumeTriangles(triangles) {
    let volume = 0;
    for (const triangle of triangles) {
      const v = triangle.vertices;
      volume += (
        v[0].x * (v[1].y * v[2].z - v[1].z * v[2].y)
        - v[0].y * (v[1].x * v[2].z - v[1].z * v[2].x)
        + v[0].z * (v[1].x * v[2].y - v[1].y * v[2].x)
      ) / 6;
    }
    return volume;
  }

  function transformMesh(mesh, mapper) {
    return {
      triangles: mesh.triangles.map((triangle) => ({
        vertices: triangle.vertices.map((v) => mapper({ x: v.x, y: v.y, z: v.z }))
      })),
      polygon: mesh.polygon,
      depth: mesh.depth
    };
  }

  function printOrientMesh(mesh, rotateXForFlatPrint) {
    const copy = transformMesh(mesh, (v) => rotateXForFlatPrint
      ? { x: v.x, y: -v.z, z: v.y }
      : { x: v.x, y: v.y, z: v.z });
    copy.name = mesh.name;
    let zMin = Infinity;
    for (const triangle of copy.triangles) {
      for (const v of triangle.vertices) zMin = Math.min(zMin, v.z);
    }
    if (zMin !== 0) translateMesh(copy, 0, 0, -zMin);
    return orientMeshPositive(copy);
  }

  function orientMeshPositive(mesh) {
    if (signedVolumeTriangles(mesh.triangles) < 0) {
      mesh.triangles = mesh.triangles.map((triangle) => ({ vertices: [triangle.vertices[0], triangle.vertices[2], triangle.vertices[1]] }));
    }
    return mesh;
  }

  function translateMesh(mesh, dx, dy, dz) {
    for (const triangle of mesh.triangles) {
      for (const v of triangle.vertices) {
        v.x += dx;
        v.y += dy;
        v.z += dz;
      }
    }
    return mesh;
  }

  function extrudeProfileXZ(profile, depth) {
    const extruded = extrudePolygon(profile, depth);
    return orientMeshPositive(transformMesh(extruded, (v) => ({ x: v.x, y: v.z, z: v.y })));
  }

  function extrudeProfileYZ(profile, depth) {
    const extruded = extrudePolygon(profile, depth);
    return orientMeshPositive(transformMesh(extruded, (v) => ({ x: v.z, y: v.x, z: v.y })));
  }

  function makeBox(xMin, xMax, yMin, yMax, zMin, zMax) {
    const v000 = { x: xMin, y: yMin, z: zMin };
    const v100 = { x: xMax, y: yMin, z: zMin };
    const v110 = { x: xMax, y: yMax, z: zMin };
    const v010 = { x: xMin, y: yMax, z: zMin };
    const v001 = { x: xMin, y: yMin, z: zMax };
    const v101 = { x: xMax, y: yMin, z: zMax };
    const v111 = { x: xMax, y: yMax, z: zMax };
    const v011 = { x: xMin, y: yMax, z: zMax };
    const triangles = [
      [v000, v010, v110], [v000, v110, v100],
      [v001, v101, v111], [v001, v111, v011],
      [v000, v100, v101], [v000, v101, v001],
      [v100, v110, v111], [v100, v111, v101],
      [v110, v010, v011], [v110, v011, v111],
      [v010, v000, v001], [v010, v001, v011]
    ].map((vertices) => ({ vertices }));
    const mesh = { triangles };
    return orientMeshPositive(mesh);
  }

  function quad(triangles, a, b, c, d) {
    triangles.push({ vertices: [a, b, c] });
    triangles.push({ vertices: [a, c, d] });
  }

  function uniqueSorted(values) {
    return Array.from(new Set(values.map((v) => Number(v.toFixed(9))))).sort((a, b) => a - b);
  }

  function insideRect(x, y, rect) {
    return x > rect.xMin + 1e-9 && x < rect.xMax - 1e-9 && y > rect.yMin + 1e-9 && y < rect.yMax - 1e-9;
  }

  // A single watertight rectangular plate containing axis-aligned through slots.
  // The top and bottom faces are gridded at all slot boundaries, so internal
  // coplanar edges exactly match and no boolean stitching artifacts are needed.
  function makePlateWithSlots(paramsInput) {
    const p = numericDefaults(paramsInput);
    const xMin = -p.baseWidth / 2;
    const xMax = p.baseWidth / 2;
    const yMin = -p.baseDepth / 2;
    const yMax = p.baseDepth / 2;
    const zMin = 0;
    const zMax = p.baseThickness;
    const slotX = p.frameThickness + 2 * p.clearance;
    const slotY = p.frameWidth + 2 * p.clearance;
    const slots = [-p.frameInsetX, p.frameInsetX].map((cx) => ({
      xMin: cx - slotX / 2,
      xMax: cx + slotX / 2,
      yMin: -slotY / 2,
      yMax: slotY / 2
    }));
    const xs = uniqueSorted([xMin, xMax].concat(slots.flatMap((r) => [r.xMin, r.xMax])));
    const ys = uniqueSorted([yMin, yMax].concat(slots.flatMap((r) => [r.yMin, r.yMax])));
    const triangles = [];

    function pt(x, y, z) { return { x, y, z }; }
    function isSolidCell(cx, cy) {
      return !slots.some((rect) => insideRect(cx, cy, rect));
    }

    for (let ix = 0; ix < xs.length - 1; ix += 1) {
      for (let iy = 0; iy < ys.length - 1; iy += 1) {
        const x0 = xs[ix];
        const x1 = xs[ix + 1];
        const y0 = ys[iy];
        const y1 = ys[iy + 1];
        if (!isSolidCell((x0 + x1) / 2, (y0 + y1) / 2)) continue;
        quad(triangles, pt(x0, y0, zMax), pt(x1, y0, zMax), pt(x1, y1, zMax), pt(x0, y1, zMax));
        quad(triangles, pt(x0, y0, zMin), pt(x0, y1, zMin), pt(x1, y1, zMin), pt(x1, y0, zMin));
      }
    }

    function wallSegmentsX(y, outwardSign) {
      for (let ix = 0; ix < xs.length - 1; ix += 1) {
        const x0 = xs[ix];
        const x1 = xs[ix + 1];
        if (outwardSign < 0) quad(triangles, pt(x0, y, zMin), pt(x1, y, zMin), pt(x1, y, zMax), pt(x0, y, zMax));
        else quad(triangles, pt(x1, y, zMin), pt(x0, y, zMin), pt(x0, y, zMax), pt(x1, y, zMax));
      }
    }
    function wallSegmentsY(x, outwardSign) {
      for (let iy = 0; iy < ys.length - 1; iy += 1) {
        const y0 = ys[iy];
        const y1 = ys[iy + 1];
        if (outwardSign > 0) quad(triangles, pt(x, y0, zMin), pt(x, y1, zMin), pt(x, y1, zMax), pt(x, y0, zMax));
        else quad(triangles, pt(x, y1, zMin), pt(x, y0, zMin), pt(x, y0, zMax), pt(x, y1, zMax));
      }
    }

    wallSegmentsX(yMin, -1);
    wallSegmentsX(yMax, 1);
    wallSegmentsY(xMin, -1);
    wallSegmentsY(xMax, 1);

    function holeWallX(x, sign, rect) {
      const relevant = ys.filter((y) => y >= rect.yMin - 1e-9 && y <= rect.yMax + 1e-9);
      for (let i = 0; i < relevant.length - 1; i += 1) {
        const y0 = relevant[i];
        const y1 = relevant[i + 1];
        if (sign > 0) quad(triangles, pt(x, y0, zMin), pt(x, y1, zMin), pt(x, y1, zMax), pt(x, y0, zMax));
        else quad(triangles, pt(x, y1, zMin), pt(x, y0, zMin), pt(x, y0, zMax), pt(x, y1, zMax));
      }
    }
    function holeWallY(y, sign, rect) {
      const relevant = xs.filter((x) => x >= rect.xMin - 1e-9 && x <= rect.xMax + 1e-9);
      for (let i = 0; i < relevant.length - 1; i += 1) {
        const x0 = relevant[i];
        const x1 = relevant[i + 1];
        if (sign < 0) quad(triangles, pt(x0, y, zMin), pt(x1, y, zMin), pt(x1, y, zMax), pt(x0, y, zMax));
        else quad(triangles, pt(x1, y, zMin), pt(x0, y, zMin), pt(x0, y, zMax), pt(x1, y, zMax));
      }
    }

    for (const rect of slots) {
      holeWallX(rect.xMin, 1, rect);
      holeWallX(rect.xMax, -1, rect);
      holeWallY(rect.yMin, 1, rect);
      holeWallY(rect.yMax, -1, rect);
    }

    const mesh = orientMeshPositive({ triangles });
    mesh.name = 'base-plate';
    mesh.slots = slots;
    return mesh;
  }

  function frameProfile(paramsInput) {
    const p = numericDefaults(paramsInput);
    const hw = p.frameWidth / 2;
    return [
      { x: -hw, y: 0 },
      { x: hw, y: 0 },
      { x: hw, y: p.baseThickness },
      { x: 11, y: p.frameHeight - 8 },
      { x: 5, y: p.frameHeight - 8 },
      { x: 0, y: p.frameHeight - 14 },
      { x: -5, y: p.frameHeight - 8 },
      { x: -11, y: p.frameHeight - 8 },
      { x: -hw, y: p.baseThickness }
    ];
  }

  function makeFrame(cx, paramsInput) {
    const p = numericDefaults(paramsInput);
    const mesh = extrudeProfileYZ(frameProfile(p), p.frameThickness);
    translateMesh(mesh, cx, 0, 0);
    mesh.name = cx < 0 ? 'left-a-frame' : 'right-a-frame';
    return mesh;
  }

  function saddleBeamProfile(paramsInput) {
    const p = numericDefaults(paramsInput);
    const x0 = -p.beamLength / 2;
    const x1 = p.beamLength / 2;
    const z0 = p.beamBottomZ;
    const z1 = p.beamTopZ;
    const notchDepth = 5;
    const notchHalf = 4;
    return [
      { x: x0, y: z0 },
      { x: x1, y: z0 },
      { x: x1, y: z1 },
      { x: p.pivotX + notchHalf, y: z1 },
      { x: p.pivotX, y: z1 - notchDepth },
      { x: p.pivotX - notchHalf, y: z1 },
      { x: -p.pivotX + notchHalf, y: z1 },
      { x: -p.pivotX, y: z1 - notchDepth },
      { x: -p.pivotX - notchHalf, y: z1 },
      { x: x0, y: z1 }
    ];
  }

  function makeSaddleBeam(paramsInput) {
    const p = numericDefaults(paramsInput);
    const mesh = extrudeProfileXZ(saddleBeamProfile(p), p.beamDepth);
    mesh.name = 'twin-v-notch-saddle-beam';
    return mesh;
  }

  function pendulumProfile(paramsInput) {
    const p = numericDefaults(paramsInput);
    const r = p.bobRadius;
    const zc = -p.pendulumLength;
    const halfRod = p.rodWidth / 2;
    const halfTab = p.pivotTabWidth / 2;
    const cavityHalf = p.cavityWidth / 2;
    const upperTheta = Math.acos(halfRod / r) * 180 / Math.PI;
    const rightTop = upperTheta;
    const leftTopContinuous = -(360 - (180 - upperTheta));
    const lowerTheta = -Math.asin(Math.sqrt(r * r - cavityHalf * cavityHalf) / r) * 180 / Math.PI;
    const rightLower = lowerTheta;
    const leftLower = -180 - lowerTheta;
    const lowerZ = zc - Math.sqrt(r * r - cavityHalf * cavityHalf);
    const pts = [
      { x: -halfTab, y: 1.5 },
      { x: halfTab, y: 1.5 },
      { x: halfTab, y: -2 },
      { x: halfRod, y: -2 }
    ];
    function circlePoint(thetaDeg) {
      const a = thetaDeg * Math.PI / 180;
      return { x: r * Math.cos(a), y: zc + r * Math.sin(a) };
    }
    for (let theta = rightTop; theta >= rightLower; theta -= 4) pts.push(circlePoint(theta));
    pts.push(circlePoint(rightLower));
    pts.push({ x: cavityHalf, y: p.cavityCeilingZ });
    pts.push({ x: -cavityHalf, y: p.cavityCeilingZ });
    pts.push({ x: -cavityHalf, y: lowerZ });
    for (let theta = leftLower; theta >= leftTopContinuous; theta -= 4) pts.push(circlePoint(theta));
    pts.push(circlePoint(leftTopContinuous));
    pts.push({ x: -halfRod, y: -2 });
    pts.push({ x: -halfTab, y: -2 });
    return cleanPolygon(pts);
  }

  function makePendulum(cx, paramsInput) {
    const p = numericDefaults(paramsInput);
    const mesh = extrudeProfileXZ(pendulumProfile(p), p.pendulumThickness);
    translateMesh(mesh, cx, 0, p.pivotZ);
    mesh.name = cx < 0 ? 'pendulum-a' : 'pendulum-b';
    return mesh;
  }

  function makeCylinderY(cx, cy, cz, radius, length, segments) {
    const n = Math.max(12, segments || 32);
    const y0 = cy - length / 2;
    const y1 = cy + length / 2;
    const c0 = { x: cx, y: y0, z: cz };
    const c1 = { x: cx, y: y1, z: cz };
    const ring0 = [];
    const ring1 = [];
    for (let i = 0; i < n; i += 1) {
      const a = (2 * Math.PI * i) / n;
      const x = cx + radius * Math.cos(a);
      const z = cz + radius * Math.sin(a);
      ring0.push({ x, y: y0, z });
      ring1.push({ x, y: y1, z });
    }
    const triangles = [];
    for (let i = 0; i < n; i += 1) {
      const j = (i + 1) % n;
      triangles.push({ vertices: [ring0[i], ring0[j], ring1[j]] });
      triangles.push({ vertices: [ring0[i], ring1[j], ring1[i]] });
      triangles.push({ vertices: [c0, ring0[j], ring0[i]] });
      triangles.push({ vertices: [c1, ring1[i], ring1[j]] });
    }
    return orientMeshPositive({ triangles });
  }

  function mergeMeshes(meshes, name) {
    return {
      name,
      triangles: meshes.flatMap((mesh) => mesh.triangles.map((triangle) => ({
        vertices: triangle.vertices.map((v) => ({ x: v.x, y: v.y, z: v.z }))
      })))
    };
  }

  function serpentineRibbonProfile(paramsInput) {
    const p = numericDefaults(paramsInput);
    const samples = 96;
    const zc = p.pivotZ - p.heightRatio * p.pendulumLength;
    const halfSpan = p.bridgeSpan / 2;
    const center = [];
    for (let i = 0; i <= samples; i += 1) {
      const t = i / samples;
      center.push({
        x: -halfSpan + p.bridgeSpan * t,
        y: zc + p.bridgeAmplitude * Math.sin(2 * Math.PI * p.bridgeWaves * t)
      });
    }
    const halfWidth = p.bridgeWidth / 2;
    const upperOffsets = [];
    const lowerOffsets = [];
    for (let i = 0; i < center.length; i += 1) {
      const prev = center[Math.max(0, i - 1)];
      const next = center[Math.min(center.length - 1, i + 1)];
      const tx = next.x - prev.x;
      const ty = next.y - prev.y;
      const len = Math.hypot(tx, ty) || 1;
      const nx = -ty / len;
      const ny = tx / len;
      upperOffsets.push({ x: center[i].x + nx * halfWidth, y: center[i].y + ny * halfWidth });
      lowerOffsets.push({ x: center[i].x - nx * halfWidth, y: center[i].y - ny * halfWidth });
    }

    function interpolate(polyline, x) {
      for (let i = 0; i < polyline.length - 1; i += 1) {
        const a = polyline[i];
        const b = polyline[i + 1];
        if (x >= a.x - 1e-10 && x <= b.x + 1e-10) {
          const t = (x - a.x) / (b.x - a.x);
          return a.y + (b.y - a.y) * t;
        }
      }
      throw new Error('serpentine boundary interpolation outside polyline');
    }

    function cropPolyline(polyline, xMin, xMax) {
      const cropped = [{ x: xMin, y: interpolate(polyline, xMin) }];
      for (const point of polyline) {
        if (point.x > xMin + 1e-10 && point.x < xMax - 1e-10) cropped.push({ x: point.x, y: point.y });
      }
      cropped.push({ x: xMax, y: interpolate(polyline, xMax) });
      return cropped;
    }

    const upperExtended = upperOffsets.concat([lowerOffsets[lowerOffsets.length - 1]]);
    const lowerExtended = [upperOffsets[0]].concat(lowerOffsets);
    const upper = cropPolyline(upperExtended, -halfSpan, halfSpan);
    const lower = cropPolyline(lowerExtended, -halfSpan, halfSpan);
    const clampInnerX = halfSpan;
    const clampOuterX = halfSpan + 8;
    const clampTop = zc + 3;
    const clampBottom = zc - 3;
    const points = [
      { x: -clampOuterX, y: clampTop },
      { x: -clampInnerX, y: clampTop },
      { x: -clampInnerX, y: upper[0].y }
    ];
    for (let i = 1; i < upper.length; i += 1) points.push({ x: upper[i].x, y: upper[i].y });
    points.push(
      { x: clampInnerX, y: clampTop },
      { x: clampOuterX, y: clampTop },
      { x: clampOuterX, y: clampBottom },
      { x: clampInnerX, y: clampBottom },
      { x: clampInnerX, y: lower[lower.length - 1].y }
    );
    for (let i = lower.length - 2; i >= 0; i -= 1) points.push({ x: lower[i].x, y: lower[i].y });
    points.push({ x: -clampInnerX, y: clampBottom }, { x: -clampOuterX, y: clampBottom });
    return cleanPolygon(points);
  }

  function makeCouplingBridge(paramsInput) {
    const p = numericDefaults(paramsInput);
    const mesh = extrudeProfileXZ(serpentineRibbonProfile(p), p.bridgeDepth);
    mesh.name = 'serpentine-coupling-bridge';
    return mesh;
  }

  function generateKit(paramsInput) {
    const p = numericDefaults(paramsInput);
    const base = makePlateWithSlots(p);
    const leftFrame = makeFrame(-p.frameInsetX, p);
    const rightFrame = makeFrame(p.frameInsetX, p);
    const beam = makeSaddleBeam(p);
    const pendulumA = makePendulum(-p.pivotX, p);
    const pendulumB = makePendulum(p.pivotX, p);
    const bridge = makeCouplingBridge(p);
    const pinA = makeCylinderY(-p.pivotX, 0, p.pivotZ, 2, 18, 32);
    pinA.name = 'pivot-pin-a';
    const pinB = makeCylinderY(p.pivotX, 0, p.pivotZ, 2, 18, 32);
    pinB.name = 'pivot-pin-b';
    const assemblyParts = [base, leftFrame, rightFrame, beam, pendulumA, pendulumB, bridge, pinA, pinB];
    const parts = [
      printOrientMesh(base, false),
      printOrientMesh(leftFrame, false),
      printOrientMesh(rightFrame, false),
      printOrientMesh(beam, false),
      printOrientMesh(pendulumA, true),
      printOrientMesh(pendulumB, true),
      printOrientMesh(bridge, true),
      printOrientMesh(pinA, true),
      printOrientMesh(pinB, true)
    ];
    const assembly = mergeMeshes(assemblyParts, 'coupled-pendulum-assembly-preview');
    return { params: p, parts, assemblyParts, assembly };
  }

  function vertexKey(v) {
    return [v.x, v.y, v.z].map((n) => n.toFixed(7)).join(',');
  }

  function edgeKey(a, b) {
    const ak = vertexKey(a);
    const bk = vertexKey(b);
    return ak < bk ? ak + '|' + bk : bk + '|' + ak;
  }

  function validateMesh(mesh) {
    const edgeCounts = new Map();
    let finite = true;
    let degenerateTriangles = 0;
    let signedVolume = 0;
    const bounds = {
      minX: Infinity, maxX: -Infinity,
      minY: Infinity, maxY: -Infinity,
      minZ: Infinity, maxZ: -Infinity
    };
    for (const triangle of mesh.triangles) {
      const vs = triangle.vertices;
      for (const v of vs) {
        finite = finite && Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);
        bounds.minX = Math.min(bounds.minX, v.x); bounds.maxX = Math.max(bounds.maxX, v.x);
        bounds.minY = Math.min(bounds.minY, v.y); bounds.maxY = Math.max(bounds.maxY, v.y);
        bounds.minZ = Math.min(bounds.minZ, v.z); bounds.maxZ = Math.max(bounds.maxZ, v.z);
      }
      const ab = { x: vs[1].x - vs[0].x, y: vs[1].y - vs[0].y, z: vs[1].z - vs[0].z };
      const ac = { x: vs[2].x - vs[0].x, y: vs[2].y - vs[0].y, z: vs[2].z - vs[0].z };
      const cr = {
        x: ab.y * ac.z - ab.z * ac.y,
        y: ab.z * ac.x - ab.x * ac.z,
        z: ab.x * ac.y - ab.y * ac.x
      };
      if (!Number.isFinite(Math.hypot(cr.x, cr.y, cr.z)) || Math.hypot(cr.x, cr.y, cr.z) < 1e-9) degenerateTriangles += 1;
      signedVolume += (
        vs[0].x * (vs[1].y * vs[2].z - vs[1].z * vs[2].y)
        - vs[0].y * (vs[1].x * vs[2].z - vs[1].z * vs[2].x)
        + vs[0].z * (vs[1].x * vs[2].y - vs[1].y * vs[2].x)
      ) / 6;
      for (let e = 0; e < 3; e += 1) {
        const key = edgeKey(vs[e], vs[(e + 1) % 3]);
        edgeCounts.set(key, (edgeCounts.get(key) || 0) + 1);
      }
    }
    const badEdges = [];
    for (const [key, count] of edgeCounts) if (count !== 2) badEdges.push({ edge: key, count });
    return {
      triangleCount: mesh.triangles.length,
      edgeCount: edgeCounts.size,
      manifold: badEdges.length === 0,
      nonManifoldEdges: badEdges,
      finite,
      degenerateTriangles,
      closedVolume: signedVolume,
      positiveVolume: signedVolume > EPS,
      bounds,
      valid: finite && degenerateTriangles === 0 && badEdges.length === 0 && signedVolume > EPS
    };
  }

  function constraintReport(paramsInput) {
    const p = numericDefaults(paramsInput);
    const slotX = p.frameThickness + 2 * p.clearance;
    const slotY = p.frameWidth + 2 * p.clearance;
    const edgeMarginX = p.baseWidth / 2 - (p.frameInsetX + slotX / 2);
    const edgeMarginY = p.baseDepth / 2 - slotY / 2;
    const minimumWall = Math.min(
      p.baseThickness,
      p.frameThickness,
      p.rodWidth,
      p.pendulumThickness,
      p.bridgeWidth,
      p.bridgeDepth,
      edgeMarginX,
      edgeMarginY
    );
    const couplingHeight = p.heightRatio * p.pendulumLength;
    return {
      clearance: p.clearance,
      clearancePass: p.clearance >= 0.35,
      minimumWall,
      wallPass: minimumWall >= 2.4,
      bedWidth: p.baseWidth,
      bedDepth: p.baseDepth,
      bedPass: p.baseWidth <= p.bedWidth && p.baseDepth <= p.bedDepth,
      slotX,
      slotY,
      edgeMarginX,
      edgeMarginY,
      heightRatio: p.heightRatio,
      couplingHeight,
      couplingHeightPass: couplingHeight > 0 && couplingHeight < p.pendulumLength
    };
  }

  function geometrySelfCheck(paramsInput) {
    const p = numericDefaults(paramsInput);
    const constraints = constraintReport(p);
    try {
      const kit = generateKit(p);
      const meshReports = kit.parts.map((mesh) => Object.assign({ name: mesh.name }, validateMesh(mesh)));
      const assemblyReport = validateMesh(kit.assembly);
      const meshesValid = meshReports.every((report) => report.valid);
      const valid = meshesValid && assemblyReport.valid && constraints.clearancePass && constraints.wallPass && constraints.bedPass && constraints.couplingHeightPass;
      return {
        valid,
        meshReports,
        assemblyReport,
        constraints,
        errors: [],
        totalTriangles: meshReports.reduce((sum, report) => sum + report.triangleCount, 0)
      };
    } catch (error) {
      return { valid: false, meshReports: [], assemblyReport: null, constraints, errors: [error.message], totalTriangles: 0 };
    }
  }

  return {
    DEFAULTS,
    normalizeParams: numericDefaults,
    signedArea,
    cleanPolygon,
    triangulatePolygon,
    polygonSelfIntersections,
    extrudePolygon,
    makeBox,
    makePlateWithSlots,
    frameProfile,
    makeFrame,
    saddleBeamProfile,
    makeSaddleBeam,
    pendulumProfile,
    makePendulum,
    makeCylinderY,
    serpentineRibbonProfile,
    makeCouplingBridge,
    generateKit,
    validateMesh,
    constraintReport,
    geometrySelfCheck
  };
});
