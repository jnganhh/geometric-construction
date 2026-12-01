import {
  CanvasSnapshot,
  CriterionCheck,
  DetectedTriangle,
  DraftArc,
  DraftPoint,
  DraftRay,
  DraftSegment,
  FeasibilityResult,
  Point2D,
  SolvedTriangle,
  TriangleConstraint,
  VerificationResult,
} from '../types/geometry';

export const WORLD_WIDTH_CM = 20;
export const WORLD_HEIGHT_CM = 13;
export const PX_PER_CM = 50; // 1000 x 650 SVG viewBox

export const LENGTH_TOLERANCE_CM = 0.25;
export const ANGLE_TOLERANCE_DEG = 2.0;

export function dist(a: Point2D, b: Point2D): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function normalizeAngle(rad: number): number {
  let a = rad % (2 * Math.PI);
  if (a < 0) a += 2 * Math.PI;
  return a;
}

/** Shortest positive angle between two vectors from vertex p -> a and p -> b in degrees [0..180] */
export function interiorAngleDeg(a: Point2D, vertex: Point2D, b: Point2D): number {
  const v1x = a.x - vertex.x;
  const v1y = a.y - vertex.y;
  const v2x = b.x - vertex.x;
  const v2y = b.y - vertex.y;
  const m1 = Math.hypot(v1x, v1y);
  const m2 = Math.hypot(v2x, v2y);
  if (m1 < 1e-6 || m2 < 1e-6) return 0;
  const cosVal = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (m1 * m2)));
  return radToDeg(Math.acos(cosVal));
}

/** Check if an angle theta lies on a drawn DraftArc */
export function isAngleOnArc(theta: number, arc: DraftArc): boolean {
  if (arc.isFullCircle) return true;
  const t = normalizeAngle(theta);
  const s = normalizeAngle(arc.startAngle);
  const e = normalizeAngle(arc.endAngle);
  const tol = 0.06; // ~3.4 deg margin so endpoints snap nicely

  // In SVG screen coordinates, increasing angle is clockwise (sweepFlag = 1).
  // sweepCcw === true means decreasing angle (counter-clockwise on screen, sweepFlag = 0).
  const spanCw = normalizeAngle(e - s);
  const spanCcw = normalizeAngle(s - e);

  if (!arc.sweepCcw) {
    const dt = normalizeAngle(t - s);
    return dt <= spanCw + tol || dt >= 2 * Math.PI - tol;
  } else {
    const dt = normalizeAngle(s - t);
    return dt <= spanCcw + tol || dt >= 2 * Math.PI - tol;
  }
}

/** Circle-Circle intersections */
export function circleCircleIntersections(
  c1: Point2D,
  r1: number,
  c2: Point2D,
  r2: number
): Point2D[] {
  const d = dist(c1, c2);
  if (d < 1e-6 || d > r1 + r2 + 1e-4 || d < Math.abs(r1 - r2) - 1e-4) {
    return [];
  }
  const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
  const hSq = Math.max(0, r1 * r1 - a * a);
  const h = Math.sqrt(hSq);
  const xm = c1.x + (a * (c2.x - c1.x)) / d;
  const ym = c1.y + (a * (c2.y - c1.y)) / d;

  const rx = (-(c2.y - c1.y) * h) / d;
  const ry = ((c2.x - c1.x) * h) / d;

  if (h < 1e-4) {
    return [{ x: xm, y: ym }];
  }
  return [
    { x: xm + rx, y: ym + ry },
    { x: xm - rx, y: ym - ry },
  ];
}

/** Line (p1 -> p2, parameter t) and Circle intersections. Returns points with parameter t. */
export function lineCircleIntersections(
  p1: Point2D,
  p2: Point2D,
  center: Point2D,
  radius: number
): Array<{ point: Point2D; t: number }> {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const fx = p1.x - center.x;
  const fy = p1.y - center.y;

  const A = dx * dx + dy * dy;
  if (A < 1e-9) return [];
  const B = 2 * (fx * dx + fy * dy);
  const C = fx * fx + fy * fy - radius * radius;

  const disc = B * B - 4 * A * C;
  if (disc < -1e-4) return [];
  const sqrtD = Math.sqrt(Math.max(0, disc));
  const t1 = (-B - sqrtD) / (2 * A);
  const t2 = (-B + sqrtD) / (2 * A);

  const results: Array<{ point: Point2D; t: number }> = [
    { point: { x: p1.x + t1 * dx, y: p1.y + t1 * dy }, t: t1 },
  ];
  if (Math.abs(t2 - t1) > 1e-4) {
    results.push({ point: { x: p1.x + t2 * dx, y: p1.y + t2 * dy }, t: t2 });
  }
  return results;
}

