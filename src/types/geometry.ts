export type ToolMode = 'select' | 'point' | 'segment' | 'ray' | 'eraser';

export type WorkspaceView = 'guided' | 'custom' | 'free' | 'compare' | 'reference';

export type ConstraintType = 'SSS' | 'SAS' | 'ASA' | 'SSA';

export interface Point2D {
  x: number; // in centimetres (0 .. 20)
  y: number; // in centimetres (0 .. 13), y increases downward in SVG
}

export interface DraftPoint extends Point2D {
  id: string;
  label: string;
}

export interface DraftSegment {
  id: string;
  p1Id: string;
  p2Id: string;
  isConstruction?: boolean;
}

export interface DraftRay {
  id: string;
  originId: string;
  angleRad: number; // screen angle in radians (atan2(dy, dx))
  lengthCm: number; // rendered visual length in cm
}

export interface DraftArc {
  id: string;
  center: Point2D;
  radius: number; // cm
  startAngle: number; // radians
  endAngle: number; // radians
  sweepCcw: boolean; // direction of sweep in screen coordinates
  isFullCircle?: boolean;
}

export interface AngleMark {
  id: string;
  vertex: Point2D;
  point: Point2D;
  degrees: number;
}

export interface CanvasSnapshot {
  points: DraftPoint[];
  segments: DraftSegment[];
  rays: DraftRay[];
  arcs: DraftArc[];
  angleMarks: AngleMark[];
}

export interface CompassState {
  visible: boolean;
  center: Point2D;
  radius: number; // cm (1.0 .. 12.0)
  angle: number; // radians (direction of pencil leg from pivot)
}

export interface ProtractorState {
  visible: boolean;
  center: Point2D;
  rotation: number; // radians (direction of 0-deg right baseline)
  sightAngleDeg: number; // 0..180 degrees measured CCW above baseline
}

export interface RulerState {
  visible: boolean;
  origin: Point2D; // 0 cm mark position
  rotation: number; // radians
  lengthCm: number; // 14 cm
}

export interface SnapCandidate {
  point: Point2D;
  kind: 'point' | 'intersection' | 'ruler' | 'grid';
  pointId?: string;
  label?: string;
}

export interface TriangleConstraint {
  type: ConstraintType;
  /** Base side c = AB in cm */
  sideAB: number;
  /** Side b = AC in cm (used in SSS, SAS) */
  sideAC?: number;
  /** Side a = BC in cm (used in SSS, SSA) */
  sideBC?: number;
  /** Angle at A in degrees (used in SAS, ASA, SSA) */
  angleA?: number;
  /** Angle at B in degrees (used in ASA) */
  angleB?: number;
}

export interface SolvedTriangle {
  sideAB: number; // c
  sideBC: number; // a
  sideAC: number; // b
  angleA: number;
  angleB: number;
  angleC: number;
  perimeter: number;
  area: number;
}

export interface FeasibilityResult {
  status: 'unique' | 'ambiguous' | 'impossible';
  solutionCount: 0 | 1 | 2;
  solutions: SolvedTriangle[];
  reason: string;
  mathExpression: string; // KaTeX expression explaining theorem / inequality
}

export interface ChallengeStep {
  title: string;
  instruction: string;
  instrumentHint: 'ruler' | 'compass' | 'protractor' | 'segment' | 'point';
}

export interface ChallengeTask {
  id: string;
  code: string;
  title: string;
  curriculumNote: string;
  summary: string;
  constraint: TriangleConstraint;
  steps: ChallengeStep[];
  reflectionPrompt: string;
}

export interface DetectedTriangle {
  id: string;
  vertices: [DraftPoint, DraftPoint, DraftPoint];
  /** Lengths opposite vertices [0], [1], [2] respectively -> [d(1,2), d(0,2), d(0,1)] */
  sides: [number, number, number];
  /** Interior angles at vertices [0], [1], [2] in degrees */
  angles: [number, number, number];
  perimeter: number;
  area: number;
  sideClass: 'Equilateral' | 'Isosceles' | 'Scalene';
  angleClass: 'Acute' | 'Right' | 'Obtuse';
}

export interface CriterionCheck {
  label: string;
  mathLabel: string;
  target: string;
  measured: string;
  passed: boolean;
}

export interface VerificationResult {
  status: 'idle' | 'in_progress' | 'passed' | 'needs_adjustment' | 'impossible_confirmed';
  headline: string;
  feedback: string;
  checks: CriterionCheck[];
  matchedTriangleId?: string;
  matchedSolutionIndex?: number;
}

export interface RecordedTriangle {
  id: string;
  name: string;
  vertexLabels: [string, string, string];
  /** Exact coordinates in cm as constructed on the drafting sheet */
  vertices: [Point2D, Point2D, Point2D];
  /** Lengths opposite vertices [0], [1], [2] respectively -> [d(1,2), d(0,2), d(0,1)] */
  sides: [number, number, number];
  /** Interior angles at vertices [0], [1], [2] in degrees */
  angles: [number, number, number];
  perimeter: number;
  area: number;
  sideClass: 'Equilateral' | 'Isosceles' | 'Scalene';
  angleClass: 'Acute' | 'Right' | 'Obtuse';
  recordedAt: number;
}

export type SimilarityStatus = 'congruent' | 'similar' | 'not_similar';

export interface CorrespondingVertexPair {
  index1: number;
  index2: number;
  label1: string;
  label2: string;
  angle1: number;
  angle2: number;
  angleDiff: number;
  angleMatches: boolean;
}

export interface CorrespondingSidePair {
  sideLabel1: string;
  sideLabel2: string;
  endpoints1: [number, number];
  endpoints2: [number, number];
  length1: number;
  length2: number;
  ratio: number;
  scaledResidualCm: number;
  congruentDiffCm: number;
  ratioMatches: boolean;
  congruentMatches: boolean;
}

export interface TriangleComparisonResult {
  status: SimilarityStatus;
  /** Maps T1 vertex i -> T2 vertex vertexMapping[i] */
  vertexMapping: [number, number, number];
  /** Best-fit scale factor k from Triangle 1 -> Triangle 2 */
  scaleFactor: number;
  /** Simple rational string like "3/2" or "2" when k is close to a clean fraction */
  niceFraction: string | null;
  /** True when aligning Triangle 2 onto Triangle 1 requires a mirror flip (reflection) */
  requiresReflection: boolean;
  vertexPairs: [CorrespondingVertexPair, CorrespondingVertexPair, CorrespondingVertexPair];
  sidePairs: [CorrespondingSidePair, CorrespondingSidePair, CorrespondingSidePair];
  maxAngleDiff: number;
  maxRatioDeviation: number;
  perimeterRatio: number;
  areaRatio: number;
  statementLatex: string;
  criterionLabel: string;
  headline: string;
  explanation: string;
}

