import {
  CorrespondingSidePair,
  CorrespondingVertexPair,
  DetectedTriangle,
  Point2D,
  RecordedTriangle,
  SimilarityStatus,
  TriangleComparisonResult,
} from '../types/geometry';
import { degToRad, dist, interiorAngleDeg } from './geometryMath';

export const SIMILARITY_ANGLE_TOL_DEG = 3.5;
export const CONGRUENCE_ANGLE_TOL_DEG = 3.0;
export const CONGRUENCE_SIDE_TOL_CM = 0.3;
export const CONGRUENCE_SCALE_TOL = 0.05;
export const SIMILARITY_RATIO_DEV_TOL = 0.075;
export const SIMILARITY_RESIDUAL_TOL_CM = 0.32;

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

/** Returns a clean rational representation (e.g. "2", "3/2", "1/2") when k is close to a simple fraction */
export function formatNiceScaleFraction(k: number): string | null {
  if (!Number.isFinite(k) || k <= 0) return null;
  let bestNum = 1;
  let bestDen = 1;
  let bestErr = Infinity;

  for (let den = 1; den <= 8; den++) {
    const num = Math.round(k * den);
    if (num <= 0 || num > 40) continue;
    const err = Math.abs(num / den - k);
    if (err < bestErr) {
      bestErr = err;
      bestNum = num;
      bestDen = den;
    }
  }

  if (bestErr <= 0.025 * Math.max(1, k)) {
    const g = gcd(bestNum, bestDen);
    const n = bestNum / g;
    const d = bestDen / g;
    return d === 1 ? `${n}` : `${n}/${d}`;
  }
  return null;
}

/** 2D signed double-area (cross product) of (a -> b) x (a -> c) in SVG coordinates */
export function signedCross(a: Point2D, b: Point2D, c: Point2D): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

/** Convert a DetectedTriangle from the canvas into a storable RecordedTriangle */
export function createRecordedTriangle(
  tri: DetectedTriangle,
  sequenceNumber: number
): RecordedTriangle {
  const [v0, v1, v2] = tri.vertices;
  return {
    id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: `Triangle ${sequenceNumber}`,
    vertexLabels: [v0.label, v1.label, v2.label],
    vertices: [
      { x: v0.x, y: v0.y },
      { x: v1.x, y: v1.y },
      { x: v2.x, y: v2.y },
    ],
    sides: [...tri.sides] as [number, number, number],
    angles: [...tri.angles] as [number, number, number],
    perimeter: tri.perimeter,
    area: tri.area,
    sideClass: tri.sideClass,
    angleClass: tri.angleClass,
    recordedAt: Date.now(),
  };
}