/** Line-Line intersection returning point and parameters (t on line 1, u on line 2) */
export function lineLineIntersection(
  p1: Point2D,
  p2: Point2D,
  p3: Point2D,
  p4: Point2D
): { point: Point2D; t: number; u: number } | null {
  const x1 = p1.x, y1 = p1.y;
  const x2 = p2.x, y2 = p2.y;
  const x3 = p3.x, y3 = p3.y;
  const x4 = p4.x, y4 = p4.y;

  const denom = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
  if (Math.abs(denom) < 1e-7) return null;

  const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / denom;
  const u = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / denom;

  return {
    point: { x: x1 + t * (x2 - x1), y: y1 + t * (y2 - y1) },
    t,
    u,
  };
}

/** Computes all mathematically exact intersection points on the drafting sheet */
export function computeAllIntersections(snapshot: CanvasSnapshot): Point2D[] {
  const pointMap = new Map(snapshot.points.map((p) => [p.id, p]));
  const raw: Point2D[] = [];

  const inBounds = (p: Point2D) =>
    p.x >= 0.1 && p.x <= WORLD_WIDTH_CM - 0.1 && p.y >= 0.1 && p.y <= WORLD_HEIGHT_CM - 0.1;

  // 1. Arc-Arc intersections
  for (let i = 0; i < snapshot.arcs.length; i++) {
    for (let j = i + 1; j < snapshot.arcs.length; j++) {
      const a1 = snapshot.arcs[i];
      const a2 = snapshot.arcs[j];
      const pts = circleCircleIntersections(a1.center, a1.radius, a2.center, a2.radius);
      for (const p of pts) {
        const ang1 = Math.atan2(p.y - a1.center.y, p.x - a1.center.x);
        const ang2 = Math.atan2(p.y - a2.center.y, p.x - a2.center.x);
        if (isAngleOnArc(ang1, a1) && isAngleOnArc(ang2, a2) && inBounds(p)) {
          raw.push(p);
        }
      }
    }
  }

  // Helper to get ray endpoint
  const rayToPair = (ray: DraftRay): [Point2D, Point2D] | null => {
    const o = pointMap.get(ray.originId);
    if (!o) return null;
    return [
      o,
      {
        x: o.x + Math.cos(ray.angleRad) * ray.lengthCm,
        y: o.y + Math.sin(ray.angleRad) * ray.lengthCm,
      },
    ];
  };

  // 2. Arc-Ray intersections
  for (const arc of snapshot.arcs) {
    for (const ray of snapshot.rays) {
      const pair = rayToPair(ray);
      if (!pair) continue;
      const hits = lineCircleIntersections(pair[0], pair[1], arc.center, arc.radius);
      for (const hit of hits) {
        if (hit.t >= 0.01 && hit.t <= 1.05) {
          const ang = Math.atan2(hit.point.y - arc.center.y, hit.point.x - arc.center.x);
          if (isAngleOnArc(ang, arc) && inBounds(hit.point)) {
            raw.push(hit.point);
          }
        }
      }
    }
  }

  // 3. Arc-Segment intersections
  for (const arc of snapshot.arcs) {
    for (const seg of snapshot.segments) {
      const p1 = pointMap.get(seg.p1Id);
      const p2 = pointMap.get(seg.p2Id);
      if (!p1 || !p2) continue;
      const hits = lineCircleIntersections(p1, p2, arc.center, arc.radius);
      for (const hit of hits) {
        if (hit.t >= -0.01 && hit.t <= 1.01) {
          const ang = Math.atan2(hit.point.y - arc.center.y, hit.point.x - arc.center.x);
          if (isAngleOnArc(ang, arc) && inBounds(hit.point)) {
            raw.push(hit.point);
          }
        }
      }
    }
  }

  // 4. Ray-Ray intersections
  for (let i = 0; i < snapshot.rays.length; i++) {
    const r1 = rayToPair(snapshot.rays[i]);
    if (!r1) continue;
    for (let j = i + 1; j < snapshot.rays.length; j++) {
      const r2 = rayToPair(snapshot.rays[j]);
      if (!r2) continue;
      const hit = lineLineIntersection(r1[0], r1[1], r2[0], r2[1]);
      if (hit && hit.t >= 0.02 && hit.t <= 1.05 && hit.u >= 0.02 && hit.u <= 1.05 && inBounds(hit.point)) {
        raw.push(hit.point);
      }
    }
  }

  // 5. Ray-Segment intersections
  for (const ray of snapshot.rays) {
    const r = rayToPair(ray);
    if (!r) continue;
    for (const seg of snapshot.segments) {
      const p1 = pointMap.get(seg.p1Id);
      const p2 = pointMap.get(seg.p2Id);
      if (!p1 || !p2) continue;
      const hit = lineLineIntersection(r[0], r[1], p1, p2);
      if (hit && hit.t >= 0.02 && hit.t <= 1.05 && hit.u >= 0.01 && hit.u <= 0.99 && inBounds(hit.point)) {
        raw.push(hit.point);
      }
    }
  }

  // Deduplicate close intersections & exclude ones already covered by an existing DraftPoint
  const unique: Point2D[] = [];
  for (const pt of raw) {
    const onExistingPoint = snapshot.points.some((ep) => dist(ep, pt) < 0.14);
    if (onExistingPoint) continue;
    const dup = unique.some((u) => dist(u, pt) < 0.12);
    if (!dup) unique.push(pt);
  }
  return unique;
}

