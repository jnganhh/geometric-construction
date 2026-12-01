import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookmarkCheck,
  BookmarkPlus,
  Circle,
  CircleDot,
  Compass,
  Eraser,
  Grid,
  Minus,
  MousePointer2,
  MoveUpRight,
  Redo2,
  RotateCcw,
  Ruler,
  SlidersHorizontal,
  Trash2,
  Undo2,
} from 'lucide-react';
import {
  CanvasSnapshot,
  CompassState,
  DetectedTriangle,
  DraftArc,
  DraftPoint,
  Point2D,
  ProtractorState,
  RecordedTriangle,
  RulerState,
  ToolMode,
  TriangleConstraint,
  WorkspaceView,
} from './types/geometry';
import {
  analyzeConstraint,
  computeGhostTrianglePoints,
  degToRad,
  detectTriangles,
  dist,
  normalizeAngle,
  radToDeg,
  verifyConstruction,
} from './utils/geometryMath';
import {
  createRecordedTriangle,
  isTriangleAlreadyRecorded,
} from './utils/triangleCompare';
import { MPM2D_CHALLENGES } from './data/challenges';
import { DraftingCanvas } from './components/DraftingCanvas';
import { ConstraintPanel } from './components/ConstraintPanel';
import { LatexExportModal } from './components/LatexExportModal';
import { TriangleCompareWorkspace } from './components/TriangleCompareWorkspace';

const RECORDED_STORAGE_KEY = 'mpm2d-drafting-recorded-triangles-v1';

function loadSavedRecordedTriangles(): RecordedTriangle[] {
  try {
    const raw = window.localStorage.getItem(RECORDED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) =>
        item &&
        typeof item.id === 'string' &&
        Array.isArray(item.vertices) &&
        item.vertices.length === 3 &&
        Array.isArray(item.sides) &&
        Array.isArray(item.angles)
    );
  } catch {
    return [];
  }
}

const EMPTY_SNAPSHOT: CanvasSnapshot = {
  points: [],
  segments: [],
  rays: [],
  arcs: [],
  angleMarks: [],
};

const INITIAL_COMPASS: CompassState = {
  visible: true,
  center: { x: 6.0, y: 9.5 },
  radius: 5.0,
  angle: -Math.PI / 3,
};

const INITIAL_PROTRACTOR: ProtractorState = {
  visible: false,
  center: { x: 10.0, y: 9.5 },
  rotation: 0,
  sightAngleDeg: 50,
};

const INITIAL_RULER: RulerState = {
  visible: true,
  origin: { x: 6.0, y: 9.5 },
  rotation: 0,
  lengthCm: 12,
};

const VERTEX_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function nextPointLabel(existing: DraftPoint[]): string {
  const used = new Set(existing.map((p) => p.label));
  for (const ch of VERTEX_LETTERS) {
    if (!used.has(ch)) return ch;
  }
  return `P${existing.length + 1}`;
}

