export type ToolMode = 'select' | 'point' | 'segment' | 'ray' | 'eraser';

export type WorkspaceView = 'guided' | 'custom' | 'free' | 'reference';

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