/** Project a point onto the ruler's top drawing edge if close */
export function snapToRulerEdge(
  pt: Point2D,
  rulerOrigin: Point2D,
  rulerRotation: number,
  rulerLength: number,
  maxDistCm = 0.35
): Point2D | null {
  const ux = Math.cos(rulerRotation);
  const uy = Math.sin(rulerRotation);
  const vx = pt.x - rulerOrigin.x;
  const vy = pt.y - rulerOrigin.y;
  const along = vx * ux + vy * uy;
  const perp = Math.abs(-vx * uy + vy * ux);
  if (perp <= maxDistCm && along >= -0.15 && along <= rulerLength + 0.15) {
    const clampedAlong = Math.max(0, Math.min(rulerLength, along));
    // Snap to 0.1 cm increments along the ruler edge
    const quantized = Math.round(clampedAlong * 10) / 10;
    return {
      x: rulerOrigin.x + ux * quantized,
      y: rulerOrigin.y + uy * quantized,
    };
  }
  return null;
}

/** Detect all closed triangles formed by non-construction segments */
export function detectTriangles(snapshot: CanvasSnapshot): DetectedTriangle[] {
  const pointMap = new Map(snapshot.points.map((p) => [p.id, p]));
  const adj = new Map<string, Set<string>>();

  for (const seg of snapshot.segments) {
    if (seg.p1Id === seg.p2Id) continue;
    if (!adj.has(seg.p1Id)) adj.set(seg.p1Id, new Set());
    if (!adj.has(seg.p2Id)) adj.set(seg.p2Id, new Set());
    adj.get(seg.p1Id)!.add(seg.p2Id);
    adj.get(seg.p2Id)!.add(seg.p1Id);
  }

  const ids = Array.from(adj.keys()).sort();
  const triangles: DetectedTriangle[] = [];

  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      if (!adj.get(ids[i])!.has(ids[j])) continue;
      for (let k = j + 1; k < ids.length; k++) {
        if (adj.get(ids[i])!.has(ids[k]) && adj.get(ids[j])!.has(ids[k])) {
          const rawPts = [pointMap.get(ids[i]), pointMap.get(ids[j]), pointMap.get(ids[k])];
          if (!rawPts[0] || !rawPts[1] || !rawPts[2]) continue;
          const [p0, p1, p2] = (rawPts as [DraftPoint, DraftPoint, DraftPoint]).sort((a, b) =>
            a.label.localeCompare(b.label)
          );

          const s0 = dist(p1, p2); // opposite p0
          const s1 = dist(p0, p2); // opposite p1
          const s2 = dist(p0, p1); // opposite p2
          const perimeter = s0 + s1 + s2;
          const sp = perimeter / 2;
          const areaSq = sp * (sp - s0) * (sp - s1) * (sp - s2);
          if (areaSq <= 0.01) continue; // Degenerate / collinear

          const area = Math.sqrt(areaSq);
          const a0 = interiorAngleDeg(p1, p0, p2);
          const a1 = interiorAngleDeg(p0, p1, p2);
          const a2 = interiorAngleDeg(p0, p2, p1);

          const eqTol = 0.25;
          let sideClass: DetectedTriangle['sideClass'] = 'Scalene';
          if (Math.abs(s0 - s1) < eqTol && Math.abs(s1 - s2) < eqTol) {
            sideClass = 'Equilateral';
          } else if (
            Math.abs(s0 - s1) < eqTol ||
            Math.abs(s1 - s2) < eqTol ||
            Math.abs(s0 - s2) < eqTol
          ) {
            sideClass = 'Isosceles';
          }

          const maxAng = Math.max(a0, a1, a2);
          let angleClass: DetectedTriangle['angleClass'] = 'Acute';
          if (Math.abs(maxAng - 90) <= 1.8) {
            angleClass = 'Right';
          } else if (maxAng > 90) {
            angleClass = 'Obtuse';
          }

          triangles.push({
            id: `${ids[i]}-${ids[j]}-${ids[k]}`,
            vertices: [p0, p1, p2],
            sides: [s0, s1, s2],
            angles: [a0, a1, a2],
            perimeter,
            area,
            sideClass,
            angleClass,
          });
        }
      }
    }
  }
  return triangles;
}