export default function App() {
  const [view, setView] = useState<WorkspaceView>('guided');
  const [activeTaskIndex, setActiveTaskIndex] = useState(0);
  const [completedTaskIds, setCompletedTaskIds] = useState<Set<string>>(() => new Set());
  const [impossibleDeclared, setImpossibleDeclared] = useState(false);

  const [customConstraint, setCustomConstraint] = useState<TriangleConstraint>({
    type: 'SSS',
    sideAB: 8.0,
    sideAC: 6.0,
    sideBC: 7.0,
    angleA: 50,
    angleB: 60,
  });

  // Undo / Redo canvas state history
  const [history, setHistory] = useState<CanvasSnapshot[]>([EMPTY_SNAPSHOT]);
  const [historyIdx, setHistoryIdx] = useState(0);
  const snapshot = history[historyIdx];

  // Active tool & display toggles
  const [tool, setTool] = useState<ToolMode>('select');
  const [snapGrid, setSnapGrid] = useState(true);
  const [showMeasurements, setShowMeasurements] = useState(true);
  const [showGhost, setShowGhost] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);

  // Recorded triangles for similarity / congruence matching
  const [recordedTriangles, setRecordedTriangles] = useState<RecordedTriangle[]>(() =>
    loadSavedRecordedTriangles()
  );
  const [selectedCompareId1, setSelectedCompareId1] = useState<string | null>(null);
  const [selectedCompareId2, setSelectedCompareId2] = useState<string | null>(null);
  const [lastRecordedNotice, setLastRecordedNotice] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(RECORDED_STORAGE_KEY, JSON.stringify(recordedTriangles));
    } catch {
      // ignore quota / privacy-mode errors
    }
  }, [recordedTriangles]);

  // Virtual instrument states & z-order (last item renders on top)
  const [compass, setCompass] = useState<CompassState>(INITIAL_COMPASS);
  const [protractor, setProtractor] = useState<ProtractorState>(INITIAL_PROTRACTOR);
  const [ruler, setRuler] = useState<RulerState>(INITIAL_RULER);
  const [instrumentOrder, setInstrumentOrder] = useState<Array<'ruler' | 'protractor' | 'compass'>>([
    'ruler',
    'protractor',
    'compass',
  ]);

  const bringInstrumentToFront = (inst: 'ruler' | 'protractor' | 'compass') => {
    setInstrumentOrder((prev) =>
      prev[prev.length - 1] === inst ? prev : [...prev.filter((i) => i !== inst), inst]
    );
  };

  const activeTask = MPM2D_CHALLENGES[activeTaskIndex];
  const activeConstraint = view === 'custom' ? customConstraint : activeTask.constraint;

  const feasibility = useMemo(() => analyzeConstraint(activeConstraint), [activeConstraint]);
  const detectedTriangles = useMemo(() => detectTriangles(snapshot), [snapshot]);

  const unrecordedCanvasTriangles = useMemo(
    () => detectedTriangles.filter((tri) => !isTriangleAlreadyRecorded(tri, recordedTriangles)),
    [detectedTriangles, recordedTriangles]
  );

  const verification = useMemo(
    () => verifyConstruction(snapshot, activeConstraint, feasibility, impossibleDeclared),
    [snapshot, activeConstraint, feasibility, impossibleDeclared]
  );

  const ghostTriangles = useMemo(
    () => computeGhostTrianglePoints(activeConstraint, feasibility),
    [activeConstraint, feasibility]
  );

  // Record task completion when verified in Guided mode
  useEffect(() => {
    if (
      view === 'guided' &&
      (verification.status === 'passed' || verification.status === 'impossible_confirmed')
    ) {
      setCompletedTaskIds((prev) => {
        if (prev.has(activeTask.id)) return prev;
        const next = new Set(prev);
        next.add(activeTask.id);
        return next;
      });
    }
  }, [view, verification.status, activeTask.id]);

  // Keyboard shortcuts (Undo/Redo + Tools)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          setHistoryIdx((idx) => Math.min(history.length - 1, idx + 1));
        } else {
          setHistoryIdx((idx) => Math.max(0, idx - 1));
        }
        return;
      }
      const k = e.key.toLowerCase();
      if (k === 'v') setTool('select');
      else if (k === 'p') setTool('point');
      else if (k === 's') setTool('segment');
      else if (k === 'r') setTool('ray');
      else if (k === 'e') setTool('eraser');
      else if (k === 'g') setSnapGrid((s) => !s);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [history.length]);

  const commitSnapshot = (updater: (prev: CanvasSnapshot) => CanvasSnapshot) => {
    const next = updater(snapshot);
    const trimmed = history.slice(0, historyIdx + 1);
    setHistory([...trimmed, next]);
    setHistoryIdx(trimmed.length);
  };

  const handleUndo = () => setHistoryIdx((i) => Math.max(0, i - 1));
  const handleRedo = () => setHistoryIdx((i) => Math.min(history.length - 1, i + 1));

  const handleClearCanvas = () => {
    setHistory([EMPTY_SNAPSHOT]);
    setHistoryIdx(0);
    setImpossibleDeclared(false);
  };

  const handleSelectTask = (index: number) => {
    setActiveTaskIndex(index);
    setHistory([EMPTY_SNAPSHOT]);
    setHistoryIdx(0);
    setImpossibleDeclared(false);
    setShowGhost(false);

    // Pre-configure sensible starting instruments for the task's constraint type
    const task = MPM2D_CHALLENGES[index];
    const startX = Math.max(3.0, Math.round(((20 - task.constraint.sideAB) / 2) * 2) / 2);
    const baseY = 9.5;
    setRuler({ visible: true, origin: { x: startX, y: baseY }, rotation: 0, lengthCm: 12 });
    setCompass({
      visible: task.constraint.type !== 'ASA',
      center: { x: startX, y: baseY },
      radius: task.constraint.sideAC ?? task.constraint.sideBC ?? 5.0,
      angle: -Math.PI / 3,
    });
    setProtractor({
      visible: task.constraint.type !== 'SSS',
      center: { x: startX, y: baseY },
      rotation: 0,
      sightAngleDeg: task.constraint.angleA ?? 50,
    });
    setTool('select');
  };

  const ensurePoint = (
    points: DraftPoint[],
    pt: Point2D,
    existingId?: string
  ): { points: DraftPoint[]; point: DraftPoint } => {
    if (existingId) {
      const found = points.find((p) => p.id === existingId);
      if (found) return { points, point: found };
    }
    const nearby = points.find((p) => dist(p, pt) < 0.16);
    if (nearby) return { points, point: nearby };

    const created: DraftPoint = {
      id: `pt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      x: pt.x,
      y: pt.y,
      label: nextPointLabel(points),
    };
    return { points: [...points, created], point: created };
  };

  const handlePlacePoint = (pt: Point2D): DraftPoint => {
    let createdPoint: DraftPoint | null = null;
    commitSnapshot((prev) => {
      const res = ensurePoint(prev.points, pt);
      createdPoint = res.point;
      return { ...prev, points: res.points };
    });
    return createdPoint!;
  };

  const handleAddSegment = (
    p1: Point2D,
    p2: Point2D,
    p1Id?: string,
    p2Id?: string
  ) => {
    commitSnapshot((prev) => {
      const r1 = ensurePoint(prev.points, p1, p1Id);
      const r2 = ensurePoint(r1.points, p2, p2Id);
      if (r1.point.id === r2.point.id) return prev;
      const alreadyExists = prev.segments.some(
        (s) =>
          (s.p1Id === r1.point.id && s.p2Id === r2.point.id) ||
          (s.p1Id === r2.point.id && s.p2Id === r1.point.id)
      );
      if (alreadyExists) return { ...prev, points: r2.points };
      return {
        ...prev,
        points: r2.points,
        segments: [
          ...prev.segments,
          {
            id: `seg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            p1Id: r1.point.id,
            p2Id: r2.point.id,
          },
        ],
      };
    });
  };

  const handleAddRay = (origin: Point2D, angleRad: number, originId?: string) => {
    commitSnapshot((prev) => {
      const r = ensurePoint(prev.points, origin, originId);
      return {
        ...prev,
        points: r.points,
        rays: [
          ...prev.rays,
          {
            id: `ray-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            originId: r.point.id,
            angleRad,
            lengthCm: 14,
          },
        ],
      };
    });
  };

  const handleAddArc = (arc: Omit<DraftArc, 'id'>) => {
    commitSnapshot((prev) => ({
      ...prev,
      arcs: [
        ...prev.arcs,
        {
          ...arc,
          id: `arc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        },
      ],
    }));
  };

  // Sweep a clean 130° arc centered around the current compass angle (accessible one-click arc draw!)
  const handleQuickSweepCompassArc = () => {
    const halfSpan = degToRad(65);
    handleAddArc({
      center: { ...compass.center },
      radius: compass.radius,
      startAngle: normalizeAngle(compass.angle - halfSpan),
      endAngle: normalizeAngle(compass.angle + halfSpan),
      sweepCcw: false,
      isFullCircle: false,
    });
  };

  // Draw a complete circle at the current compass centre & radius
  const handleQuickSweepFullCircle = () => {
    handleAddArc({
      center: { ...compass.center },
      radius: compass.radius,
      startAngle: 0,
      endAngle: Math.PI * 2,
      sweepCcw: false,
      isFullCircle: true,
    });
  };

  // Record a constructed triangle so it can be matched & compared for similarity / congruence
  const handleRecordTriangle = (tri: DetectedTriangle) => {
    setRecordedTriangles((prev) => {
      const nextNum = prev.length + 1;
      const rec = createRecordedTriangle(tri, nextNum);
      const updated = [...prev, rec];
      if (updated.length === 1) {
        setSelectedCompareId1(rec.id);
      } else {
        setSelectedCompareId1(updated[updated.length - 2].id);
        setSelectedCompareId2(rec.id);
      }
      setLastRecordedNotice(
        `Recorded ${rec.name} (△${rec.vertexLabels.join('')}).`
      );
      return updated;
    });
  };

  const handleRecordCanvasTriangles = () => {
    const toAdd = unrecordedCanvasTriangles.length > 0 ? unrecordedCanvasTriangles : detectedTriangles;
    if (toAdd.length === 0) return;
    setRecordedTriangles((prev) => {
      let count = prev.length;
      const added = toAdd.map((tri) => {
        count += 1;
        return createRecordedTriangle(tri, count);
      });
      const updated = [...prev, ...added];
      if (updated.length >= 2) {
        setSelectedCompareId1(updated[updated.length - 2].id);
        setSelectedCompareId2(updated[updated.length - 1].id);
      } else if (updated.length === 1) {
        setSelectedCompareId1(updated[0].id);
      }
      setLastRecordedNotice(
        `Recorded ${added.length} triangle${added.length > 1 ? 's' : ''} from the canvas.`
      );
      return updated;
    });
  };

  const handleDeleteRecorded = (id: string) => {
    setRecordedTriangles((prev) => {
      const next = prev.filter((t) => t.id !== id);
      if (selectedCompareId1 === id) setSelectedCompareId1(next[0]?.id ?? null);
      if (selectedCompareId2 === id) setSelectedCompareId2(next[1]?.id ?? null);
      return next;
    });
  };

  const handleClearAllRecorded = () => {
    setRecordedTriangles([]);
    setSelectedCompareId1(null);
    setSelectedCompareId2(null);
    setLastRecordedNotice(null);
  };

  const handleRenameRecorded = (id: string, name: string) => {
    setRecordedTriangles((prev) => prev.map((t) => (t.id === id ? { ...t, name } : t)));
  };

  const handleLoadDemoPair = (pair: [RecordedTriangle, RecordedTriangle]) => {
    setRecordedTriangles((prev) => [...prev, pair[0], pair[1]]);
    setSelectedCompareId1(pair[0].id);
    setSelectedCompareId2(pair[1].id);
  };

  const handleGoToFreeCanvas = (clearFirst = false) => {
    if (clearFirst) {
      handleClearCanvas();
    }
    setLastRecordedNotice(null);
    setView('free');
  };

  // Cast a construction ray from the protractor centre along its active sight arm angle
  const handleCastProtractorRay = () => {
    const worldAngle = protractor.rotation - degToRad(protractor.sightAngleDeg);
    handleAddRay(protractor.center, worldAngle);
  };

  // Place starter base segment AB matching current constraint's AB length
  const handleQuickPlaceBase = () => {
    const len = activeConstraint.sideAB;
    const startX = Math.max(2.5, Math.round(((20 - len) / 2) * 2) / 2);
    const baseY = 9.5;
    const pA: Point2D = { x: startX, y: baseY };
    const pB: Point2D = { x: startX + len, y: baseY };
    handleAddSegment(pA, pB);
    setRuler((r) => ({ ...r, origin: pA, rotation: 0 }));
    setCompass((c) => ({ ...c, center: pA }));
    setProtractor((p) => ({ ...p, center: pA, rotation: 0 }));
  };

  // Snap instrument centre to an existing vertex A, B, C...
  const handleSnapInstrumentToPoint = (instrument: 'compass' | 'protractor' | 'ruler', pt: DraftPoint) => {
    if (instrument === 'compass') {
      setCompass((c) => ({ ...c, visible: true, center: { x: pt.x, y: pt.y } }));
    } else if (instrument === 'protractor') {
      setProtractor((p) => ({ ...p, visible: true, center: { x: pt.x, y: pt.y } }));
    } else {
      setRuler((r) => ({ ...r, visible: true, origin: { x: pt.x, y: pt.y } }));
    }
    setTool('select');
  };

  const handleEraseElement = (kind: 'point' | 'segment' | 'ray' | 'arc', id: string) => {
    commitSnapshot((prev) => {
      if (kind === 'arc') {
        return { ...prev, arcs: prev.arcs.filter((a) => a.id !== id) };
      }
      if (kind === 'ray') {
        return { ...prev, rays: prev.rays.filter((r) => r.id !== id) };
      }
      if (kind === 'segment') {
        return { ...prev, segments: prev.segments.filter((s) => s.id !== id) };
      }
      // Removing a point also removes connected segments & rays
      return {
        ...prev,
        points: prev.points.filter((p) => p.id !== id),
        segments: prev.segments.filter((s) => s.p1Id !== id && s.p2Id !== id),
        rays: prev.rays.filter((r) => r.originId !== id),
      };
    });
  };

  const handleFocusInstrumentHint = (
    hint: 'ruler' | 'compass' | 'protractor' | 'segment' | 'point'
  ) => {
    if (hint === 'ruler') {
      setRuler((r) => ({ ...r, visible: true }));
      setTool('segment');
    } else if (hint === 'compass') {
      setCompass((c) => ({ ...c, visible: true }));
      setProtractor((p) => ({ ...p, visible: false }));
      setTool('select');
    } else if (hint === 'protractor') {
      setProtractor((p) => ({ ...p, visible: true }));
      setCompass((c) => ({ ...c, visible: false }));
      setTool('select');
    } else if (hint === 'segment') {
      setTool('segment');
    } else {
      setTool('point');
    }
  };

  const toolItems: Array<{ id: ToolMode; label: string; shortcut: string; icon: React.ReactNode }> = [
    { id: 'select', label: 'Instruments', shortcut: 'V', icon: <MousePointer2 className="w-4 h-4" /> },
    { id: 'segment', label: 'Segment', shortcut: 'S', icon: <Minus className="w-4 h-4 -rotate-45" /> },
    { id: 'ray', label: 'Ray', shortcut: 'R', icon: <MoveUpRight className="w-4 h-4" /> },
    { id: 'point', label: 'Point', shortcut: 'P', icon: <CircleDot className="w-4 h-4" /> },
    { id: 'eraser', label: 'Erase', shortcut: 'E', icon: <Eraser className="w-4 h-4" /> },
  ];

  const navItems: Array<{ id: WorkspaceView; label: string; badge?: number }> = [
    { id: 'guided', label: 'Guided Tasks' },
    { id: 'custom', label: 'Custom Constraints' },
    { id: 'free', label: 'Free Canvas' },
    {
      id: 'compare',
      label: 'Compare & Match',
      badge: recordedTriangles.length > 0 ? recordedTriangles.length : undefined,
    },
    { id: 'reference', label: 'Reference' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-6 h-15 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element brand wordmark */}
          <button
            type="button"
            onClick={() => setView('guided')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-700 rounded"
          >
            MPM2D Drafting Studio
          </button>

          {/* Zone 2: Clean single-line text navigation links */}
          <nav
            aria-label="Workspace navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {navItems.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`inline-flex items-center gap-1.5 py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'text-slate-900 border-sky-700'
                      : 'text-slate-600 border-transparent hover:text-slate-900 hover:border-slate-300'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span
                      className={`px-1.5 py-0.2 text-[11px] font-mono font-semibold rounded-full ${
                        item.badge >= 2
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-sky-100 text-sky-800'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setExportModalOpen(true)}
              className="px-4 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Export LaTeX
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Strip */}
      <div className="md:hidden bg-white border-b border-slate-200 px-4 py-2 flex items-center gap-4 overflow-x-auto">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setView(item.id)}
            className={`inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap shrink-0 pb-0.5 border-b-2 ${
              view === item.id
                ? 'text-slate-900 border-sky-700'
                : 'text-slate-600 border-transparent'
            }`}
          >
            <span>{item.label}</span>
            {item.badge !== undefined && (
              <span className="px-1.5 text-[10px] font-mono font-semibold rounded-full bg-sky-100 text-sky-800">
                {item.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Main Two-Zone Educational Sandbox Layout */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5">
        {view === 'compare' ? (
          <TriangleCompareWorkspace
            recordedTriangles={recordedTriangles}
            selectedId1={selectedCompareId1}
            selectedId2={selectedCompareId2}
            onSelectId1={setSelectedCompareId1}
            onSelectId2={setSelectedCompareId2}
            onDeleteRecorded={handleDeleteRecorded}
            onClearAllRecorded={handleClearAllRecorded}
            onRenameRecorded={handleRenameRecorded}
            onLoadDemoPair={handleLoadDemoPair}
            onGoToFreeCanvas={handleGoToFreeCanvas}
            unrecordedCanvasTriangles={unrecordedCanvasTriangles}
            onRecordCanvasTriangles={handleRecordCanvasTriangles}
          />
        ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left / Dominant Zone (8 cols ~ 67%): Interactive Drafting Stage */}
          <section className="lg:col-span-8 space-y-3">
            {/* Workspace Drafting Toolbar */}
            <div className="bg-white border border-slate-200 rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2">
              {/* Drawing Tools Segmented Group */}
              <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
                {toolItems.map((item) => {
                  const active = tool === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTool(item.id)}
                      title={`${item.label} (${item.shortcut})`}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {item.icon}
                      <span className="hidden sm:inline">{item.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Virtual Instrument Toggles */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const nextVis = !compass.visible;
                    setCompass((c) => ({ ...c, visible: nextVis }));
                    if (nextVis) {
                      bringInstrumentToFront('compass');
                      setTool('select');
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                    compass.visible
                      ? 'bg-sky-50 text-sky-900 border-sky-300'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>Compass</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const nextVis = !protractor.visible;
                    setProtractor((p) => ({ ...p, visible: nextVis }));
                    if (nextVis) {
                      bringInstrumentToFront('protractor');
                      setTool('select');
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                    protractor.visible
                      ? 'bg-sky-50 text-sky-900 border-sky-300'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Protractor</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const nextVis = !ruler.visible;
                    setRuler((r) => ({ ...r, visible: nextVis }));
                    if (nextVis) {
                      bringInstrumentToFront('ruler');
                      setTool('select');
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                    ruler.visible
                      ? 'bg-sky-50 text-sky-900 border-sky-300'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Ruler className="w-3.5 h-3.5" />
                  <span>Ruler</span>
                </button>
              </div>

              {/* History & View Utility Controls */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setSnapGrid((s) => !s)}
                  aria-pressed={snapGrid}
                  title="Toggle 0.5 cm Snap to Grid (G) — turn off for freehand positioning"
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                    snapGrid
                      ? 'bg-sky-50 text-sky-900 border-sky-300'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <Grid className="w-3.5 h-3.5" />
                  <span>{snapGrid ? 'Snap: On' : 'Snap: Off'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowMeasurements((m) => !m)}
                  title="Toggle side length & angle labels"
                  className={`px-2 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                    showMeasurements
                      ? 'bg-slate-100 text-slate-900 border-slate-300'
                      : 'bg-white text-slate-500 border-slate-200 hover:text-slate-800'
                  }`}
                >
                  Labels
                </button>
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={historyIdx === 0}
                  title="Undo (Ctrl+Z)"
                  className="p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-35 rounded-md transition-colors"
                >
                  <Undo2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleRedo}
                  disabled={historyIdx >= history.length - 1}
                  title="Redo (Ctrl+Shift+Z)"
                  className="p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-35 rounded-md transition-colors"
                >
                  <Redo2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleClearCanvas}
                  title="Clear drafting canvas"
                  className="p-1.5 text-slate-700 hover:text-rose-700 hover:bg-rose-50 rounded-md transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Interactive SVG Drafting Sheet */}
            <DraftingCanvas
              snapshot={snapshot}
              tool={tool}
              snapGrid={snapGrid}
              showMeasurements={showMeasurements}
              showGhost={showGhost && view !== 'free'}
              ghostTriangles={ghostTriangles}
              detectedTriangles={detectedTriangles}
              verifiedTriangleId={
                verification.status === 'passed' ? verification.matchedTriangleId : undefined
              }
              compass={compass}
              protractor={protractor}
              ruler={ruler}
              onChangeCompass={setCompass}
              onChangeProtractor={setProtractor}
              onChangeRuler={setRuler}
              onPlacePoint={handlePlacePoint}
              onAddSegment={handleAddSegment}
              onAddRay={handleAddRay}
              onAddArc={handleAddArc}
              onCastProtractorRay={handleCastProtractorRay}
              onEraseElement={handleEraseElement}
              onSwitchToInstruments={() => setTool('select')}
              instrumentOrder={instrumentOrder}
              onActivateInstrument={bringInstrumentToFront}
            />

            {/* Record Triangle & Similarity Comparison Action Strip */}
            {(detectedTriangles.length > 0 || recordedTriangles.length > 0) && (
              <div className="bg-white border border-slate-200 rounded-lg px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  {detectedTriangles.length > 0 ? (
                    detectedTriangles.map((tri) => {
                      const [v0, v1, v2] = tri.vertices;
                      const saved = isTriangleAlreadyRecorded(tri, recordedTriangles);
                      return (
                        <button
                          key={`rec-bar-${tri.id}`}
                          type="button"
                          onClick={() => handleRecordTriangle(tri)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                            saved
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                              : 'bg-sky-700 text-white hover:bg-sky-800'
                          }`}
                        >
                          {saved ? (
                            <BookmarkCheck className="w-3.5 h-3.5" />
                          ) : (
                            <BookmarkPlus className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {saved
                              ? `Recorded △${v0.label}${v1.label}${v2.label} ✓`
                              : `Record △${v0.label}${v1.label}${v2.label}`}
                          </span>
                        </button>
                      );
                    })
                  ) : (
                    <span className="text-xs text-slate-600">
                      {lastRecordedNotice ??
                        `${recordedTriangles.length} triangle${recordedTriangles.length > 1 ? 's' : ''} recorded.`}{' '}
                      Draw another triangle to compare!
                    </span>
                  )}

                  {lastRecordedNotice && detectedTriangles.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        handleClearCanvas();
                        setLastRecordedNotice(null);
                      }}
                      className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
                    >
                      Clear &amp; Draw Next
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    {recordedTriangles.length} recorded
                  </span>
                  <button
                    type="button"
                    onClick={() => setView('compare')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      recordedTriangles.length >= 2
                        ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                  >
                    <span>
                      {recordedTriangles.length >= 2
                        ? 'Compare & Match Triangles'
                        : 'Compare Lab'}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Precision Instrument Controls Strip (for Chromebook trackpads, tablets, & exact keyboard/slider control) */}
            {(compass.visible || protractor.visible || ruler.visible) && (
              <div className="bg-white border border-slate-200 rounded-lg px-4 py-3 space-y-3">
                {compass.visible && (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-[230px] flex-1">
                      <span className="text-xs font-semibold text-slate-900 whitespace-nowrap w-24">
                        Compass Radius
                      </span>
                      <input
                        type="range"
                        aria-label="Compass radius in centimetres"
                        min={1}
                        max={12}
                        step={0.1}
                        value={compass.radius}
                        onChange={(e) =>
                          setCompass((c) => ({ ...c, radius: parseFloat(e.target.value) }))
                        }
                        className="flex-1 max-w-xs draft-slider"
                      />
                      <span className="text-xs font-mono tabular-nums font-semibold text-sky-800 w-16 text-right">
                        {compass.radius.toFixed(1)} cm
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {snapshot.points.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1 text-xs text-slate-500">
                          <span>Centre:</span>
                          {snapshot.points.slice(0, 8).map((pt) => (
                            <button
                              key={`c-snap-${pt.id}`}
                              type="button"
                              onClick={() => handleSnapInstrumentToPoint('compass', pt)}
                              className="px-2 py-1 text-xs font-mono font-semibold text-slate-700 hover:bg-slate-100 border border-slate-200 rounded transition-colors"
                            >
                              {pt.label}
                            </button>
                          ))}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={handleQuickSweepFullCircle}
                        title="Draw a full circle at the current compass centre and radius"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-sky-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-md transition-colors whitespace-nowrap"
                      >
                        <Circle className="w-3.5 h-3.5" />
                        <span>Full Circle</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleQuickSweepCompassArc}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-md transition-colors whitespace-nowrap"
                      >
                        Sweep Arc
                      </button>
                    </div>
                  </div>
                )}

                {protractor.visible && (
                  <div
                    className={`flex flex-wrap items-center justify-between gap-3 ${
                      compass.visible ? 'pt-2.5 border-t border-slate-100' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-[230px] flex-1">
                      <span className="text-xs font-semibold text-slate-900 whitespace-nowrap w-24">
                        Protractor Sight
                      </span>
                      <input
                        type="range"
                        aria-label="Protractor angle in degrees"
                        min={0}
                        max={180}
                        step={1}
                        value={protractor.sightAngleDeg}
                        onChange={(e) =>
                          setProtractor((p) => ({
                            ...p,
                            sightAngleDeg: parseInt(e.target.value, 10),
                          }))
                        }
                        className="flex-1 max-w-xs draft-slider"
                      />
                      <span className="text-xs font-mono tabular-nums font-semibold text-sky-800 w-24 text-right">
                        {protractor.sightAngleDeg}° / {180 - protractor.sightAngleDeg}°
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {snapshot.points.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1 text-xs text-slate-500">
                          <span>Vertex:</span>
                          {snapshot.points.slice(0, 8).map((pt) => (
                            <button
                              key={`p-snap-${pt.id}`}
                              type="button"
                              onClick={() => handleSnapInstrumentToPoint('protractor', pt)}
                              className="px-2 py-1 text-xs font-mono font-semibold text-slate-700 hover:bg-slate-100 border border-slate-200 rounded transition-colors"
                            >
                              {pt.label}
                            </button>
                          ))}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => setProtractor((p) => ({ ...p, rotation: 0 }))}
                        title="Level protractor baseline to 0°"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Level 0°</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleCastProtractorRay}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-md transition-colors whitespace-nowrap"
                      >
                        Cast {protractor.sightAngleDeg}° Ray
                      </button>
                    </div>
                  </div>
                )}

                {ruler.visible && (
                  <div
                    className={`flex flex-wrap items-center justify-between gap-3 ${
                      compass.visible || protractor.visible
                        ? 'pt-2.5 border-t border-slate-100'
                        : ''
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-semibold text-slate-900 whitespace-nowrap w-24">
                        Metric Ruler
                      </span>
                      <span className="text-xs font-mono tabular-nums text-slate-600">
                        Angle: {Math.round(radToDeg(-ruler.rotation))}° · Top edge snaps Segment tool in 0.1 cm increments
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {snapshot.points.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1 text-xs text-slate-500">
                          <span>0 cm at:</span>
                          {snapshot.points.slice(0, 8).map((pt) => (
                            <button
                              key={`r-snap-${pt.id}`}
                              type="button"
                              onClick={() => handleSnapInstrumentToPoint('ruler', pt)}
                              className="px-2 py-1 text-xs font-mono font-semibold text-slate-700 hover:bg-slate-100 border border-slate-200 rounded transition-colors"
                            >
                              {pt.label}
                            </button>
                          ))}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => setRuler((r) => ({ ...r, rotation: 0 }))}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Horizontal</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Concise Usage Tip Line */}
            <p className="text-xs text-slate-500 px-1">
              Tip: In <strong className="text-slate-700">Instruments</strong> mode, drag the compass needle pivot to any vertex, drag the grey double-arrow to adjust radius, or drag the blue pencil tip directly to sweep an arc. Close a triangle with <strong className="text-slate-700">Segment</strong>, then click <strong className="text-slate-700">Record</strong> to compare triangles for similarity or congruence!
            </p>
          </section>

          {/* Right Zone (4 cols ~ 33%): Control & Concept Deck */}
          <div className="lg:col-span-4">
            <ConstraintPanel
              view={view}
              activeTaskIndex={activeTaskIndex}
              onSelectTask={handleSelectTask}
              completedTaskIds={completedTaskIds}
              customConstraint={customConstraint}
              onChangeCustomConstraint={(next) => {
                setCustomConstraint(next);
                setImpossibleDeclared(false);
              }}
              feasibility={feasibility}
              verification={verification}
              detectedTriangles={detectedTriangles}
              recordedTriangles={recordedTriangles}
              onRecordTriangle={handleRecordTriangle}
              onDeleteRecorded={handleDeleteRecorded}
              onOpenCompare={() => setView('compare')}
              showGhost={showGhost}
              onToggleGhost={() => setShowGhost((g) => !g)}
              onConfirmImpossible={() => setImpossibleDeclared(true)}
              impossibleDeclared={impossibleDeclared}
              onQuickPlaceBase={handleQuickPlaceBase}
              onFocusInstrumentHint={handleFocusInstrumentHint}
            />
          </div>
        </div>
        )}
      </main>

      {/* Teacher LaTeX Export Modal */}
      <LatexExportModal
        open={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        activeTask={activeTask}
        customConstraint={customConstraint}
        isCustomView={view === 'custom'}
      />
    </div>
  );
}
