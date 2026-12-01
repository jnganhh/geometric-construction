import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  Compass,
  FlipHorizontal2,
  Layers,
  Maximize2,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { DetectedTriangle, Point2D, RecordedTriangle } from '../types/geometry';
import {
  compareTriangles,
  computeMatchStageGeometry,
  createDemoPair,
} from '../utils/triangleCompare';
import { normalizeAngle } from '../utils/geometryMath';
import { MathText } from './MathText';

interface TriangleCompareWorkspaceProps {
  recordedTriangles: RecordedTriangle[];
  selectedId1: string | null;
  selectedId2: string | null;
  onSelectId1: (id: string) => void;
  onSelectId2: (id: string) => void;
  onDeleteRecorded: (id: string) => void;
  onClearAllRecorded: () => void;
  onRenameRecorded: (id: string, name: string) => void;
  onLoadDemoPair: (pair: [RecordedTriangle, RecordedTriangle]) => void;
  onGoToFreeCanvas: (clearFirst?: boolean) => void;
  unrecordedCanvasTriangles: DetectedTriangle[];
  onRecordCanvasTriangles: () => void;
}

const STAGE_W = 800;
const STAGE_H = 460;

// Color-coded corner accents so students immediately see which vertices correspond
const CORNER_COLORS = ['#d97706', '#0d9488', '#e11d48']; // Amber, Teal, Rose

function polygonPointsStr(pts: [Point2D, Point2D, Point2D]): string {
  return `${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)} ${pts[1].x.toFixed(1)},${pts[1].y.toFixed(1)} ${pts[2].x.toFixed(1)},${pts[2].y.toFixed(1)}`;
}

function drawAngleArcPath(
  vertex: Point2D,
  otherA: Point2D,
  otherB: Point2D,
  radius: number
): string {
  const angA = Math.atan2(otherA.y - vertex.y, otherA.x - vertex.x);
  const angB = Math.atan2(otherB.y - vertex.y, otherB.x - vertex.x);
  const diff = normalizeAngle(angB - angA);
  const startAng = diff <= Math.PI ? angA : angB;
  const endAng = diff <= Math.PI ? angB : angA;
  const sx = vertex.x + Math.cos(startAng) * radius;
  const sy = vertex.y + Math.sin(startAng) * radius;
  const ex = vertex.x + Math.cos(endAng) * radius;
  const ey = vertex.y + Math.sin(endAng) * radius;
  return `M ${sx.toFixed(1)} ${sy.toFixed(1)} A ${radius} ${radius} 0 0 1 ${ex.toFixed(1)} ${ey.toFixed(1)}`;
}