/** Solve exact triangle(s) and check mathematical feasibility for MPM2D constraints */
export function analyzeConstraint(c: TriangleConstraint): FeasibilityResult {
  const fmt = (n: number) => n.toFixed(1);

  if (c.type === 'SSS') {
    const ab = c.sideAB;
    const ac = c.sideAC ?? 5;
    const bc = c.sideBC ?? 6;
    const sides = [ab, ac, bc].sort((x, y) => x - y);

    if (sides[0] + sides[1] <= sides[2] + 1e-6) {
      return {
        status: 'impossible',
        solutionCount: 0,
        solutions: [],
        reason: `Violates the Triangle Inequality Theorem: the two shorter sides (${fmt(sides[0])} cm + ${fmt(sides[1])} cm = ${fmt(sides[0] + sides[1])} cm) are not strictly greater than the longest side (${fmt(sides[2])} cm). The compass arcs will never intersect.`,
        mathExpression: `${fmt(sides[0])} + ${fmt(sides[1])} = ${fmt(sides[0] + sides[1])} \\le ${fmt(sides[2])}`,
      };
    }

    // Law of Cosines
    const angleA = radToDeg(Math.acos(Math.max(-1, Math.min(1, (ab * ab + ac * ac - bc * bc) / (2 * ab * ac)))));
    const angleB = radToDeg(Math.acos(Math.max(-1, Math.min(1, (ab * ab + bc * bc - ac * ac) / (2 * ab * bc)))));
    const angleC = 180 - angleA - angleB;
    const perimeter = ab + ac + bc;
    const s = perimeter / 2;
    const area = Math.sqrt(Math.max(0, s * (s - ab) * (s - ac) * (s - bc)));

    return {
      status: 'unique',
      solutionCount: 1,
      solutions: [{ sideAB: ab, sideAC: ac, sideBC: bc, angleA, angleB, angleC, perimeter, area }],
      reason: `Satisfies the Triangle Inequality Theorem. By SSS congruence, these three side lengths determine exactly one unique triangle (up to congruence).`,
      mathExpression: `${fmt(sides[0])} + ${fmt(sides[1])} = ${fmt(sides[0] + sides[1])} > ${fmt(sides[2])}`,
    };
  }

  if (c.type === 'SAS') {
    const ab = c.sideAB;
    const ac = c.sideAC ?? 6;
    const angleA = c.angleA ?? 50;
    if (angleA <= 0 || angleA >= 180) {
      return {
        status: 'impossible',
        solutionCount: 0,
        solutions: [],
        reason: 'The included angle must be strictly between 0° and 180°.',
        mathExpression: `0^\\circ < \\angle A < 180^\\circ`,
      };
    }

    const radA = degToRad(angleA);
    const bc = Math.sqrt(ab * ab + ac * ac - 2 * ab * ac * Math.cos(radA));
    const angleB = radToDeg(Math.acos(Math.max(-1, Math.min(1, (ab * ab + bc * bc - ac * ac) / (2 * ab * bc)))));
    const angleC = 180 - angleA - angleB;
    const perimeter = ab + ac + bc;
    const area = 0.5 * ab * ac * Math.sin(radA);

    return {
      status: 'unique',
      solutionCount: 1,
      solutions: [{ sideAB: ab, sideAC: ac, sideBC: bc, angleA, angleB, angleC, perimeter, area }],
      reason: `By SAS congruence, two sides and their included angle determine one unique triangle. Cosine Law gives BC ≈ ${fmt(bc)} cm.`,
      mathExpression: `BC = \\sqrt{${fmt(ab)}^2 + ${fmt(ac)}^2 - 2(${fmt(ab)})(${fmt(ac)})\\cos ${Math.round(angleA)}^\\circ} \\approx ${fmt(bc)}\\text{ cm}`,
    };
  }

  if (c.type === 'ASA') {
    const ab = c.sideAB;
    const angleA = c.angleA ?? 40;
    const angleB = c.angleB ?? 65;

    if (angleA + angleB >= 180) {
      return {
        status: 'impossible',
        solutionCount: 0,
        solutions: [],
        reason: `The interior angles of a triangle must sum to 180°. Here ∠A + ∠B = ${fmt(angleA + angleB)}° ≥ 180°, so the rays from A and B diverge and never meet.`,
        mathExpression: `${Math.round(angleA)}^\\circ + ${Math.round(angleB)}^\\circ = ${Math.round(angleA + angleB)}^\\circ \\ge 180^\\circ`,
      };
    }

    const angleC = 180 - angleA - angleB;
    const sinC = Math.sin(degToRad(angleC));
    const bc = (ab * Math.sin(degToRad(angleA))) / sinC;
    const ac = (ab * Math.sin(degToRad(angleB))) / sinC;
    const perimeter = ab + ac + bc;
    const area = 0.5 * ab * ac * Math.sin(degToRad(angleA));

    return {
      status: 'unique',
      solutionCount: 1,
      solutions: [{ sideAB: ab, sideAC: ac, sideBC: bc, angleA, angleB, angleC, perimeter, area }],
      reason: `Since ∠A + ∠B < 180°, the third angle is ∠C = ${fmt(angleC)}°. By ASA congruence, one unique triangle is formed.`,
      mathExpression: `\\angle C = 180^\\circ - ${Math.round(angleA)}^\\circ - ${Math.round(angleB)}^\\circ = ${Math.round(angleC)}^\\circ`,
    };
  }

  // SSA (Side-Side-Angle / Ambiguous Case)
  const ab = c.sideAB; // adjacent side c
  const angleA = c.angleA ?? 35;
  const bc = c.sideBC ?? 5.5; // opposite side a
  const radA = degToRad(angleA);
  const h = ab * Math.sin(radA);

  if (angleA >= 90) {
    if (bc <= ab + 1e-6) {
      return {
        status: 'impossible',
        solutionCount: 0,
        solutions: [],
        reason: `Because ∠A ≥ 90°, the opposite side BC must be strictly longer than AB (${fmt(ab)} cm) to close the triangle.`,
        mathExpression: `\\angle A = ${Math.round(angleA)}^\\circ \\ge 90^\\circ \\text{ and } BC = ${fmt(bc)} \\le ${fmt(ab)}`,
      };
    }
    const sinC = (ab * Math.sin(radA)) / bc;
    const angleC = radToDeg(Math.asin(Math.min(1, sinC)));
    const angleB = 180 - angleA - angleC;
    const ac = (bc * Math.sin(degToRad(angleB))) / Math.sin(radA);
    const perimeter = ab + ac + bc;
    const area = 0.5 * ab * ac * Math.sin(radA);
    return {
      status: 'unique',
      solutionCount: 1,
      solutions: [{ sideAB: ab, sideAC: ac, sideBC: bc, angleA, angleB, angleC, perimeter, area }],
      reason: `With obtuse/right ∠A and BC > AB, the arc from B crosses the ray from A once.`,
      mathExpression: `BC = ${fmt(bc)}\\text{ cm} > AB = ${fmt(ab)}\\text{ cm}`,
    };
  }

  // Acute angle A
  if (bc < h - 0.05) {
    return {
      status: 'impossible',
      solutionCount: 0,
      solutions: [],
      reason: `Side BC (${fmt(bc)} cm) is shorter than the perpendicular height h = AB · sin(∠A) ≈ ${fmt(h)} cm, so the compass arc from B cannot reach the ray from A.`,
      mathExpression: `h = ${fmt(ab)}\\sin ${Math.round(angleA)}^\\circ \\approx ${fmt(h)}\\text{ cm} > BC = ${fmt(bc)}\\text{ cm}`,
    };
  }

  if (Math.abs(bc - h) <= 0.05) {
    const angleC = 90;
    const angleB = 90 - angleA;
    const ac = ab * Math.cos(radA);
    const perimeter = ab + ac + bc;
    const area = 0.5 * ab * ac * Math.sin(radA);
    return {
      status: 'unique',
      solutionCount: 1,
      solutions: [{ sideAB: ab, sideAC: ac, sideBC: bc, angleA, angleB, angleC, perimeter, area }],
      reason: `BC equals the altitude h ≈ ${fmt(h)} cm, producing exactly one right triangle.`,
      mathExpression: `BC = h = ${fmt(ab)}\\sin ${Math.round(angleA)}^\\circ \\approx ${fmt(h)}\\text{ cm}`,
    };
  }

  if (bc >= ab - 0.01) {
    const sinC = Math.min(1, (ab * Math.sin(radA)) / bc);
    const angleC = radToDeg(Math.asin(sinC));
    const angleB = 180 - angleA - angleC;
    const ac = (bc * Math.sin(degToRad(angleB))) / Math.sin(radA);
    const perimeter = ab + ac + bc;
    const area = 0.5 * ab * ac * Math.sin(radA);
    return {
      status: 'unique',
      solutionCount: 1,
      solutions: [{ sideAB: ab, sideAC: ac, sideBC: bc, angleA, angleB, angleC, perimeter, area }],
      reason: `Because BC ≥ AB, the arc from B intersects the ray from A at only one point on the positive side.`,
      mathExpression: `BC = ${fmt(bc)}\\text{ cm} \\ge AB = ${fmt(ab)}\\text{ cm}`,
    };
  }

  // Ambiguous case: h < bc < ab -> 2 distinct triangles!
  const sinC = Math.min(1, (ab * Math.sin(radA)) / bc);
  const angleC1 = radToDeg(Math.asin(sinC));
  const angleB1 = 180 - angleA - angleC1;
  const ac1 = (bc * Math.sin(degToRad(angleB1))) / Math.sin(radA);
  const sol1: SolvedTriangle = {
    sideAB: ab,
    sideAC: ac1,
    sideBC: bc,
    angleA,
    angleB: angleB1,
    angleC: angleC1,
    perimeter: ab + ac1 + bc,
    area: 0.5 * ab * ac1 * Math.sin(radA),
  };

  const angleC2 = 180 - angleC1;
  const angleB2 = 180 - angleA - angleC2;
  const ac2 = (bc * Math.sin(degToRad(angleB2))) / Math.sin(radA);
  const sol2: SolvedTriangle = {
    sideAB: ab,
    sideAC: ac2,
    sideBC: bc,
    angleA,
    angleB: angleB2,
    angleC: angleC2,
    perimeter: ab + ac2 + bc,
    area: 0.5 * ab * ac2 * Math.sin(radA),
  };

  return {
    status: 'ambiguous',
    solutionCount: 2,
    solutions: [sol1, sol2],
    reason: `Ambiguous SSA Case! Since h ≈ ${fmt(h)} cm < BC (${fmt(bc)} cm) < AB (${fmt(ab)} cm), the compass arc from B intersects the ray from A at two points, giving two valid non-congruent triangles (AC ≈ ${fmt(ac1)} cm or ${fmt(ac2)} cm).`,
    mathExpression: `h \\approx ${fmt(h)} < ${fmt(bc)} < ${fmt(ab)} \\implies 2\\text{ triangles}`,
  };
}