/** Build a RecordedTriangle directly from three 2D points (used for classroom demo pairs) */
export function createRecordedTriangleFromPoints(
  name: string,
  vertexLabels: [string, string, string],
  vertices: [Point2D, Point2D, Point2D]
): RecordedTriangle {
  const [p0, p1, p2] = vertices;
  const s0 = dist(p1, p2);
  const s1 = dist(p0, p2);
  const s2 = dist(p0, p1);
  const perimeter = s0 + s1 + s2;
  const sp = perimeter / 2;
  const area = Math.sqrt(Math.max(0, sp * (sp - s0) * (sp - s1) * (sp - s2)));
  const a0 = interiorAngleDeg(p1, p0, p2);
  const a1 = interiorAngleDeg(p0, p1, p2);
  const a2 = interiorAngleDeg(p0, p2, p1);

  const eqTol = 0.25;
  let sideClass: RecordedTriangle['sideClass'] = 'Scalene';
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
  let angleClass: RecordedTriangle['angleClass'] = 'Acute';
  if (Math.abs(maxAng - 90) <= 1.8) {
    angleClass = 'Right';
  } else if (maxAng > 90) {
    angleClass = 'Obtuse';
  }

  return {
    id: `demo-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name,
    vertexLabels,
    vertices,
    sides: [s0, s1, s2],
    angles: [a0, a1, a2],
    perimeter,
    area,
    sideClass,
    angleClass,
    recordedAt: Date.now(),
  };
}

/** Check whether a canvas triangle has identical coordinates to an already-recorded triangle */
export function isTriangleAlreadyRecorded(
  tri: DetectedTriangle,
  recorded: RecordedTriangle[]
): boolean {
  return recorded.some((rec) =>
    tri.vertices.every((tv) => rec.vertices.some((rv) => dist(tv, rv) < 0.08))
  );
}

/** Classroom demo presets so teachers can showcase Similar, Congruent, and Not Similar immediately */
export function createDemoPair(
  kind: 'similar' | 'congruent' | 'not_similar'
): [RecordedTriangle, RecordedTriangle] {
  if (kind === 'similar') {
    // 4-5-6 triangle vs rotated 6-7.5-9 triangle (exact scale factor k = 1.5 = 3/2)
    const t1 = createRecordedTriangleFromPoints(
      'Demo △1 (4–5–6)',
      ['A', 'B', 'C'],
      [
        { x: 4, y: 10 },
        { x: 10, y: 10 }, // AB = 6
        { x: 6.25, y: 10 - 3.30719 }, // AC = 4, BC = 5
      ]
    );
    // Rotate by -22 deg and scale by 1.5
    const ang = degToRad(-22);
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    const rotScale = (pt: Point2D): Point2D => {
      const dx = (pt.x - 4) * 1.5;
      const dy = (pt.y - 10) * 1.5;
      return {
        x: 6 + dx * cos - dy * sin,
        y: 10 + dx * sin + dy * cos,
      };
    };
    const t2 = createRecordedTriangleFromPoints(
      'Demo △2 (6–7.5–9)',
      ['D', 'E', 'F'],
      [rotScale(t1.vertices[0]), rotScale(t1.vertices[1]), rotScale(t1.vertices[2])]
    );
    return [t1, t2];
  }

  if (kind === 'congruent') {
    // Right 6-8-10 triangle vs reflected & rotated 6-8-10 triangle (k = 1.00)
    const t1 = createRecordedTriangleFromPoints(
      'Demo △1 (6–8–10)',
      ['A', 'B', 'C'],
      [
        { x: 4, y: 10 },
        { x: 12, y: 10 }, // AB = 8
        { x: 4, y: 4 }, // AC = 6, BC = 10
      ]
    );
    // Mirror horizontally and rotate 30 deg
    const ang = degToRad(28);
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    const flipRot = (pt: Point2D): Point2D => {
      const dx = -(pt.x - 8);
      const dy = pt.y - 7;
      return {
        x: 10 + dx * cos - dy * sin,
        y: 7 + dx * sin + dy * cos,
      };
    };
    const t2 = createRecordedTriangleFromPoints(
      'Demo △2 (Flipped 6–8–10)',
      ['P', 'Q', 'R'],
      [flipRot(t1.vertices[0]), flipRot(t1.vertices[1]), flipRot(t1.vertices[2])]
    );
    return [t1, t2];
  }

  // Not similar: 6-5-4 triangle vs 6-7-8 triangle
  const t1 = createRecordedTriangleFromPoints(
    'Demo △1 (4–5–6)',
    ['A', 'B', 'C'],
    [
      { x: 4, y: 10 },
      { x: 10, y: 10 },
      { x: 6.25, y: 10 - 3.30719 },
    ]
  );
  const t2 = createRecordedTriangleFromPoints(
    'Demo △2 (6–7–8)',
    ['D', 'E', 'F'],
    [
      { x: 4, y: 10 },
      { x: 12, y: 10 }, // DE = 8
      { x: 7.1875, y: 10 - 5.0833 }, // DF = 6, EF = 7
    ]
  );
  return [t1, t2];
}

const PERMUTATIONS: Array<[number, number, number]> = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0],
];

// Edge definitions in order: (0,1), (1,2), (2,0)
const EDGE_PAIRS: Array<[number, number]> = [
  [0, 1],
  [1, 2],
  [2, 0],
];

/**
 * Compare two recorded triangles across all 6 vertex correspondences to determine
 * whether they are Congruent (k = 1), Similar (scale factor k), or Not Similar.
 */
export function compareTriangles(
  t1: RecordedTriangle,
  t2: RecordedTriangle
): TriangleComparisonResult {
  const cross1 = signedCross(t1.vertices[0], t1.vertices[1], t1.vertices[2]);

  let bestScore = Infinity;
  let bestPerm: [number, number, number] = [0, 1, 2];
  let bestK = 1;
  let bestRequiresReflection = false;

  for (let pIdx = 0; pIdx < PERMUTATIONS.length; pIdx++) {
    const perm = PERMUTATIONS[pIdx];
    const angleDiffs = [0, 1, 2].map((i) => Math.abs(t1.angles[i] - t2.angles[perm[i]]));
    const meanAngleDiff = (angleDiffs[0] + angleDiffs[1] + angleDiffs[2]) / 3;

    let num = 0;
    let den = 0;
    const ratios: number[] = [];
    for (const [u, v] of EDGE_PAIRS) {
      const opp1 = 3 - u - v;
      const opp2 = 3 - perm[u] - perm[v];
      const l1 = t1.sides[opp1];
      const l2 = t2.sides[opp2];
      num += l1 * l2;
      den += l1 * l1;
      ratios.push(l2 / Math.max(l1, 1e-6));
    }
    const k = den > 1e-9 ? num / den : 1;
    const maxRatioDev = Math.max(...ratios.map((r) => Math.abs(r - k) / Math.max(k, 1e-6)));

    const cross2 = signedCross(
      t2.vertices[perm[0]],
      t2.vertices[perm[1]],
      t2.vertices[perm[2]]
    );
    const reqRefl = cross1 * cross2 < 0;

    // Combined mismatch score with subtle tie-breakers favoring direct orientation & natural order
    const score =
      meanAngleDiff +
      maxRatioDev * 100 +
      (reqRefl ? 0.002 : 0) +
      pIdx * 0.0001;

    if (score < bestScore) {
      bestScore = score;
      bestPerm = perm;
      bestK = k;
      bestRequiresReflection = reqRefl;
    }
  }

  // Disambiguate vertex labels with prime notation (A', B', C') if T2 reuses any letter from T1
  const t1LabelSet = new Set(t1.vertexLabels);
  const t2DisplayLabels = t2.vertexLabels.map((lbl) =>
    t1LabelSet.has(lbl) ? `${lbl}'` : lbl
  ) as [string, string, string];

  const vertexPairs = [0, 1, 2].map((i) => {
    const j = bestPerm[i];
    const angle1 = t1.angles[i];
    const angle2 = t2.angles[j];
    const angleDiff = Math.abs(angle1 - angle2);
    return {
      index1: i,
      index2: j,
      label1: t1.vertexLabels[i],
      label2: t2DisplayLabels[j],
      angle1,
      angle2,
      angleDiff,
      angleMatches: angleDiff <= SIMILARITY_ANGLE_TOL_DEG,
    };
  }) as [CorrespondingVertexPair, CorrespondingVertexPair, CorrespondingVertexPair];

  const sidePairs = EDGE_PAIRS.map(([u, v]) => {
    const ju = bestPerm[u];
    const jv = bestPerm[v];
    const opp1 = 3 - u - v;
    const opp2 = 3 - ju - jv;
    const length1 = t1.sides[opp1];
    const length2 = t2.sides[opp2];
    const ratio = length2 / Math.max(length1, 1e-6);
    const scaledResidualCm = Math.abs(length2 - bestK * length1);
    const congruentDiffCm = Math.abs(length2 - length1);
    const relDev = Math.abs(ratio - bestK) / Math.max(bestK, 1e-6);
    return {
      sideLabel1: `${t1.vertexLabels[u]}${t1.vertexLabels[v]}`,
      sideLabel2: `${t2DisplayLabels[ju]}${t2DisplayLabels[jv]}`,
      endpoints1: [u, v] as [number, number],
      endpoints2: [ju, jv] as [number, number],
      length1,
      length2,
      ratio,
      scaledResidualCm,
      congruentDiffCm,
      ratioMatches: relDev <= SIMILARITY_RATIO_DEV_TOL || scaledResidualCm <= SIMILARITY_RESIDUAL_TOL_CM,
      congruentMatches: congruentDiffCm <= CONGRUENCE_SIDE_TOL_CM,
    };
  }) as [CorrespondingSidePair, CorrespondingSidePair, CorrespondingSidePair];

  const maxAngleDiff = Math.max(...vertexPairs.map((vp) => vp.angleDiff));
  const maxRatioDeviation = Math.max(
    ...sidePairs.map((sp) => Math.abs(sp.ratio - bestK) / Math.max(bestK, 1e-6))
  );

  const isCongruent =
    maxAngleDiff <= CONGRUENCE_ANGLE_TOL_DEG &&
    Math.abs(bestK - 1) <= CONGRUENCE_SCALE_TOL &&
    sidePairs.every((sp) => sp.congruentMatches);

  const isSimilar =
    !isCongruent &&
    maxAngleDiff <= SIMILARITY_ANGLE_TOL_DEG &&
    sidePairs.every((sp) => sp.ratioMatches);

  const status: SimilarityStatus = isCongruent
    ? 'congruent'
    : isSimilar
      ? 'similar'
      : 'not_similar';

  const niceFraction = formatNiceScaleFraction(bestK);
  const t1Letters = `${t1.vertexLabels[0]}${t1.vertexLabels[1]}${t1.vertexLabels[2]}`;
  const t2Letters = `${t2DisplayLabels[bestPerm[0]]}${t2DisplayLabels[bestPerm[1]]}${t2DisplayLabels[bestPerm[2]]}`;

  const perimeterRatio = t2.perimeter / Math.max(t1.perimeter, 1e-6);
  const areaRatio = t2.area / Math.max(t1.area, 1e-6);

  if (status === 'congruent') {
    return {
      status,
      vertexMapping: bestPerm,
      scaleFactor: bestK,
      niceFraction: '1',
      requiresReflection: bestRequiresReflection,
      vertexPairs,
      sidePairs,
      maxAngleDiff,
      maxRatioDeviation,
      perimeterRatio,
      areaRatio,
      statementLatex: `\\triangle ${t1Letters} \\cong \\triangle ${t2Letters}`,
      criterionLabel: 'Congruent · Similar with k = 1',
      headline: 'Congruent Triangles · k = 1.00',
      explanation: `All corresponding angles are equal and all corresponding sides have the same length (scale factor k ≈ ${bestK.toFixed(2)} = 1). Congruent triangles are a special case of similar triangles with scale factor 1${bestRequiresReflection ? ' — flip (reflect) and rotate to match them perfectly.' : ' — slide and rotate to match them perfectly.'}`,
    };
  }

  if (status === 'similar') {
    const showFrac = niceFraction && niceFraction.includes('/');
    const fracSuffix = showFrac ? ` (${niceFraction})` : '';
    const directionWord = bestK > 1 ? 'an enlargement' : 'a reduction';
    return {
      status,
      vertexMapping: bestPerm,
      scaleFactor: bestK,
      niceFraction,
      requiresReflection: bestRequiresReflection,
      vertexPairs,
      sidePairs,
      maxAngleDiff,
      maxRatioDeviation,
      perimeterRatio,
      areaRatio,
      statementLatex: `\\triangle ${t1Letters} \\sim \\triangle ${t2Letters}`,
      criterionLabel: `Similar · Scale Factor k = ${bestK.toFixed(2)}${fracSuffix}`,
      headline: `Similar Triangles · k = ${bestK.toFixed(2)}${fracSuffix}`,
      explanation: `Corresponding angles are equal (within ${maxAngleDiff.toFixed(1)}°) and all three pairs of corresponding sides share a constant scale factor k = ${bestK.toFixed(2)}${fracSuffix} — ${directionWord} from ${t1.name} to ${t2.name}. Notice the area scales by k² ≈ ${(bestK * bestK).toFixed(2)}.`,
    };
  }

  const ratioMin = Math.min(...sidePairs.map((sp) => sp.ratio));
  const ratioMax = Math.max(...sidePairs.map((sp) => sp.ratio));
  return {
    status,
    vertexMapping: bestPerm,
    scaleFactor: bestK,
    niceFraction: null,
    requiresReflection: bestRequiresReflection,
    vertexPairs,
    sidePairs,
    maxAngleDiff,
    maxRatioDeviation,
    perimeterRatio,
    areaRatio,
    statementLatex: `\\triangle ${t1Letters} \\not\\sim \\triangle ${t2Letters}`,
    criterionLabel: 'Not Similar · No Constant Scale Factor',
    headline: 'Neither Congruent nor Similar',
    explanation: `Even under the closest vertex matching, corresponding angles differ by up to ${maxAngleDiff.toFixed(1)}° and the side ratios range from ${ratioMin.toFixed(2)} to ${ratioMax.toFixed(2)}. Because there is no constant scale factor k, the triangles have different shapes.`,
  };
}

function easeInOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return clamped < 0.5
    ? 4 * clamped * clamped * clamped
    : 1 - Math.pow(-2 * clamped + 2, 3) / 2;
}

function shortestAngleDelta(from: number, to: number): number {
  let d = (to - from) % (2 * Math.PI);
  if (d > Math.PI) d -= 2 * Math.PI;
  if (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

export interface MatchStageGeometry {
  pxPerCm: number;
  /** Interpolated SVG pixel coordinates for T1 in order [0, 1, 2] */
  t1PointsPx: [Point2D, Point2D, Point2D];
  /** Interpolated SVG pixel coordinates for T2 in T1-corresponding order [perm[0], perm[1], perm[2]] */
  t2MappedPointsPx: [Point2D, Point2D, Point2D];
  /** Labels of T2 in T1-corresponding order */
  t2MappedLabels: [string, string, string];
  /** Dilated T1 SVG pixel coordinates (scaled about anchor vertex by activeScale) */
  t1DilatedPointsPx: [Point2D, Point2D, Point2D];
  /** The anchor vertex pixel position of T1 at the current frame */
  anchorPx: Point2D;
  /** Active scale factor applied to the dilated preview */
  activeScale: number;
}

/**
 * Computes exact, smoothly interpolated SVG coordinates for side-by-side (matchProgress=0)
 * through matched-together (matchProgress=1) and dilation (dilateProgress=0..1).
 *
 * T1 never reflects; T2 smoothly rotates and (if requiresReflection) flips across its matched
 * baseline so that both triangles align upright at the selected anchor vertex.
 */
export function computeMatchStageGeometry(
  t1: RecordedTriangle,
  t2: RecordedTriangle,
  comparison: TriangleComparisonResult,
  anchorIdx: 0 | 1 | 2,
  matchProgress: number,
  dilateProgress: number,
  stageWidthPx: number,
  stageHeightPx: number
): MatchStageGeometry {
  const perm = comparison.vertexMapping;
  const i0 = anchorIdx;
  const i1 = ((anchorIdx + 1) % 3) as 0 | 1 | 2;
  const i2 = ((anchorIdx + 2) % 3) as 0 | 1 | 2;

  const j0 = perm[i0];
  const j1 = perm[i1];
  const j2 = perm[i2];

  // Local frame helper: express triangle vertices around centroid with +u along (idx0 -> idx1)
  const buildLocalFrame = (verts: [Point2D, Point2D, Point2D], a: number, b: number) => {
    const cx = (verts[0].x + verts[1].x + verts[2].x) / 3;
    const cy = (verts[0].y + verts[1].y + verts[2].y) / 3;
    const startAngle = Math.atan2(verts[b].y - verts[a].y, verts[b].x - verts[a].x);
    const cos = Math.cos(startAngle);
    const sin = Math.sin(startAngle);
    // e_u = (cos, sin), e_v = (-sin, cos)
    const uv = verts.map((p) => {
      const dx = p.x - cx;
      const dy = p.y - cy;
      return {
        u: dx * cos + dy * sin,
        v: -dx * sin + dy * cos,
      };
    }) as [{ u: number; v: number }, { u: number; v: number }, { u: number; v: number }];
    return { startAngle, uv };
  };

  const f1 = buildLocalFrame(t1.vertices, i0, i1);
  const f2 = buildLocalFrame(t2.vertices, j0, j1);

  // Choose target baseline angle for T1 so third vertex i2 sits UPWARD (negative y in SVG) without flipping T1
  // For angle = 0: e_v = (0, +1), so y = v. If uv[i2].v < 0, angle = 0 puts i2 upward.
  // For angle = PI: e_v = (0, -1), so y = -v. If uv[i2].v > 0, angle = PI puts i2 upward.
  const t1TargetAngle = f1.uv[i2].v <= 0 ? 0 : Math.PI;
  const t2TargetAngle = t1TargetAngle;

  // Determine exact flip needed for T2 to match T1's upward orientation along t2TargetAngle
  const t2TargetSign = t2TargetAngle === 0 ? 1 : -1;
  // At target angle without flip, y of j2 relative to centroid is t2TargetSign * f2.uv[j2].v
  // Wait: e_v(0) = (0, 1) -> y = +v; e_v(PI) = (0, -1) -> y = -v. We need y(j2) < y(j0) (upward!).
  const unflippedDy2 = t2TargetSign * (f2.uv[j2].v - f2.uv[j0].v);
  const needsFlip2 = unflippedDy2 > 0;

  const evalPose = (
    uv: [{ u: number; v: number }, { u: number; v: number }, { u: number; v: number }],
    center: Point2D,
    angle: number,
    flipV: number
  ): [Point2D, Point2D, Point2D] => {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    return uv.map(({ u, v }) => {
      const vf = v * flipV;
      return {
        x: center.x + u * cos - vf * sin,
        y: center.y + u * sin + vf * cos,
      };
    }) as [Point2D, Point2D, Point2D];
  };

  // Compute canonical matched coordinates (in cm) anchored at (0, 0) for bounding-box sizing
  const cosT = Math.cos(t1TargetAngle);
  const sinT = Math.sin(t1TargetAngle);
  const t1AnchorOffset = {
    x: f1.uv[i0].u * cosT - f1.uv[i0].v * sinT,
    y: f1.uv[i0].u * sinT + f1.uv[i0].v * cosT,
  };
  const t1MatchedRaw = evalPose(f1.uv, { x: -t1AnchorOffset.x, y: -t1AnchorOffset.y }, t1TargetAngle, 1);

  const flipFinal2 = needsFlip2 ? -1 : 1;
  const t2AnchorOffset = {
    x: f2.uv[j0].u * cosT - f2.uv[j0].v * flipFinal2 * sinT,
    y: f2.uv[j0].u * sinT + f2.uv[j0].v * flipFinal2 * cosT,
  };
  const t2MatchedRaw = evalPose(
    f2.uv,
    { x: -t2AnchorOffset.x, y: -t2AnchorOffset.y },
    t2TargetAngle,
    flipFinal2
  );

  // Also check dilated T1 bounding box so dilation never clips out of the viewport
  const k = comparison.scaleFactor;
  const t1DilatedMaxRaw = t1MatchedRaw.map((p) => ({
    x: p.x * k,
    y: p.y * k,
  }));

  // Compute bounding box of separated shapes (in drawn orientation around origin)
  const t1DrawnLocal = evalPose(f1.uv, { x: 0, y: 0 }, f1.startAngle, 1);
  const t2DrawnLocal = evalPose(f2.uv, { x: 0, y: 0 }, f2.startAngle, 1);

  const boundsOf = (pts: Point2D[]) => {
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    return { minX, maxX, minY, maxY, w: maxX - minX, h: maxY - minY };
  };

  const b1Sep = boundsOf(t1DrawnLocal);
  const b2Sep = boundsOf(t2DrawnLocal);
  const bMatched = boundsOf([...t1MatchedRaw, ...t2MatchedRaw, ...t1DilatedMaxRaw]);

  const gapCm = 1.6;
  const totalSepW = b1Sep.w + b2Sep.w + gapCm;
  const totalSepH = Math.max(b1Sep.h, b2Sep.h);

  const reqW = Math.max(totalSepW, bMatched.w, 4);
  const reqH = Math.max(totalSepH, bMatched.h, 3);

  const padX = 76;
  const padY = 66;
  const pxPerCm = Math.min(
    (stageWidthPx - padX * 2) / reqW,
    (stageHeightPx - padY * 2) / reqH,
    56
  );

  // Stage center in cm coordinates
  const stageCenterCm = {
    x: stageWidthPx / 2 / pxPerCm,
    y: stageHeightPx / 2 / pxPerCm,
  };

  // Separated centers (left & right of stageCenterCm)
  const sepLeftX = stageCenterCm.x - totalSepW / 2 - b1Sep.minX;
  const sepRightX = stageCenterCm.x - totalSepW / 2 + b1Sep.w + gapCm - b2Sep.minX;
  const t1SepCenter: Point2D = {
    x: sepLeftX,
    y: stageCenterCm.y - (b1Sep.minY + b1Sep.maxY) / 2,
  };
  const t2SepCenter: Point2D = {
    x: sepRightX,
    y: stageCenterCm.y - (b2Sep.minY + b2Sep.maxY) / 2,
  };

  // Matched anchor position in cm so the combined matched bounding box is dead-center
  const matchedAnchorCm: Point2D = {
    x: stageCenterCm.x - (bMatched.minX + bMatched.maxX) / 2,
    y: stageCenterCm.y - (bMatched.minY + bMatched.maxY) / 2,
  };

  const t1MatchedCenter: Point2D = {
    x: matchedAnchorCm.x - t1AnchorOffset.x,
    y: matchedAnchorCm.y - t1AnchorOffset.y,
  };
  const t2MatchedCenter: Point2D = {
    x: matchedAnchorCm.x - t2AnchorOffset.x,
    y: matchedAnchorCm.y - t2AnchorOffset.y,
  };

  // Smoothly interpolate poses using eased matchProgress
  const e = easeInOutCubic(matchProgress);

  const c1: Point2D = {
    x: t1SepCenter.x + (t1MatchedCenter.x - t1SepCenter.x) * e,
    y: t1SepCenter.y + (t1MatchedCenter.y - t1SepCenter.y) * e,
  };
  const a1 = f1.startAngle + shortestAngleDelta(f1.startAngle, t1TargetAngle) * e;
  const t1Cm = evalPose(f1.uv, c1, a1, 1);

  const c2: Point2D = {
    x: t2SepCenter.x + (t2MatchedCenter.x - t2SepCenter.x) * e,
    y: t2SepCenter.y + (t2MatchedCenter.y - t2SepCenter.y) * e,
  };
  const a2 = f2.startAngle + shortestAngleDelta(f2.startAngle, t2TargetAngle) * e;
  const flip2 = needsFlip2 ? Math.cos(Math.PI * e) : 1;
  const t2RawCm = evalPose(f2.uv, c2, a2, flip2);

  // Order T2 points by T1 correspondence: index m corresponds to T1 vertex m
  const t2MappedCm: [Point2D, Point2D, Point2D] = [
    t2RawCm[perm[0]],
    t2RawCm[perm[1]],
    t2RawCm[perm[2]],
  ];
  const t2MappedLabels: [string, string, string] = [
    comparison.vertexPairs[0].label2,
    comparison.vertexPairs[1].label2,
    comparison.vertexPairs[2].label2,
  ];

  // Dilation about T1's anchor vertex
  const activeScale = 1 + Math.max(0, Math.min(1, dilateProgress)) * (k - 1);
  const anchorCm = t1Cm[i0];
  const t1DilatedCm = t1Cm.map((p) => ({
    x: anchorCm.x + (p.x - anchorCm.x) * activeScale,
    y: anchorCm.y + (p.y - anchorCm.y) * activeScale,
  })) as [Point2D, Point2D, Point2D];

  const toPx = (p: Point2D): Point2D => ({
    x: p.x * pxPerCm,
    y: p.y * pxPerCm,
  });

  return {
    pxPerCm,
    t1PointsPx: [toPx(t1Cm[0]), toPx(t1Cm[1]), toPx(t1Cm[2])],
    t2MappedPointsPx: [toPx(t2MappedCm[0]), toPx(t2MappedCm[1]), toPx(t2MappedCm[2])],
    t2MappedLabels,
    t1DilatedPointsPx: [toPx(t1DilatedCm[0]), toPx(t1DilatedCm[1]), toPx(t1DilatedCm[2])],
    anchorPx: toPx(anchorCm),
    activeScale,
  };
}
