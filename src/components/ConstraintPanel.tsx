import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  EyeOff,
  Info,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  ChallengeTask,
  ConstraintType,
  DetectedTriangle,
  FeasibilityResult,
  RecordedTriangle,
  TriangleConstraint,
  VerificationResult,
  WorkspaceView,
} from '../types/geometry';
import { formatConstraintLatex, MPM2D_CHALLENGES } from '../data/challenges';
import { isTriangleAlreadyRecorded } from '../utils/triangleCompare';
import { MathText } from './MathText';

interface ConstraintPanelProps {
  view: WorkspaceView;
  activeTaskIndex: number;
  onSelectTask: (index: number) => void;
  completedTaskIds: Set<string>;
  customConstraint: TriangleConstraint;
  onChangeCustomConstraint: (next: TriangleConstraint) => void;
  feasibility: FeasibilityResult;
  verification: VerificationResult;
  detectedTriangles: DetectedTriangle[];
  recordedTriangles: RecordedTriangle[];
  onRecordTriangle: (tri: DetectedTriangle) => void;
  onDeleteRecorded: (id: string) => void;
  onOpenCompare: () => void;
  showGhost: boolean;
  onToggleGhost: () => void;
  onConfirmImpossible: () => void;
  impossibleDeclared: boolean;
  onQuickPlaceBase: () => void;
  onFocusInstrumentHint: (hint: 'ruler' | 'compass' | 'protractor' | 'segment' | 'point') => void;
}