/** Verify student's drawn triangles against a target TriangleConstraint */
export function verifyConstruction(
  snapshot: CanvasSnapshot,
  constraint: TriangleConstraint,
  feasibility: FeasibilityResult,
  impossibleDeclared: boolean
): VerificationResult {
  const triangles = detectTriangles(snapshot);

  if (feasibility.status === 'impossible') {
    if (impossibleDeclared) {
      return {
        status: 'impossible_confirmed',
        headline: 'Correctly identified as impossible',
        feedback: `Well done! ${feasibility.reason}`,
        checks: [
          {
            label: 'Feasibility test',
            mathLabel: constraint.type === 'SSS' ? 'a + b > c' : '\\angle A + \\angle B < 180^\\circ',
            target: 'Impossible',
            measured: 'Confirmed',
            passed: true,
          },
        ],
      };
    }

    const hasEvidence = snapshot.arcs.length >= 2 || snapshot.rays.length >= 2;
    return {
      status: hasEvidence ? 'in_progress' : 'idle',
      headline: hasEvidence ? 'Notice what happened on the canvas?' : 'Test the constraints on the canvas',
      feedback: hasEvidence
        ? 'Your construction marks do not intersect to close a triangle. Review the Triangle Inequality / angle sum rule, then click "Confirm Triangle Is Impossible" below.'
        : 'Try constructing the base and sweeping the required compass arcs (or drawing the angle rays) to see whether a closed triangle can exist.',
      checks: [],
    };
  }

  if (triangles.length === 0) {
    const segCount = snapshot.segments.length;
    const arcCount = snapshot.arcs.length;
    const rayCount = snapshot.rays.length;
    if (segCount === 0 && arcCount === 0 && rayCount === 0) {
      return {
        status: 'idle',
        headline: 'Ready to construct',
        feedback: 'Start by placing the ruler to draw your base segment, then use the compass and protractor to locate the third vertex.',
        checks: [],
      };
    }
    return {
      status: 'in_progress',
      headline: 'Construction in progress',
      feedback:
        segCount < 3
          ? `You have drawn ${segCount} segment${segCount === 1 ? '' : 's'}, ${arcCount} compass arc${arcCount === 1 ? '' : 's'}, and ${rayCount} ray${rayCount === 1 ? '' : 's'}. Connect all three vertices with the Segment tool to close your triangle.`
          : 'Make sure all three segments meet cleanly at shared vertices (snap endpoints onto points or intersections) to form a closed triangle.',
      checks: [],
    };
  }

  // Evaluate every detected triangle across all 6 vertex permutations (A, B, C) -> best fit
  const perms: Array<[number, number, number]> = [
    [0, 1, 2],
    [0, 2, 1],
    [1, 0, 2],
    [1, 2, 0],
    [2, 0, 1],
    [2, 1, 0],
  ];

  let bestScore = Infinity;
  let bestChecks: CriterionCheck[] = [];
  let bestPassed = false;
  let bestTriId: string | undefined;
  let bestSolIdx = 0;

  for (const tri of triangles) {
    for (const [iA, iB, iC] of perms) {
      const pA = tri.vertices[iA];
      const pB = tri.vertices[iB];
      const pC = tri.vertices[iC];

      const measAB = dist(pA, pB);
      const measAC = dist(pA, pC);
      const measBC = dist(pB, pC);
      const measAngA = tri.angles[iA];
      const measAngB = tri.angles[iB];

      const checks: CriterionCheck[] = [];
      let score = 0;

      // Always check AB
      const errAB = Math.abs(measAB - constraint.sideAB);
      score += errAB * 10;
      checks.push({
        label: 'Side AB',
        mathLabel: 'AB',
        target: `${constraint.sideAB.toFixed(1)} cm`,
        measured: `${measAB.toFixed(1)} cm`,
        passed: errAB <= LENGTH_TOLERANCE_CM,
      });

      if (constraint.type === 'SSS') {
        const tAC = constraint.sideAC ?? 5;
        const tBC = constraint.sideBC ?? 6;
        const errAC = Math.abs(measAC - tAC);
        const errBC = Math.abs(measBC - tBC);
        score += errAC * 10 + errBC * 10;
        checks.push(
          {
            label: 'Side AC',
            mathLabel: 'AC',
            target: `${tAC.toFixed(1)} cm`,
            measured: `${measAC.toFixed(1)} cm`,
            passed: errAC <= LENGTH_TOLERANCE_CM,
          },
          {
            label: 'Side BC',
            mathLabel: 'BC',
            target: `${tBC.toFixed(1)} cm`,
            measured: `${measBC.toFixed(1)} cm`,
            passed: errBC <= LENGTH_TOLERANCE_CM,
          }
        );
      } else if (constraint.type === 'SAS') {
        const tAngA = constraint.angleA ?? 50;
        const tAC = constraint.sideAC ?? 6;
        const errAngA = Math.abs(measAngA - tAngA);
        const errAC = Math.abs(measAC - tAC);
        score += errAngA * 1.4 + errAC * 10;
        checks.push(
          {
            label: 'Included Angle A',
            mathLabel: '\\angle A',
            target: `${tAngA.toFixed(0)}°`,
            measured: `${measAngA.toFixed(1)}°`,
            passed: errAngA <= ANGLE_TOLERANCE_DEG,
          },
          {
            label: 'Side AC',
            mathLabel: 'AC',
            target: `${tAC.toFixed(1)} cm`,
            measured: `${measAC.toFixed(1)} cm`,
            passed: errAC <= LENGTH_TOLERANCE_CM,
          }
        );
      } else if (constraint.type === 'ASA') {
        const tAngA = constraint.angleA ?? 40;
        const tAngB = constraint.angleB ?? 65;
        const errAngA = Math.abs(measAngA - tAngA);
        const errAngB = Math.abs(measAngB - tAngB);
        score += errAngA * 1.4 + errAngB * 1.4;
        checks.push(
          {
            label: 'Angle A',
            mathLabel: '\\angle A',
            target: `${tAngA.toFixed(0)}°`,
            measured: `${measAngA.toFixed(1)}°`,
            passed: errAngA <= ANGLE_TOLERANCE_DEG,
          },
          {
            label: 'Angle B',
            mathLabel: '\\angle B',
            target: `${tAngB.toFixed(0)}°`,
            measured: `${measAngB.toFixed(1)}°`,
            passed: errAngB <= ANGLE_TOLERANCE_DEG,
          }
        );
      } else if (constraint.type === 'SSA') {
        const tAngA = constraint.angleA ?? 35;
        const tBC = constraint.sideBC ?? 5.5;
        const errAngA = Math.abs(measAngA - tAngA);
        const errBC = Math.abs(measBC - tBC);
        score += errAngA * 1.4 + errBC * 10;
        checks.push(
          {
            label: 'Angle A',
            mathLabel: '\\angle A',
            target: `${tAngA.toFixed(0)}°`,
            measured: `${measAngA.toFixed(1)}°`,
            passed: errAngA <= ANGLE_TOLERANCE_DEG,
          },
          {
            label: 'Opposite Side BC',
            mathLabel: 'BC',
            target: `${tBC.toFixed(1)} cm`,
            measured: `${measBC.toFixed(1)} cm`,
            passed: errBC <= LENGTH_TOLERANCE_CM,
          }
        );
      }

      const allPassed = checks.every((ch) => ch.passed);
      if (score < bestScore) {
        bestScore = score;
        bestChecks = checks;
        bestPassed = allPassed;
        bestTriId = tri.id;

        // Identify which ambiguous solution it matches if SSA has 2 solutions
        if (feasibility.solutions.length === 2) {
          const d0 = Math.abs(measAC - feasibility.solutions[0].sideAC);
          const d1 = Math.abs(measAC - feasibility.solutions[1].sideAC);
          bestSolIdx = d0 <= d1 ? 0 : 1;
        }
      }
    }
  }

  if (bestPassed) {
    const extraMsg =
      feasibility.status === 'ambiguous'
        ? ` You constructed Solution ${bestSolIdx + 1} of 2! Challenge yourself to use the second arc-ray intersection to construct the alternate valid triangle as well.`
        : ' All side lengths and angles are within Ontario drafting precision tolerances (±0.25 cm, ±2.0°).';
    return {
      status: 'passed',
      headline: 'Accurate construction verified',
      feedback: `Excellent geometric drafting!${extraMsg}`,
      checks: bestChecks,
      matchedTriangleId: bestTriId,
      matchedSolutionIndex: bestSolIdx,
    };
  }

  const failing = bestChecks.filter((c) => !c.passed);
  const firstFail = failing[0];
  return {
    status: 'needs_adjustment',
    headline: 'Almost there — refine your measurements',
    feedback: firstFail
      ? `${firstFail.label} measures ${firstFail.measured} instead of ${firstFail.target}. Use the compass radius control or protractor sight arm to tighten the accuracy, then reconnect the vertex.`
      : 'Check your side lengths and angles against the given constraints.',
    checks: bestChecks,
    matchedTriangleId: bestTriId,
  };
}