export const TriangleCompareWorkspace: React.FC<TriangleCompareWorkspaceProps> = ({
  recordedTriangles,
  selectedId1,
  selectedId2,
  onSelectId1,
  onSelectId2,
  onDeleteRecorded,
  onClearAllRecorded,
  onRenameRecorded,
  onLoadDemoPair,
  onGoToFreeCanvas,
  unrecordedCanvasTriangles,
  onRecordCanvasTriangles,
}) => {
  const [matchProgress, setMatchProgress] = useState(0);
  const [dilateProgress, setDilateProgress] = useState(0);
  const [anchorIdx, setAnchorIdx] = useState<0 | 1 | 2>(0);
  const [showLabels, setShowLabels] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

  const animRef = useRef<number | null>(null);

  const tri1 = useMemo(
    () => recordedTriangles.find((t) => t.id === selectedId1) ?? recordedTriangles[0] ?? null,
    [recordedTriangles, selectedId1]
  );

  const tri2 = useMemo(() => {
    if (recordedTriangles.length < 2) return null;
    const picked = recordedTriangles.find((t) => t.id === selectedId2);
    if (picked && picked.id !== tri1?.id) return picked;
    return recordedTriangles.find((t) => t.id !== tri1?.id) ?? null;
  }, [recordedTriangles, selectedId2, tri1]);

  const comparison = useMemo(() => {
    if (!tri1 || !tri2) return null;
    return compareTriangles(tri1, tri2);
  }, [tri1, tri2]);

  // Reset dilation when switching triangles, and reset match pose when list is cleared
  useEffect(() => {
    setDilateProgress(0);
    if (!tri1 || !tri2) {
      setMatchProgress(0);
    }
  }, [tri1?.id, tri2?.id]);

  // Clean up any running animation on unmount
  useEffect(() => {
    return () => {
      if (animRef.current !== null) cancelAnimationFrame(animRef.current);
    };
  }, []);

  const animateValue = (
    from: number,
    to: number,
    durationMs: number,
    setter: (v: number) => void,
    onDone?: () => void
  ) => {
    if (animRef.current !== null) cancelAnimationFrame(animRef.current);
    const startTime = performance.now();
    const step = (now: number) => {
      const elapsed = now - startTime;
      const frac = Math.min(1, elapsed / durationMs);
      const val = from + (to - from) * frac;
      setter(val);
      if (frac < 1) {
        animRef.current = requestAnimationFrame(step);
      } else {
        animRef.current = null;
        onDone?.();
      }
    };
    animRef.current = requestAnimationFrame(step);
  };

  const handleToggleMatch = () => {
    if (matchProgress >= 0.95) {
      setDilateProgress(0);
      animateValue(matchProgress, 0, 550, setMatchProgress);
    } else {
      animateValue(matchProgress, 1, 680, setMatchProgress);
    }
  };

  const handleToggleDilate = () => {
    if (dilateProgress >= 0.95) {
      animateValue(dilateProgress, 0, 500, setDilateProgress);
    } else if (matchProgress < 0.95) {
      // Match first, then smoothly dilate
      animateValue(matchProgress, 1, 520, setMatchProgress, () => {
        animateValue(0, 1, 620, setDilateProgress);
      });
    } else {
      animateValue(dilateProgress, 1, 620, setDilateProgress);
    }
  };

  const handleSwapTriangles = () => {
    if (!tri1 || !tri2) return;
    onSelectId1(tri2.id);
    onSelectId2(tri1.id);
    setDilateProgress(0);
  };

  const stageGeom = useMemo(() => {
    if (!tri1 || !tri2 || !comparison) return null;
    return computeMatchStageGeometry(
      tri1,
      tri2,
      comparison,
      anchorIdx,
      matchProgress,
      dilateProgress,
      STAGE_W,
      STAGE_H
    );
  }, [tri1, tri2, comparison, anchorIdx, matchProgress, dilateProgress]);

  // Empty or <2 triangles state
  if (!tri1 || !tri2 || !comparison || !stageGeom) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-lg p-6 sm:p-8 space-y-6">
          <div className="space-y-2 max-w-xl">
            <p className="text-xs font-medium text-sky-700">
              MPM2D · Similarity, Congruence &amp; Scale Factor Lab
            </p>
            <h2 className="text-xl font-bold text-slate-900">
              Record Two Triangles to Match &amp; Compare
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Construct triangles with the compass, protractor, and metric ruler, then click{' '}
              <strong className="text-slate-900">Record Triangle</strong>. Once you have at least
              two recorded triangles, you can slide, rotate, flip, and scale them right on top of
              each other to verify whether they are{' '}
              <strong className="text-slate-900">Congruent (k = 1)</strong>,{' '}
              <strong className="text-slate-900">Similar (scale factor k)</strong>, or{' '}
              <strong className="text-slate-900">Not Similar</strong>.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
              <div className="text-xs font-mono font-semibold text-sky-700">Step 1</div>
              <div className="text-sm font-semibold text-slate-900">Draw Triangle 1</div>
              <p className="text-xs text-slate-600">
                Use the compass, protractor, and segment tool on any canvas view to close a triangle.
              </p>
            </div>
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
              <div className="text-xs font-mono font-semibold text-sky-700">Step 2</div>
              <div className="text-sm font-semibold text-slate-900">Record &amp; Draw Next</div>
              <p className="text-xs text-slate-600">
                Click <strong>Record Triangle</strong>, clear or draw beside it, then record your second triangle.
              </p>
            </div>
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
              <div className="text-xs font-mono font-semibold text-sky-700">Step 3</div>
              <div className="text-sm font-semibold text-slate-900">Match &amp; Scale</div>
              <p className="text-xs text-slate-600">
                Align corresponding corners and dilate by the scale factor <MathText math="k" /> to inspect similarity or congruence.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onGoToFreeCanvas(false)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors"
            >
              <Compass className="w-4 h-4" />
              <span>
                {recordedTriangles.length === 1
                  ? 'Draw Second Triangle on Canvas'
                  : 'Go to Free Canvas to Draw'}
              </span>
            </button>

            {unrecordedCanvasTriangles.length > 0 && (
              <button
                type="button"
                onClick={onRecordCanvasTriangles}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-lg transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>
                  Record {unrecordedCanvasTriangles.length} Triangle
                  {unrecordedCanvasTriangles.length > 1 ? 's' : ''} Currently on Canvas
                </span>
              </button>
            )}
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Or try a classroom demo pair immediately
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onLoadDemoPair(createDemoPair('similar'))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-sky-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-md transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Similar Pair (k = 1.5)</span>
              </button>
              <button
                type="button"
                onClick={() => onLoadDemoPair(createDemoPair('congruent'))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md transition-colors"
              >
                <FlipHorizontal2 className="w-3.5 h-3.5" />
                <span>Congruent Flipped Pair (k = 1)</span>
              </button>
              <button
                type="button"
                onClick={() => onLoadDemoPair(createDemoPair('not_similar'))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-md transition-colors"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Not Similar Pair</span>
              </button>
            </div>
          </div>
        </section>

        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Recorded Triangles</h3>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {recordedTriangles.length} / 2 needed
            </span>
          </div>

          {recordedTriangles.length === 0 ? (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600 leading-relaxed">
              No triangles recorded yet. Construct a closed triangle on the drafting sheet and click{' '}
              <strong>Record Triangle</strong> to save it here.
            </div>
          ) : (
            <div className="space-y-2.5">
              {recordedTriangles.map((rec) => (
                <div
                  key={rec.id}
                  className="p-3 bg-sky-50/60 border border-sky-200 rounded-lg space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900">
                      {rec.name}{' '}
                      <span className="text-slate-500 font-normal">
                        (<MathText math={`\\triangle ${rec.vertexLabels.join('')}`} />)
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteRecorded(rec.id)}
                      title="Remove recorded triangle"
                      className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-700">
                    Sides: {rec.sides[2].toFixed(1)}, {rec.sides[0].toFixed(1)},{' '}
                    {rec.sides[1].toFixed(1)} cm
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-600">
                    Angles: {rec.angles[0].toFixed(1)}°, {rec.angles[1].toFixed(1)}°,{' '}
                    {rec.angles[2].toFixed(1)}°
                  </div>
                </div>
              ))}
              <p className="text-xs text-slate-600">
                Record one more triangle to unlock side-by-side matching and scale factor testing.
              </p>
            </div>
          )}
        </aside>
      </div>
    );
  }

  const isCongruent = comparison.status === 'congruent';
  const isSimilar = comparison.status === 'similar';
  const showDilateOverlay = dilateProgress > 0.01 && Math.abs(comparison.scaleFactor - 1) > 0.025;

  // Grid lines scaled dynamically to stageGeom.pxPerCm (1 cm major grid)
  const gridStepPx = Math.max(20, stageGeom.pxPerCm);
  const gridEls: React.ReactNode[] = [];
  for (let x = gridStepPx; x < STAGE_W; x += gridStepPx) {
    gridEls.push(
      <line key={`cgx-${x.toFixed(1)}`} x1={x} y1={0} x2={x} y2={STAGE_H} stroke="#f1f5f9" strokeWidth={1} />
    );
  }
  for (let y = gridStepPx; y < STAGE_H; y += gridStepPx) {
    gridEls.push(
      <line key={`cgy-${y.toFixed(1)}`} x1={0} y1={y} x2={STAGE_W} y2={y} stroke="#f1f5f9" strokeWidth={1} />
    );
  }

  // Helper to compute label positions slightly outside each triangle's centroid
  const centroidOf = (pts: [Point2D, Point2D, Point2D]): Point2D => ({
    x: (pts[0].x + pts[1].x + pts[2].x) / 3,
    y: (pts[0].y + pts[1].y + pts[2].y) / 3,
  });

  const c1Px = centroidOf(stageGeom.t1PointsPx);
  const c2Px = centroidOf(stageGeom.t2MappedPointsPx);

  const offsetOutward = (pt: Point2D, centroid: Point2D, distPx: number): Point2D => {
    const dx = pt.x - centroid.x;
    const dy = pt.y - centroid.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    return { x: pt.x + (dx / len) * distPx, y: pt.y + (dy / len) * distPx };
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left / Dominant Zone (8 cols): Interactive Triangle Matcher Stage */}
      <section className="lg:col-span-8 space-y-3">
        {/* Pair Selector Bar */}
        <div className="bg-white border border-slate-200 rounded-lg px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-600 shrink-0" />
              <span>Original:</span>
              <select
                aria-label="Select Triangle 1 (Original)"
                value={tri1.id}
                onChange={(e) => {
                  const next1 = e.target.value;
                  if (next1 === tri2.id) {
                    onSelectId2(tri1.id);
                  }
                  onSelectId1(next1);
                }}
                className="text-xs font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-md px-2 py-1 focus:outline-2 focus:outline-sky-600"
              >
                {recordedTriangles.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} (△{t.vertexLabels.join('')})
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={handleSwapTriangles}
              title="Swap Triangle 1 and Triangle 2 to inspect reciprocal scale factor 1/k"
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
            </button>

            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
              <span className="w-2.5 h-2.5 rounded-full bg-violet-600 shrink-0" />
              <span>Compare to:</span>
              <select
                aria-label="Select Triangle 2 (Compared)"
                value={tri2.id}
                onChange={(e) => {
                  const next2 = e.target.value;
                  if (next2 === tri1.id) {
                    onSelectId1(tri2.id);
                  }
                  onSelectId2(next2);
                }}
                className="text-xs font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-md px-2 py-1 focus:outline-2 focus:outline-violet-600"
              >
                {recordedTriangles.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} (△{t.vertexLabels.join('')})
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowLabels((v) => !v)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors ${
                showLabels
                  ? 'bg-slate-100 text-slate-900 border-slate-300'
                  : 'bg-white text-slate-500 border-slate-200'
              }`}
            >
              Labels
            </button>
            <button
              type="button"
              onClick={() => onGoToFreeCanvas(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-sky-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-md transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Draw Another</span>
            </button>
          </div>
        </div>

        {/* Interactive SVG Matching Stage */}
        <div className="relative bg-white border border-slate-200 rounded-lg overflow-hidden select-none">
          <svg viewBox={`0 0 ${STAGE_W} ${STAGE_H}`} className="block w-full h-auto">
            <rect x={0} y={0} width={STAGE_W} height={STAGE_H} fill="#ffffff" />
            <g className="pointer-events-none">{gridEls}</g>

            {/* Stage Mode Pill inside top-left */}
            <g transform="translate(16, 16)" className="pointer-events-none">
              <rect
                x={0}
                y={0}
                width={matchProgress >= 0.98 ? 225 : matchProgress <= 0.02 ? 170 : 190}
                height={24}
                rx={6}
                fill="rgba(248, 250, 252, 0.94)"
                stroke="#e2e8f0"
                strokeWidth={1}
              />
              <text
                x={10}
                y={15.5}
                fontSize="11"
                fontFamily="IBM Plex Mono, monospace"
                fontWeight="600"
                fill="#334155"
              >
                {matchProgress >= 0.98
                  ? `Matched at ∠${tri1.vertexLabels[anchorIdx]} ↔ ∠${stageGeom.t2MappedLabels[anchorIdx]}`
                  : matchProgress <= 0.02
                    ? 'Side-by-Side View'
                    : `Aligning… ${Math.round(matchProgress * 100)}%`}
              </text>
            </g>

            {/* 1.0 cm Dynamic Scale Bar in bottom-left */}
            <g transform={`translate(18, ${STAGE_H - 26})`} className="pointer-events-none">
              <line x1={0} y1={8} x2={stageGeom.pxPerCm} y2={8} stroke="#64748b" strokeWidth={1.5} />
              <line x1={0} y1={4} x2={0} y2={12} stroke="#64748b" strokeWidth={1.5} />
              <line
                x1={stageGeom.pxPerCm}
                y1={4}
                x2={stageGeom.pxPerCm}
                y2={12}
                stroke="#64748b"
                strokeWidth={1.5}
              />
              <text
                x={stageGeom.pxPerCm + 8}
                y={12}
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
                fill="#64748b"
              >
                1.0 cm (same scale for both triangles)
              </text>
            </g>

            {/* Dilation Rays from Anchor Vertex when scaling Triangle 1 */}
            {showDilateOverlay && (
              <g className="pointer-events-none">
                {[0, 1, 2].map((m) => {
                  if (m === anchorIdx) return null;
                  const from = stageGeom.anchorPx;
                  const pOrig = stageGeom.t1PointsPx[m];
                  const pDil = stageGeom.t1DilatedPointsPx[m];
                  const farPt =
                    Math.hypot(pDil.x - from.x, pDil.y - from.y) >=
                    Math.hypot(pOrig.x - from.x, pOrig.y - from.y)
                      ? pDil
                      : pOrig;
                  return (
                    <line
                      key={`dil-ray-${m}`}
                      x1={from.x}
                      y1={from.y}
                      x2={farPt.x}
                      y2={farPt.y}
                      stroke="#059669"
                      strokeWidth={1.4}
                      strokeDasharray="5 4"
                      opacity={0.75}
                    />
                  );
                })}
              </g>
            )}

            {/* Triangle 2 (Violet) */}
            <g>
              <polygon
                points={polygonPointsStr(stageGeom.t2MappedPointsPx)}
                fill="rgba(124, 58, 237, 0.10)"
                stroke="#7c3aed"
                strokeWidth={2.6}
                strokeLinejoin="round"
              />
              {/* Angle arcs for Triangle 2 */}
              {[0, 1, 2].map((m) => {
                const v = stageGeom.t2MappedPointsPx[m];
                const a = stageGeom.t2MappedPointsPx[(m + 1) % 3];
                const b = stageGeom.t2MappedPointsPx[(m + 2) % 3];
                return (
                  <path
                    key={`t2-arc-${m}`}
                    d={drawAngleArcPath(v, a, b, 24)}
                    fill="none"
                    stroke={CORNER_COLORS[m]}
                    strokeWidth={1.8}
                    opacity={0.85}
                  />
                );
              })}
            </g>

            {/* Triangle 1 (Sky Blue) */}
            <g>
              <polygon
                points={polygonPointsStr(stageGeom.t1PointsPx)}
                fill="rgba(2, 132, 199, 0.11)"
                stroke="#0284c7"
                strokeWidth={2.6}
                strokeLinejoin="round"
              />
              {/* Angle arcs for Triangle 1 */}
              {[0, 1, 2].map((m) => {
                const v = stageGeom.t1PointsPx[m];
                const a = stageGeom.t1PointsPx[(m + 1) % 3];
                const b = stageGeom.t1PointsPx[(m + 2) % 3];
                return (
                  <path
                    key={`t1-arc-${m}`}
                    d={drawAngleArcPath(v, a, b, 18)}
                    fill="none"
                    stroke={CORNER_COLORS[m]}
                    strokeWidth={2}
                  />
                );
              })}
            </g>

            {/* Dilated Triangle 1 Preview (Emerald dashed) */}
            {showDilateOverlay && (
              <g className="pointer-events-none">
                <polygon
                  points={polygonPointsStr(stageGeom.t1DilatedPointsPx)}
                  fill="rgba(5, 150, 105, 0.10)"
                  stroke="#059669"
                  strokeWidth={2.6}
                  strokeDasharray="7 5"
                  strokeLinejoin="round"
                />
                {stageGeom.t1DilatedPointsPx.map((pt, m) => (
                  <circle
                    key={`dil-v-${m}`}
                    cx={pt.x}
                    cy={pt.y}
                    r={4.2}
                    fill="#059669"
                    stroke="#ffffff"
                    strokeWidth={1.6}
                  />
                ))}
              </g>
            )}

            {/* Color-coded corresponding vertex dots & labels */}
            {[0, 1, 2].map((m) => {
              const p1 = stageGeom.t1PointsPx[m];
              const p2 = stageGeom.t2MappedPointsPx[m];
              const l1Pos = offsetOutward(p1, c1Px, 19);
              const l2Pos = offsetOutward(p2, c2Px, 24);
              const overlapped = Math.hypot(p1.x - p2.x, p1.y - p2.y) < 16;

              return (
                <g key={`verts-${m}`} className="pointer-events-none">
                  <circle
                    cx={p2.x}
                    cy={p2.y}
                    r={6.2}
                    fill={CORNER_COLORS[m]}
                    stroke="#ffffff"
                    strokeWidth={2}
                  />
                  <circle
                    cx={p1.x}
                    cy={p1.y}
                    r={5.2}
                    fill={CORNER_COLORS[m]}
                    stroke="#ffffff"
                    strokeWidth={2}
                  />

                  {showLabels && (
                    <>
                      {overlapped ? (
                        <text
                          x={l1Pos.x}
                          y={l1Pos.y + 4}
                          textAnchor="middle"
                          fontSize="12"
                          fontFamily="Plus Jakarta Sans, sans-serif"
                          fontWeight="700"
                          fill="#0f172a"
                          stroke="#ffffff"
                          strokeWidth={3.5}
                          paintOrder="stroke"
                        >
                          {tri1.vertexLabels[m]} = {stageGeom.t2MappedLabels[m]}
                        </text>
                      ) : (
                        <>
                          <text
                            x={l1Pos.x}
                            y={l1Pos.y + 4}
                            textAnchor="middle"
                            fontSize="12"
                            fontFamily="Plus Jakarta Sans, sans-serif"
                            fontWeight="700"
                            fill="#0369a1"
                            stroke="#ffffff"
                            strokeWidth={3.5}
                            paintOrder="stroke"
                          >
                            {tri1.vertexLabels[m]}
                          </text>
                          <text
                            x={l2Pos.x}
                            y={l2Pos.y + 4}
                            textAnchor="middle"
                            fontSize="12"
                            fontFamily="Plus Jakarta Sans, sans-serif"
                            fontWeight="700"
                            fill="#6d28d9"
                            stroke="#ffffff"
                            strokeWidth={3.5}
                            paintOrder="stroke"
                          >
                            {stageGeom.t2MappedLabels[m]}
                          </text>
                        </>
                      )}
                    </>
                  )}
                </g>
              );
            })}

            {/* Side-Length Measurement Badges */}
            {showLabels &&
              comparison.sidePairs.map((sp, idx) => {
                const [u, v] = sp.endpoints1;
                const opp = 3 - u - v;

                const edgeLabelPos = (
                  pts: [Point2D, Point2D, Point2D],
                  outwardDist: number,
                  alongT = 0.5
                ): Point2D => {
                  const a = pts[u];
                  const b = pts[v];
                  const c = pts[opp];
                  const mx = a.x + (b.x - a.x) * alongT;
                  const my = a.y + (b.y - a.y) * alongT;
                  const dx = b.x - a.x;
                  const dy = b.y - a.y;
                  const len = Math.max(1, Math.hypot(dx, dy));
                  let nx = -dy / len;
                  let ny = dx / len;
                  // Ensure normal points away from the opposite vertex
                  if ((c.x - mx) * nx + (c.y - my) * ny > 0) {
                    nx = -nx;
                    ny = -ny;
                  }
                  return { x: mx + nx * outwardDist, y: my + ny * outwardDist };
                };

                const isMatchedNow = matchProgress > 0.65;
                // When matched, shift T2's edge badge slightly away from midpoint (0.62) so it never sits directly on T1's vertex when k = 2
                const t2Along =
                  isMatchedNow && (u === anchorIdx || v === anchorIdx)
                    ? u === anchorIdx
                      ? 0.66
                      : 0.34
                    : 0.5;
                const p1Label = edgeLabelPos(stageGeom.t1PointsPx, isMatchedNow ? 18 : 16, 0.5);
                const p2Label = edgeLabelPos(stageGeom.t2MappedPointsPx, isMatchedNow ? 26 : 18, t2Along);
                const tooClose = Math.hypot(p1Label.x - p2Label.x, p1Label.y - p2Label.y) < 34;

                return (
                  <g key={`side-lbl-${idx}`} className="pointer-events-none">
                    {/* Triangle 1 side length */}
                    <g transform={`translate(${p1Label.x}, ${p1Label.y})`}>
                      <rect
                        x={-23}
                        y={-8.5}
                        width={46}
                        height={17}
                        rx={3.5}
                        fill="rgba(240, 249, 255, 0.94)"
                        stroke="#bae6fd"
                        strokeWidth={1}
                      />
                      <text
                        x={0}
                        y={3.5}
                        textAnchor="middle"
                        fontSize="10"
                        fontFamily="IBM Plex Mono, monospace"
                        fontWeight="600"
                        fill="#0369a1"
                      >
                        {sp.length1.toFixed(1)}
                      </text>
                    </g>

                    {/* Triangle 2 side length (offset further if overlapping with T1 label) */}
                    <g
                      transform={`translate(${p2Label.x}, ${
                        tooClose ? p2Label.y + 19 : p2Label.y
                      })`}
                    >
                      <rect
                        x={-23}
                        y={-8.5}
                        width={46}
                        height={17}
                        rx={3.5}
                        fill="rgba(245, 243, 255, 0.94)"
                        stroke="#ddd6fe"
                        strokeWidth={1}
                      />
                      <text
                        x={0}
                        y={3.5}
                        textAnchor="middle"
                        fontSize="10"
                        fontFamily="IBM Plex Mono, monospace"
                        fontWeight="600"
                        fill="#6d28d9"
                      >
                        {sp.length2.toFixed(1)}
                      </text>
                    </g>
                  </g>
                );
              })}

            {/* Active Scale Badge in top-right when dilating */}
            {showDilateOverlay && (
              <g transform={`translate(${STAGE_W - 196}, 16)`} className="pointer-events-none">
                <rect
                  x={0}
                  y={0}
                  width={180}
                  height={24}
                  rx={6}
                  fill="rgba(236, 253, 245, 0.96)"
                  stroke="#6ee7b7"
                  strokeWidth={1.2}
                />
                <text
                  x={90}
                  y={15.5}
                  textAnchor="middle"
                  fontSize="11"
                  fontFamily="IBM Plex Mono, monospace"
                  fontWeight="600"
                  fill="#047857"
                >
                  Scaled △1: {stageGeom.activeScale.toFixed(2)}×
                </text>
              </g>
            )}
          </svg>
        </div>

        {/* Interactive Matching & Scale Factor Control Strip */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3.5">
          {/* Row 1: Match Together / Separate Slider */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-1 min-w-[230px]">
              <span className="text-xs font-semibold text-slate-900 whitespace-nowrap w-28">
                Match Triangles
              </span>
              <input
                type="range"
                aria-label="Slide to match Triangle 2 onto Triangle 1"
                min={0}
                max={1}
                step={0.01}
                value={matchProgress}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setMatchProgress(val);
                  if (val < 0.95) setDilateProgress(0);
                }}
                className="flex-1 max-w-xs draft-slider"
              />
              <span className="text-xs font-mono tabular-nums font-semibold text-sky-800 w-14 text-right">
                {Math.round(matchProgress * 100)}%
              </span>
            </div>

            <button
              type="button"
              onClick={handleToggleMatch}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-md transition-colors whitespace-nowrap"
            >
              {matchProgress >= 0.95 ? (
                <>
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Separate</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>Match Together</span>
                </>
              )}
            </button>
          </div>

          {/* Row 2: Scale Factor Dilation Control */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
            {Math.abs(comparison.scaleFactor - 1) <= 0.025 ? (
              <div className="flex items-center justify-between w-full text-xs">
                <span className="font-semibold text-slate-900">Scale Factor Test</span>
                <span className="font-mono font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md">
                  k = {comparison.scaleFactor.toFixed(2)} · Already 1:1 (No scaling needed)
                </span>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-3 flex-1 min-w-[230px]">
                  <span className="text-xs font-semibold text-slate-900 whitespace-nowrap w-28">
                    Dilate △1 by k
                  </span>
                  <input
                    type="range"
                    aria-label="Dilate Triangle 1 by scale factor k"
                    min={0}
                    max={1}
                    step={0.01}
                    value={dilateProgress}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      if (val > 0 && matchProgress < 1) {
                        setMatchProgress(1);
                      }
                      setDilateProgress(val);
                    }}
                    className="flex-1 max-w-xs draft-slider"
                  />
                  <span className="text-xs font-mono tabular-nums font-semibold text-emerald-700 w-14 text-right">
                    {stageGeom.activeScale.toFixed(2)}×
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleToggleDilate}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    dilateProgress >= 0.95
                      ? 'text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200'
                      : 'text-white bg-emerald-700 hover:bg-emerald-800'
                  }`}
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>
                    {dilateProgress >= 0.95
                      ? 'Reset Scale (1×)'
                      : `Scale by k = ${comparison.scaleFactor.toFixed(2)}`}
                  </span>
                </button>
              </>
            )}
          </div>

          {/* Row 3: Choose Anchor Corner to Verify Each Angle */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
            <span className="text-xs text-slate-600">
              Snap together at corner (verify every angle):
            </span>
            <div className="flex items-center gap-1.5">
              {([0, 1, 2] as const).map((idx) => {
                const vp = comparison.vertexPairs[idx];
                const active = anchorIdx === idx;
                return (
                  <button
                    key={`anchor-${idx}`}
                    type="button"
                    onClick={() => {
                      setAnchorIdx(idx);
                      if (matchProgress < 0.95) {
                        animateValue(matchProgress, 1, 520, setMatchProgress);
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono font-semibold rounded-md border transition-colors ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: CORNER_COLORS[idx] }}
                    />
                    <span>
                      ∠{vp.label1} ↔ ∠{vp.label2}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 pt-1">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-sky-600 inline-block" />
              {tri1.name} (Original)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-violet-600 inline-block" />
              {tri2.name} (Compared)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 border-t-2 border-dashed border-emerald-600 inline-block" />
              Scaled {tri1.name} (×k)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="text-slate-400">·</span>
              Matching corner dot colors show corresponding vertices
            </span>
          </div>
        </div>
      </section>

      {/* Right Zone (4 cols): Similarity/Congruence Proof & Recorded Bank */}
      <aside className="lg:col-span-4 space-y-4">
        {/* 1. Verdict Card */}
        <div
          className={`p-5 rounded-lg border space-y-3 ${
            isCongruent
              ? 'bg-emerald-50/75 border-emerald-200'
              : isSimilar
                ? 'bg-sky-50/75 border-sky-200'
                : 'bg-amber-50/75 border-amber-200'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {isCongruent || isSimilar ? (
              <CheckCircle2
                className={`w-5 h-5 shrink-0 mt-0.5 ${
                  isCongruent ? 'text-emerald-700' : 'text-sky-700'
                }`}
              />
            ) : (
              <XCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            )}
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                {comparison.criterionLabel}
              </div>
              <h2
                className={`text-base font-bold mt-0.5 ${
                  isCongruent
                    ? 'text-emerald-950'
                    : isSimilar
                      ? 'text-sky-950'
                      : 'text-amber-950'
                }`}
              >
                {comparison.headline}
              </h2>
            </div>
          </div>

          <div className="bg-white/90 border border-slate-200/80 rounded-md px-3 py-2 text-center text-base text-slate-900">
            <MathText math={comparison.statementLatex} />
          </div>

          <p className="text-xs text-slate-700 leading-relaxed">{comparison.explanation}</p>

          <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-medium">
            <span className="px-2 py-0.5 rounded bg-white/80 border border-slate-200 text-slate-700">
              {comparison.requiresReflection
                ? 'Orientation: Mirror flip (reflection) + rotation'
                : 'Orientation: Direct match (rotation + slide)'}
            </span>
          </div>
        </div>

        {/* 2. Scale Factor & Corresponding Side Ratios */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">
              Scale Factor &amp; Side Ratios
            </h3>
            <span className="text-xs font-mono font-semibold text-sky-800 tabular-nums">
              k ≈ {comparison.scaleFactor.toFixed(2)}
              {comparison.niceFraction ? ` (${comparison.niceFraction})` : ''}
            </span>
          </div>

          <div className="space-y-1.5">
            {comparison.sidePairs.map((sp) => (
              <div
                key={`${sp.sideLabel1}-${sp.sideLabel2}`}
                className="flex items-center justify-between gap-2 text-xs px-2.5 py-1.5 rounded bg-slate-50 border border-slate-100"
              >
                <span className="font-mono font-semibold text-slate-800">
                  <span className="text-violet-700">{sp.sideLabel2}</span> /{' '}
                  <span className="text-sky-700">{sp.sideLabel1}</span>
                </span>
                <span className="font-mono tabular-nums text-slate-600">
                  {sp.length2.toFixed(1)} / {sp.length1.toFixed(1)} ={' '}
                  <strong className="text-slate-900">{sp.ratio.toFixed(2)}</strong>
                </span>
                <span
                  className={`font-semibold ${
                    (isCongruent ? sp.congruentMatches : sp.ratioMatches)
                      ? 'text-emerald-700'
                      : 'text-amber-700'
                  }`}
                >
                  {(isCongruent ? sp.congruentMatches : sp.ratioMatches) ? '✓' : '✕'}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-2 text-[11px] font-mono tabular-nums">
            <div className="p-2 rounded bg-slate-50 border border-slate-100">
              <div className="text-slate-500">Perimeter ratio</div>
              <div className="font-semibold text-slate-900 mt-0.5">
                {comparison.perimeterRatio.toFixed(2)} (k ≈ {comparison.scaleFactor.toFixed(2)})
              </div>
            </div>
            <div className="p-2 rounded bg-slate-50 border border-slate-100">
              <div className="text-slate-500">Area ratio</div>
              <div className="font-semibold text-slate-900 mt-0.5">
                {comparison.areaRatio.toFixed(2)} (k² ≈{' '}
                {(comparison.scaleFactor * comparison.scaleFactor).toFixed(2)})
              </div>
            </div>
          </div>
        </div>

        {/* 3. Corresponding Angles */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-2.5">
          <div className="flex items-baseline justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Corresponding Angles</h3>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              max Δ = {comparison.maxAngleDiff.toFixed(1)}°
            </span>
          </div>

          <div className="space-y-1.5">
            {comparison.vertexPairs.map((vp, idx) => (
              <div
                key={`ang-pair-${idx}`}
                className="flex items-center justify-between gap-2 text-xs px-2.5 py-1.5 rounded bg-slate-50 border border-slate-100"
              >
                <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-slate-800">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: CORNER_COLORS[idx] }}
                  />
                  <span className="text-sky-700">∠{vp.label1}</span> ↔{' '}
                  <span className="text-violet-700">∠{vp.label2}</span>
                </span>
                <span className="font-mono tabular-nums text-slate-700">
                  {vp.angle1.toFixed(1)}° vs {vp.angle2.toFixed(1)}°
                </span>
                <span
                  className={`font-semibold ${
                    vp.angleMatches ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {vp.angleMatches ? '✓' : '✕'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 4. Recorded Triangles Bank */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Recorded Triangles ({recordedTriangles.length})
            </h3>
            <button
              type="button"
              onClick={onClearAllRecorded}
              className="text-xs font-medium text-slate-500 hover:text-rose-700 transition-colors"
            >
              Clear All
            </button>
          </div>

          <div className="space-y-2 max-h-60 overflow-y-auto pr-0.5">
            {recordedTriangles.map((rec) => {
              const isFirst = rec.id === tri1.id;
              const isSecond = rec.id === tri2.id;
              return (
                <div
                  key={rec.id}
                  className={`p-2.5 rounded-lg border text-xs space-y-1.5 ${
                    isFirst
                      ? 'bg-sky-50/60 border-sky-300'
                      : isSecond
                        ? 'bg-violet-50/60 border-violet-300'
                        : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    {editingId === rec.id ? (
                      <form
                        className="flex items-center gap-1 flex-1"
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (editingName.trim()) onRenameRecorded(rec.id, editingName.trim());
                          setEditingId(null);
                        }}
                      >
                        <input
                          type="text"
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          onBlur={() => {
                            if (editingName.trim()) onRenameRecorded(rec.id, editingName.trim());
                            setEditingId(null);
                          }}
                          autoFocus
                          className="w-full px-1.5 py-0.5 text-xs bg-white border border-sky-400 rounded"
                        />
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(rec.id);
                          setEditingName(rec.name);
                        }}
                        title="Click to rename"
                        className="font-semibold text-slate-900 hover:text-sky-700 text-left truncate"
                      >
                        {rec.name}{' '}
                        <span className="font-normal text-slate-500">
                          (△{rec.vertexLabels.join('')})
                        </span>
                      </button>
                    )}

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (rec.id === tri2.id) onSelectId2(tri1.id);
                          onSelectId1(rec.id);
                        }}
                        className={`px-1.5 py-0.5 text-[10px] font-semibold rounded border ${
                          isFirst
                            ? 'bg-sky-700 text-white border-sky-700'
                            : 'bg-white text-slate-600 border-slate-200 hover:border-sky-300'
                        }`}
                      >
                        △1
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (rec.id === tri1.id) onSelectId1(tri2.id);
                          onSelectId2(rec.id);
                        }}
                        className={`px-1.5 py-0.5 text-[10px] font-semibold rounded border ${
                          isSecond
                            ? 'bg-violet-700 text-white border-violet-700'
                            : 'bg-white text-slate-600 border-slate-200 hover:border-violet-300'
                        }`}
                      >
                        △2
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRecorded(rec.id)}
                        title="Delete triangle"
                        className="p-0.5 text-slate-400 hover:text-rose-600 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="font-mono tabular-nums text-[11px] text-slate-600">
                    {rec.sides[2].toFixed(1)}, {rec.sides[0].toFixed(1)},{' '}
                    {rec.sides[1].toFixed(1)} cm · {rec.sideClass}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </aside>
    </div>
  );
};