export const ConstraintPanel: React.FC<ConstraintPanelProps> = ({
  view,
  activeTaskIndex,
  onSelectTask,
  completedTaskIds,
  customConstraint,
  onChangeCustomConstraint,
  feasibility,
  verification,
  detectedTriangles,
  recordedTriangles,
  onRecordTriangle,
  onDeleteRecorded,
  onOpenCompare,
  showGhost,
  onToggleGhost,
  onConfirmImpossible,
  impossibleDeclared,
  onQuickPlaceBase,
  onFocusInstrumentHint,
}) => {
  const activeTask: ChallengeTask = MPM2D_CHALLENGES[activeTaskIndex];

  if (view === 'reference') {
    return (
      <aside className="bg-white border border-slate-200 rounded-lg p-5 space-y-6">
        <div>
          <p className="text-xs text-slate-500">Ontario Grade 10 · MPM2D Reference</p>
          <h2 className="text-lg font-semibold text-slate-900 mt-1">
            Triangle Construction &amp; Constraint Theorems
          </h2>
        </div>

        <div className="space-y-4 divide-y divide-slate-100">
          <section className="pt-1 space-y-1.5">
            <h3 className="text-sm font-semibold text-slate-900">1. Triangle Inequality Theorem</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Three side lengths <MathText math="a, b, c" /> form a triangle if and only if the sum of any two sides is strictly greater than the third side:
            </p>
            <MathText math="a + b > c, \quad a + c > b, \quad b + c > a" block className="text-sm text-slate-900 py-1" />
            <p className="text-xs text-slate-500">
              Geometrically, the two compass arcs from endpoints A and B only intersect when their radii add to more than AB.
            </p>
          </section>

          <section className="pt-4 space-y-1.5">
            <h3 className="text-sm font-semibold text-slate-900">2. Unique Construction Criteria</h3>
            <ul className="text-sm text-slate-600 space-y-1.5">
              <li>
                <strong className="text-slate-900">SSS:</strong> Three valid side lengths determine one unique triangle (use ruler + two compass arcs).
              </li>
              <li>
                <strong className="text-slate-900">SAS:</strong> Two sides and the included angle determine one unique triangle (use protractor ray + compass arc).
              </li>
              <li>
                <strong className="text-slate-900">ASA:</strong> Two angles (<MathText math="\angle A + \angle B < 180^\circ" />) and the included side determine one unique triangle (intersect two protractor rays).
              </li>
            </ul>
          </section>

          <section className="pt-4 space-y-1.5">
            <h3 className="text-sm font-semibold text-slate-900">3. Ambiguous Case (SSA)</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Given <MathText math="AB" />, acute <MathText math="\angle A" />, and opposite side <MathText math="BC" />, compare <MathText math="BC" /> to the altitude <MathText math="h = AB \sin A" />:
            </p>
            <ul className="text-xs text-slate-600 space-y-1 pt-1 font-mono tabular-nums">
              <li>• BC &lt; h → 0 triangles (arc misses ray)</li>
              <li>• BC = h → 1 right triangle (arc tangent to ray)</li>
              <li>• h &lt; BC &lt; AB → 2 distinct triangles (arc crosses ray twice)</li>
              <li>• BC ≥ AB → 1 unique triangle</li>
            </ul>
          </section>

          <section className="pt-4 space-y-1.5">
            <h3 className="text-sm font-semibold text-slate-900">4. MPM2D Verification Laws</h3>
            <MathText
              math="c^2 = a^2 + b^2 - 2ab\cos C"
              block
              className="text-sm text-slate-900"
            />
            <MathText
              math="\frac{a}{\sin A} = \frac{b}{\sin B} = \frac{c}{\sin C}"
              block
              className="text-sm text-slate-900"
            />
          </section>

          <section className="pt-4 space-y-1.5">
            <h3 className="text-sm font-semibold text-slate-900">5. Similar &amp; Congruent Triangles</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Two triangles are <strong className="text-slate-900">similar</strong> (<MathText math="\triangle ABC \sim \triangle DEF" />) when corresponding angles are equal and corresponding sides share a constant scale factor <MathText math="k" />:
            </p>
            <MathText
              math="\frac{DE}{AB} = \frac{EF}{BC} = \frac{DF}{AC} = k"
              block
              className="text-sm text-slate-900 py-1"
            />
            <ul className="text-xs text-slate-600 space-y-1">
              <li>
                • <strong className="text-slate-800">Congruent (<MathText math="\cong" />):</strong> Special case of similarity with <MathText math="k = 1" /> (same shape and same size).
              </li>
              <li>
                • <strong className="text-slate-800">Similarity Criteria:</strong> AA~, SAS~, or SSS~.
              </li>
              <li>
                • <strong className="text-slate-800">Perimeter &amp; Area Scaling:</strong> Perimeter scales by <MathText math="k" />, while Area scales by <MathText math="k^2" />.
              </li>
            </ul>
          </section>
        </div>
      </aside>
    );
  }

  if (view === 'free') {
    return (
      <aside className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
        <div>
          <p className="text-xs text-slate-500">Open Exploration · Metric (SI)</p>
          <h2 className="text-lg font-semibold text-slate-900 mt-1">Free Drafting Canvas</h2>
          <p className="text-sm text-slate-600 mt-1 leading-relaxed">
            Construct triangles with the compass, protractor, and ruler. Record two or more triangles to match them and inspect similarity, congruence, and scale factor <MathText math="k" />.
          </p>
        </div>

        <div className="border-t border-slate-100 pt-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Detected Triangles</h3>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {detectedTriangles.length} found
            </span>
          </div>

          {detectedTriangles.length === 0 ? (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-600">
              No closed triangles yet. Draw three connected segments with the Segment tool to inspect side lengths, interior angles, and record the triangle for comparison.
            </div>
          ) : (
            <div className="space-y-3">
              {detectedTriangles.map((tri) => {
                const [v0, v1, v2] = tri.vertices;
                const alreadySaved = isTriangleAlreadyRecorded(tri, recordedTriangles);
                return (
                  <div
                    key={tri.id}
                    className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        <MathText math={`\\triangle ${v0.label}${v1.label}${v2.label}`} />
                      </span>
                      <span className="text-xs text-slate-500">
                        {tri.sideClass} · {tri.angleClass}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs font-mono tabular-nums text-slate-700">
                      <div>
                        {v0.label}{v1.label} = {tri.sides[2].toFixed(1)} cm
                      </div>
                      <div>
                        ∠{v0.label} = {tri.angles[0].toFixed(1)}°
                      </div>
                      <div>
                        {v1.label}{v2.label} = {tri.sides[0].toFixed(1)} cm
                      </div>
                      <div>
                        ∠{v1.label} = {tri.angles[1].toFixed(1)}°
                      </div>
                      <div>
                        {v0.label}{v2.label} = {tri.sides[1].toFixed(1)} cm
                      </div>
                      <div>
                        ∠{v2.label} = {tri.angles[2].toFixed(1)}°
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs font-mono tabular-nums text-slate-600">
                      <span>Perimeter: {tri.perimeter.toFixed(1)} cm</span>
                      <span>Area: {tri.area.toFixed(1)} cm²</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onRecordTriangle(tri)}
                      className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md transition-colors ${
                        alreadySaved
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                          : 'bg-sky-700 text-white hover:bg-sky-800'
                      }`}
                    >
                      {alreadySaved ? (
                        <>
                          <BookmarkCheck className="w-3.5 h-3.5" />
                          <span>Recorded ✓ (Save Another Copy)</span>
                        </>
                      ) : (
                        <>
                          <BookmarkPlus className="w-3.5 h-3.5" />
                          <span>
                            Record △{v0.label}{v1.label}{v2.label}
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Recorded Triangles Bank in Free Canvas */}
        <div className="border-t border-slate-100 pt-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Recorded Bank</h3>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {recordedTriangles.length} saved
            </span>
          </div>

          {recordedTriangles.length === 0 ? (
            <p className="text-xs text-slate-500 leading-relaxed">
              Recorded triangles appear here so you can clear the sheet, draw another triangle, and match them together.
            </p>
          ) : (
            <div className="space-y-2">
              {recordedTriangles.map((rec) => (
                <div
                  key={rec.id}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-md flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 truncate">
                      {rec.name}{' '}
                      <span className="font-normal text-slate-500">
                        (△{rec.vertexLabels.join('')})
                      </span>
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-slate-600">
                      {rec.sides[2].toFixed(1)}, {rec.sides[0].toFixed(1)},{' '}
                      {rec.sides[1].toFixed(1)} cm
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteRecorded(rec.id)}
                    title="Delete recorded triangle"
                    className="p-1 text-slate-400 hover:text-rose-600 rounded shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}

              <button
                type="button"
                onClick={onOpenCompare}
                className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors ${
                  recordedTriangles.length >= 2
                    ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <span>
                  {recordedTriangles.length >= 2
                    ? `Match & Compare (${recordedTriangles.length} Recorded)`
                    : 'Open Compare & Match Lab'}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </aside>
    );
  }

  // Shared Verification & Feasibility Section for Guided & Custom views
  const activeConstraint = view === 'guided' ? activeTask.constraint : customConstraint;

  const renderVerificationBlock = () => {
    const isPassed =
      verification.status === 'passed' || verification.status === 'impossible_confirmed';
    const isWarning = verification.status === 'needs_adjustment';

    return (
      <div
        className={`p-4 rounded-lg border space-y-3 ${
          isPassed
            ? 'bg-emerald-50/70 border-emerald-200'
            : isWarning
              ? 'bg-amber-50/70 border-amber-200'
              : 'bg-slate-50 border-slate-200'
        }`}
      >
        <div className="flex items-start gap-2.5">
          {isPassed ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          ) : isWarning ? (
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          ) : feasibility.status === 'impossible' ? (
            <Ban className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
          ) : (
            <Info className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
          )}
          <div className="min-w-0">
            <h3
              className={`text-sm font-semibold ${
                isPassed
                  ? 'text-emerald-900'
                  : isWarning
                    ? 'text-amber-900'
                    : 'text-slate-900'
              }`}
            >
              {verification.headline}
            </h3>
            <p className="text-xs text-slate-700 mt-1 leading-relaxed">
              {verification.feedback}
            </p>
          </div>
        </div>

        {verification.checks.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t border-slate-200/80">
            {verification.checks.map((ch) => (
              <div
                key={ch.label}
                className="flex items-center justify-between text-xs gap-2"
              >
                <span className="text-slate-700 flex items-center gap-1.5">
                  <span
                    className={`font-semibold ${
                      ch.passed ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {ch.passed ? '✓' : '✕'}
                  </span>
                  <MathText math={ch.mathLabel} />
                </span>
                <span className="font-mono tabular-nums text-slate-800">
                  {ch.measured}{' '}
                  <span className="text-slate-500">/ {ch.target}</span>
                </span>
              </div>
            ))}
          </div>
        )}

        {feasibility.status === 'impossible' && !impossibleDeclared && (
          <button
            type="button"
            onClick={onConfirmImpossible}
            className="w-full px-3 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors"
          >
            Confirm Triangle Is Impossible
          </button>
        )}

        {detectedTriangles.length > 0 && (() => {
          const targetTri =
            detectedTriangles.find((t) => t.id === verification.matchedTriangleId) ??
            detectedTriangles[0];
          const [v0, v1, v2] = targetTri.vertices;
          const alreadySaved = isTriangleAlreadyRecorded(targetTri, recordedTriangles);
          return (
            <div className="pt-2 border-t border-slate-200/80 flex items-center gap-2">
              <button
                type="button"
                onClick={() => onRecordTriangle(targetTri)}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  alreadySaved
                    ? 'bg-white text-emerald-800 border border-emerald-300 hover:bg-emerald-50'
                    : 'bg-sky-700 text-white hover:bg-sky-800'
                }`}
              >
                {alreadySaved ? (
                  <>
                    <BookmarkCheck className="w-3.5 h-3.5" />
                    <span>Recorded ✓</span>
                  </>
                ) : (
                  <>
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    <span>
                      Record △{v0.label}{v1.label}{v2.label}
                    </span>
                  </>
                )}
              </button>
              {recordedTriangles.length >= 2 && (
                <button
                  type="button"
                  onClick={onOpenCompare}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-900 bg-emerald-100 hover:bg-emerald-200 rounded-md transition-colors whitespace-nowrap"
                >
                  <span>Compare</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          );
        })()}
      </div>
    );
  };

  if (view === 'custom') {
    const modes: ConstraintType[] = ['SSS', 'SAS', 'ASA', 'SSA'];

    return (
      <aside className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
        <div>
          <p className="text-xs text-slate-500">Custom Side &amp; Angle Constraints</p>
          <h2 className="text-lg font-semibold text-slate-900 mt-1">Constraint Builder</h2>
        </div>

        {/* Mode Segmented Control */}
        <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg">
          {modes.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() =>
                onChangeCustomConstraint({
                  ...customConstraint,
                  type: m,
                })
              }
              className={`py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                customConstraint.type === m
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        {/* Sliders with Explicit Labels, Current Values, and Units */}
        <div className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="slider-ab" className="font-medium text-slate-700">
                Base side <MathText math="AB" />
              </label>
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                {customConstraint.sideAB.toFixed(1)} cm
              </span>
            </div>
            <input
              id="slider-ab"
              type="range"
              min={3}
              max={12}
              step={0.5}
              value={customConstraint.sideAB}
              onChange={(e) =>
                onChangeCustomConstraint({
                  ...customConstraint,
                  sideAB: parseFloat(e.target.value),
                })
              }
              className="w-full draft-slider"
            />
          </div>

          {(customConstraint.type === 'SSS' || customConstraint.type === 'SAS') && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="slider-ac" className="font-medium text-slate-700">
                  Side <MathText math="AC" />
                </label>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {(customConstraint.sideAC ?? 6.0).toFixed(1)} cm
                </span>
              </div>
              <input
                id="slider-ac"
                type="range"
                min={2}
                max={11}
                step={0.5}
                value={customConstraint.sideAC ?? 6.0}
                onChange={(e) =>
                  onChangeCustomConstraint({
                    ...customConstraint,
                    sideAC: parseFloat(e.target.value),
                  })
                }
                className="w-full draft-slider"
              />
            </div>
          )}

          {(customConstraint.type === 'SSS' || customConstraint.type === 'SSA') && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="slider-bc" className="font-medium text-slate-700">
                  Side <MathText math="BC" />
                </label>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {(customConstraint.sideBC ?? 6.0).toFixed(1)} cm
                </span>
              </div>
              <input
                id="slider-bc"
                type="range"
                min={2}
                max={11}
                step={0.5}
                value={customConstraint.sideBC ?? 6.0}
                onChange={(e) =>
                  onChangeCustomConstraint({
                    ...customConstraint,
                    sideBC: parseFloat(e.target.value),
                  })
                }
                className="w-full draft-slider"
              />
            </div>
          )}

          {(customConstraint.type === 'SAS' ||
            customConstraint.type === 'ASA' ||
            customConstraint.type === 'SSA') && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="slider-angA" className="font-medium text-slate-700">
                  Angle <MathText math="\angle A" />
                </label>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {Math.round(customConstraint.angleA ?? 50)}°
                </span>
              </div>
              <input
                id="slider-angA"
                type="range"
                min={15}
                max={145}
                step={5}
                value={customConstraint.angleA ?? 50}
                onChange={(e) =>
                  onChangeCustomConstraint({
                    ...customConstraint,
                    angleA: parseInt(e.target.value, 10),
                  })
                }
                className="w-full draft-slider"
              />
            </div>
          )}

          {customConstraint.type === 'ASA' && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="slider-angB" className="font-medium text-slate-700">
                  Angle <MathText math="\angle B" />
                </label>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {Math.round(customConstraint.angleB ?? 65)}°
                </span>
              </div>
              <input
                id="slider-angB"
                type="range"
                min={15}
                max={145}
                step={5}
                value={customConstraint.angleB ?? 65}
                onChange={(e) =>
                  onChangeCustomConstraint({
                    ...customConstraint,
                    angleB: parseInt(e.target.value, 10),
                  })
                }
                className="w-full draft-slider"
              />
            </div>
          )}
        </div>

        {/* Live Mathematical Feasibility Box */}
        <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-900">Feasibility Analysis</span>
            <span
              className={`font-semibold ${
                feasibility.status === 'impossible'
                  ? 'text-rose-700'
                  : feasibility.status === 'ambiguous'
                    ? 'text-amber-700'
                    : 'text-emerald-700'
              }`}
            >
              {feasibility.status === 'impossible'
                ? 'Impossible · 0 triangles'
                : feasibility.status === 'ambiguous'
                  ? 'Ambiguous · 2 triangles'
                  : 'Unique · 1 triangle'}
            </span>
          </div>
          <div className="text-xs text-slate-900 bg-white border border-slate-200 rounded px-2.5 py-1.5 overflow-x-auto">
            <MathText math={feasibility.mathExpression} />
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">{feasibility.reason}</p>
        </div>

        {/* Quick Setup Helpers */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onQuickPlaceBase}
            className="flex-1 px-3 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
          >
            Draw Base AB ({activeConstraint.sideAB.toFixed(1)} cm)
          </button>
          <button
            type="button"
            onClick={onToggleGhost}
            disabled={feasibility.status === 'impossible'}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 disabled:opacity-40 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
          >
            {showGhost ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{showGhost ? 'Hide Guide' : 'Show Guide'}</span>
          </button>
        </div>

        {renderVerificationBlock()}
      </aside>
    );
  }

  // Default: Guided Tasks View
  return (
    <aside className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
      {/* Task Navigation Header */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div className="text-xs text-slate-500">
          <span>{activeTask.code}</span>
          <span aria-hidden="true"> · </span>
          <span>
            {activeTaskIndex + 1} of {MPM2D_CHALLENGES.length}
          </span>
          {completedTaskIds.has(activeTask.id) && (
            <>
              <span aria-hidden="true"> · </span>
              <span className="text-emerald-700 font-medium">Completed</span>
            </>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous task"
            onClick={() =>
              onSelectTask((activeTaskIndex - 1 + MPM2D_CHALLENGES.length) % MPM2D_CHALLENGES.length)
            }
            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Next task"
            onClick={() => onSelectTask((activeTaskIndex + 1) % MPM2D_CHALLENGES.length)}
            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Compact Task Selector Strip */}
      <div className="grid grid-cols-7 gap-1">
        {MPM2D_CHALLENGES.map((task, idx) => {
          const isCurrent = idx === activeTaskIndex;
          const isDone = completedTaskIds.has(task.id);
          return (
            <button
              key={task.id}
              type="button"
              onClick={() => onSelectTask(idx)}
              title={task.title}
              className={`h-8 text-xs font-mono tabular-nums font-semibold rounded-md border transition-colors ${
                isCurrent
                  ? 'bg-sky-700 text-white border-sky-700'
                  : isDone
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>

      {/* Task Title & KaTeX Given Constraints */}
      <div className="space-y-2.5">
        <div>
          <p className="text-xs text-slate-500">{activeTask.curriculumNote}</p>
          <h2 className="text-lg font-semibold text-slate-900 mt-0.5 leading-snug">
            {activeTask.title}
          </h2>
          <p className="text-sm text-slate-600 mt-1 leading-relaxed">{activeTask.summary}</p>
        </div>

        <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
          <div className="text-xs font-medium text-slate-500 mb-1">
            Construct <MathText math="\triangle ABC" /> satisfying:
          </div>
          <div className="text-sm text-slate-900 overflow-x-auto">
            <MathText math={formatConstraintLatex(activeTask.constraint)} />
          </div>
        </div>
      </div>

      {/* Live Formative Verification Card */}
      {renderVerificationBlock()}

      {/* Quick Scaffolding Actions */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onQuickPlaceBase}
          className="flex-1 px-3 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
        >
          Start Base AB ({activeTask.constraint.sideAB.toFixed(1)} cm)
        </button>
        <button
          type="button"
          onClick={onToggleGhost}
          disabled={feasibility.status === 'impossible'}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 disabled:opacity-40 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
        >
          {showGhost ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          <span>{showGhost ? 'Hide Guide' : 'Show Guide'}</span>
        </button>
      </div>

      {/* Step-by-Step Construction Guide */}
      <div className="space-y-2.5 pt-2 border-t border-slate-100">
        <h3 className="text-sm font-semibold text-slate-900">Construction Steps</h3>
        <ol className="space-y-2">
          {activeTask.steps.map((step, idx) => (
            <li
              key={step.title}
              className="p-2.5 rounded-lg border border-slate-100 bg-slate-50/70 flex items-start justify-between gap-2.5"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900">
                  {idx + 1}. {step.title}
                </div>
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                  {step.instruction}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onFocusInstrumentHint(step.instrumentHint)}
                className="shrink-0 px-2 py-1 text-[11px] font-medium text-sky-700 hover:bg-sky-50 border border-sky-200 rounded transition-colors whitespace-nowrap"
              >
                Use tool
              </button>
            </li>
          ))}
        </ol>
      </div>

      {/* MPM2D Conceptual Reflection Prompt */}
      <div className="pt-3 border-t border-slate-100 space-y-1">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
          <Compass className="w-3.5 h-3.5 text-sky-700" />
          <span>MPM2D Reflection</span>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">{activeTask.reflectionPrompt}</p>
      </div>

      {/* Completed state next-task shortcut */}
      {(verification.status === 'passed' || verification.status === 'impossible_confirmed') &&
        activeTaskIndex < MPM2D_CHALLENGES.length - 1 && (
          <button
            type="button"
            onClick={() => onSelectTask(activeTaskIndex + 1)}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors"
          >
            <Sparkles className="w-4 h-4" />
            <span>Continue to Task {activeTaskIndex + 2}</span>
          </button>
        )}
    </aside>
  );
};