/** Compute optional subtle ghost reference coordinates (centered on the drafting paper) */
export function computeGhostTrianglePoints(
  constraint: TriangleConstraint,
  feasibility: FeasibilityResult
): Array<[Point2D, Point2D, Point2D]> {
  if (feasibility.solutions.length === 0) return [];
  const results: Array<[Point2D, Point2D, Point2D]> = [];
  const baseY = 9.5;
  const startX = Math.max(2.5, (WORLD_WIDTH_CM - constraint.sideAB) / 2);

  for (const sol of feasibility.solutions) {
    const A: Point2D = { x: startX, y: baseY };
    const B: Point2D = { x: startX + sol.sideAB, y: baseY };
    const radA = degToRad(sol.angleA);
    const C: Point2D = {
      x: A.x + sol.sideAC * Math.cos(radA),
      y: A.y - sol.sideAC * Math.sin(radA), // upward in SVG
    };
    results.push([A, B, C]);
  }
  return results;
}

/** Generate clean SVG path string for a DraftArc */
export function arcToSvgPath(arc: DraftArc): string {
  const cx = arc.center.x * PX_PER_CM;
  const cy = arc.center.y * PX_PER_CM;
  const r = arc.radius * PX_PER_CM;

  if (arc.isFullCircle) {
    return `M ${cx - r} ${cy} A ${r} ${r} 0 1 0 ${cx + r} ${cy} A ${r} ${r} 0 1 0 ${cx - r} ${cy}`;
  }

  const sx = cx + Math.cos(arc.startAngle) * r;
  const sy = cy + Math.sin(arc.startAngle) * r;
  const ex = cx + Math.cos(arc.endAngle) * r;
  const ey = cy + Math.sin(arc.endAngle) * r;

  const span = arc.sweepCcw
    ? normalizeAngle(arc.startAngle - arc.endAngle)
    : normalizeAngle(arc.endAngle - arc.startAngle);

  const largeArcFlag = span > Math.PI ? 1 : 0;
  const sweepFlag = arc.sweepCcw ? 0 : 1;

  return `M ${sx.toFixed(2)} ${sy.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 ${largeArcFlag} ${sweepFlag} ${ex.toFixed(2)} ${ey.toFixed(2)}`;
}
