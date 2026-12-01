import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CanvasSnapshot,
  CompassState,
  DetectedTriangle,
  DraftArc,
  DraftPoint,
  Point2D,
  ProtractorState,
  RulerState,
  SnapCandidate,
  ToolMode,
} from '../types/geometry';
import {
  arcToSvgPath,
  computeAllIntersections,
  degToRad,
  dist,
  normalizeAngle,
  PX_PER_CM,
  radToDeg,
  snapToRulerEdge,
  WORLD_HEIGHT_CM,
  WORLD_WIDTH_CM,
} from '../utils/geometryMath';
import { CompassInstrument } from './CompassInstrument';
import { ProtractorInstrument } from './ProtractorInstrument';
import { RulerInstrument } from './RulerInstrument';

interface DraftingCanvasProps {
  snapshot: CanvasSnapshot;
  tool: ToolMode;
  snapGrid: boolean;
  showMeasurements: boolean;
  showGhost: boolean;
  ghostTriangles: Array<[Point2D, Point2D, Point2D]>;
  detectedTriangles: DetectedTriangle[];
  verifiedTriangleId?: string;
  compass: CompassState;
  protractor: ProtractorState;
  ruler: RulerState;
  onChangeCompass: (next: CompassState) => void;
  onChangeProtractor: (next: ProtractorState) => void;
  onChangeRuler: (next: RulerState) => void;
  onPlacePoint: (pt: Point2D) => DraftPoint;
  onAddSegment: (p1: Point2D, p2: Point2D, p1Id?: string, p2Id?: string) => void;
  onAddRay: (origin: Point2D, angleRad: number, originId?: string) => void;
  onAddArc: (arc: Omit<DraftArc, 'id'>) => void;
  onCastProtractorRay: () => void;
  onEraseElement: (kind: 'point' | 'segment' | 'ray' | 'arc', id: string) => void;
  onSwitchToInstruments?: () => void;
  instrumentOrder?: Array<'ruler' | 'protractor' | 'compass'>;
  onActivateInstrument?: (inst: 'ruler' | 'protractor' | 'compass') => void;
}

type DragAction =
  | null
  | { kind: 'compass-pivot'; offsetX: number; offsetY: number }
  | { kind: 'compass-radius'; startRadius: number; startDist: number }
  | {
      kind: 'compass-sweep';
      startAngle: number;
      currentAngle: number;
      accumulatedDelta: number;
      lastAngle: number;
    }
  | { kind: 'protractor-move'; offsetX: number; offsetY: number }
  | { kind: 'protractor-rotate'; angleOffset: number }
  | { kind: 'protractor-sight' }
  | { kind: 'ruler-move'; offsetX: number; offsetY: number }
  | { kind: 'ruler-rotate'; angleOffset: number }
  | { kind: 'draw-segment'; startSnap: SnapCandidate; currentSnap: SnapCandidate; dragged: boolean }
  | { kind: 'draw-ray'; startSnap: SnapCandidate; currentPoint: Point2D; dragged: boolean };

export const DraftingCanvas: React.FC<DraftingCanvasProps> = ({
  snapshot,
  tool,
  snapGrid,
  showMeasurements,
  showGhost,
  ghostTriangles,
  detectedTriangles,
  verifiedTriangleId,
  compass,
  protractor,
  ruler,
  onChangeCompass,
  onChangeProtractor,
  onChangeRuler,
  onPlacePoint,
  onAddSegment,
  onAddRay,
  onAddArc,
  onCastProtractorRay,
  onEraseElement,
  onSwitchToInstruments,
  instrumentOrder = ['ruler', 'protractor', 'compass'],
  onActivateInstrument,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const [drag, setDrag] = useState<DragAction>(null);
  const [hoverSnap, setHoverSnap] = useState<SnapCandidate | null>(null);
  const [pendingStart, setPendingStart] = useState<SnapCandidate | null>(null);
  const [cursorWorld, setCursorWorld] = useState<Point2D | null>(null);

  const intersections = useMemo(() => computeAllIntersections(snapshot), [snapshot]);
  const pointMap = useMemo(() => new Map(snapshot.points.map((p) => [p.id, p])), [snapshot.points]);

  // Clear pending click-start when switching tools or clearing canvas
  useEffect(() => {
    setPendingStart(null);
  }, [tool, snapshot.points.length === 0]);

  const clampWorldPoint = (pt: Point2D, margin = 0.25): Point2D => ({
    x: Math.max(margin, Math.min(WORLD_WIDTH_CM - margin, pt.x)),
    y: Math.max(margin, Math.min(WORLD_HEIGHT_CM - margin, pt.y)),
  });

  // Convert client pointer coords to unclamped centimetres in the 20 x 13 cm world
  const getWorldPointUnclamped = (e: React.PointerEvent | PointerEvent): Point2D => {
    const svg = svgRef.current;
    if (!svg) return { x: 10, y: 6.5 };
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: 10, y: 6.5 };
    const local = pt.matrixTransform(ctm.inverse());
    return {
      x: local.x / PX_PER_CM,
      y: local.y / PX_PER_CM,
    };
  };

  const getWorldPoint = (e: React.PointerEvent | PointerEvent): Point2D =>
    clampWorldPoint(getWorldPointUnclamped(e), 0.2);

  // Magnetic snapping engine for drawing tools (Point, Segment, Ray)
  const resolveSnap = (raw: Point2D, allowRuler = true): SnapCandidate => {
    // 1. Existing vertices (highest priority)
    let bestPt: DraftPoint | null = null;
    let bestPtDist = 0.42;
    for (const p of snapshot.points) {
      const d = dist(raw, p);
      if (d < bestPtDist) {
        bestPtDist = d;
        bestPt = p;
      }
    }
    if (bestPt) {
      return {
        point: { x: bestPt.x, y: bestPt.y },
        kind: 'point',
        pointId: bestPt.id,
        label: bestPt.label,
      };
    }

    // 2. Exact arc/ray/segment intersections
    let bestInt: Point2D | null = null;
    let bestIntDist = 0.42;
    for (const inter of intersections) {
      const d = dist(raw, inter);
      if (d < bestIntDist) {
        bestIntDist = d;
        bestInt = inter;
      }
    }
    if (bestInt) {
      return {
        point: bestInt,
        kind: 'intersection',
        label: 'Intersection',
      };
    }

    // 3. Ruler drawing edge when ruler is visible
    if (allowRuler && ruler.visible) {
      const onRuler = snapToRulerEdge(raw, ruler.origin, ruler.rotation, ruler.lengthCm, 0.34);
      if (onRuler) {
        return { point: onRuler, kind: 'ruler', label: 'Ruler edge' };
      }
    }

    // 4. Metric grid (0.5 cm snap)
    if (snapGrid) {
      const gx = Math.round(raw.x * 2) / 2;
      const gy = Math.round(raw.y * 2) / 2;
      return { point: { x: gx, y: gy }, kind: 'grid' };
    }

    return { point: raw, kind: 'grid' };
  };

  // Smooth magnetic snapping for dragging virtual instruments:
  // moves continuously 1:1 with the pointer, and gently locks onto vertices, intersections, or close 0.5 cm grid lines.
  const resolveInstrumentSnap = (rawTarget: Point2D): SnapCandidate => {
    const clamped = clampWorldPoint(rawTarget, 0.35);

    // 1. Existing vertices
    let bestPt: DraftPoint | null = null;
    let bestPtDist = 0.36;
    for (const p of snapshot.points) {
      const d = dist(clamped, p);
      if (d < bestPtDist) {
        bestPtDist = d;
        bestPt = p;
      }
    }
    if (bestPt) {
      return {
        point: { x: bestPt.x, y: bestPt.y },
        kind: 'point',
        pointId: bestPt.id,
        label: bestPt.label,
      };
    }

    // 2. Exact arc/ray/segment intersections
    let bestInt: Point2D | null = null;
    let bestIntDist = 0.36;
    for (const inter of intersections) {
      const d = dist(clamped, inter);
      if (d < bestIntDist) {
        bestIntDist = d;
        bestInt = inter;
      }
    }
    if (bestInt) {
      return {
        point: bestInt,
        kind: 'intersection',
        label: 'Intersection',
      };
    }

    // 3. Snap cleanly to 0.5 cm grid intersections when Snap to Grid is enabled;
    // when Snap to Grid is OFF, glide smoothly with full continuous precision.
    if (snapGrid) {
      const gx = Math.round(clamped.x * 2) / 2;
      const gy = Math.round(clamped.y * 2) / 2;
      return { point: clampWorldPoint({ x: gx, y: gy }, 0.5), kind: 'grid' };
    }

    return { point: clamped, kind: 'grid' };
  };

  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    const raw = getWorldPoint(e);
    const snapped = resolveSnap(raw);

    if (tool === 'point') {
      onPlacePoint(snapped.point);
      setPendingStart(null);
      return;
    }

    if (tool === 'segment') {
      if (pendingStart) {
        if (dist(pendingStart.point, snapped.point) >= 0.15) {
          onAddSegment(pendingStart.point, snapped.point, pendingStart.pointId, snapped.pointId);
          setPendingStart(null);
        }
        return;
      }
      capturePointer(e);
      setDrag({
        kind: 'draw-segment',
        startSnap: snapped,
        currentSnap: snapped,
        dragged: false,
      });
      return;
    }

    if (tool === 'ray') {
      if (pendingStart) {
        if (dist(pendingStart.point, snapped.point) >= 0.2) {
          const ang = Math.atan2(
            snapped.point.y - pendingStart.point.y,
            snapped.point.x - pendingStart.point.x
          );
          onAddRay(pendingStart.point, ang, pendingStart.pointId);
          setPendingStart(null);
        }
        return;
      }
      capturePointer(e);
      setDrag({
        kind: 'draw-ray',
        startSnap: snapped,
        currentPoint: snapped.point,
        dragged: false,
      });
    }
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rawUnclamped = getWorldPointUnclamped(e);
    const raw = clampWorldPoint(rawUnclamped, 0.2);
    setCursorWorld(raw);

    // Safety guard: if mouse button was released outside window, cleanly end active drag
    if (drag && e.pointerType === 'mouse' && e.buttons === 0) {
      handleSvgPointerUp();
      return;
    }

    if (!drag) {
      if (tool === 'point' || tool === 'segment' || tool === 'ray') {
        setHoverSnap(resolveSnap(raw));
      } else {
        setHoverSnap(null);
      }
      return;
    }

    if (drag.kind === 'compass-pivot') {
      const target: Point2D = {
        x: rawUnclamped.x - drag.offsetX,
        y: rawUnclamped.y - drag.offsetY,
      };
      const snapped = resolveInstrumentSnap(target);
      onChangeCompass({ ...compass, center: snapped.point });
      setHoverSnap(snapped.kind === 'point' || snapped.kind === 'intersection' ? snapped : null);
      return;
    }

    if (drag.kind === 'compass-radius') {
      const curDist = dist(compass.center, rawUnclamped);
      const nextRadius = drag.startRadius + (curDist - drag.startDist);
      const clamped = Math.max(1.0, Math.min(12.0, Math.round(nextRadius * 10) / 10));
      onChangeCompass({ ...compass, radius: clamped });
      return;
    }

    if (drag.kind === 'compass-sweep') {
      const ang = Math.atan2(rawUnclamped.y - compass.center.y, rawUnclamped.x - compass.center.x);
      let delta = ang - drag.lastAngle;
      if (delta > Math.PI) delta -= 2 * Math.PI;
      if (delta < -Math.PI) delta += 2 * Math.PI;
      const nextAccum = drag.accumulatedDelta + delta;
      onChangeCompass({ ...compass, angle: ang });
      setDrag({
        ...drag,
        currentAngle: ang,
        accumulatedDelta: nextAccum,
        lastAngle: ang,
      });
      return;
    }

    if (drag.kind === 'protractor-move') {
      const target: Point2D = {
        x: rawUnclamped.x - drag.offsetX,
        y: rawUnclamped.y - drag.offsetY,
      };
      const snapped = resolveInstrumentSnap(target);
      onChangeProtractor({ ...protractor, center: snapped.point });
      setHoverSnap(snapped.kind === 'point' || snapped.kind === 'intersection' ? snapped : null);
      return;
    }

    if (drag.kind === 'protractor-rotate') {
      const rawAng = Math.atan2(
        rawUnclamped.y - protractor.center.y,
        rawUnclamped.x - protractor.center.x
      );
      let ang = rawAng - drag.angleOffset;
      if (snapGrid) {
        const deg = radToDeg(ang);
        const nearest5 = Math.round(deg / 5) * 5;
        if (Math.abs(deg - nearest5) < 1.8) {
          ang = degToRad(nearest5);
        }
      }
      onChangeProtractor({ ...protractor, rotation: ang });
      return;
    }

    if (drag.kind === 'protractor-sight') {
      const dx = rawUnclamped.x - protractor.center.x;
      const dy = rawUnclamped.y - protractor.center.y;
      const cos = Math.cos(-protractor.rotation);
      const sin = Math.sin(-protractor.rotation);
      const lx = dx * cos - dy * sin;
      const ly = dx * sin + dy * cos;
      let deg = radToDeg(Math.atan2(-ly, lx));
      if (deg < -90) deg = 180;
      else if (deg < 0) deg = 0;
      const clamped = Math.max(0, Math.min(180, Math.round(deg)));
      onChangeProtractor({ ...protractor, sightAngleDeg: clamped });
      return;
    }

    if (drag.kind === 'ruler-move') {
      const target: Point2D = {
        x: rawUnclamped.x - drag.offsetX,
        y: rawUnclamped.y - drag.offsetY,
      };
      const snapped = resolveInstrumentSnap(target);
      onChangeRuler({ ...ruler, origin: snapped.point });
      setHoverSnap(snapped.kind === 'point' || snapped.kind === 'intersection' ? snapped : null);
      return;
    }

    if (drag.kind === 'ruler-rotate') {
      const rawAng = Math.atan2(
        rawUnclamped.y - ruler.origin.y,
        rawUnclamped.x - ruler.origin.x
      );
      let ang = rawAng - drag.angleOffset;
      if (snapGrid) {
        const deg = radToDeg(ang);
        const nearest5 = Math.round(deg / 5) * 5;
        if (Math.abs(deg - nearest5) < 1.8) {
          ang = degToRad(nearest5);
        }
      }
      onChangeRuler({ ...ruler, rotation: ang });
      return;
    }

    if (drag.kind === 'draw-segment') {
      const snapped = resolveSnap(raw);
      const moved = dist(drag.startSnap.point, snapped.point) > 0.25;
      setDrag({
        ...drag,
        currentSnap: snapped,
        dragged: drag.dragged || moved,
      });
      setHoverSnap(snapped);
      return;
    }

    if (drag.kind === 'draw-ray') {
      const snapped = resolveSnap(raw);
      const moved = dist(drag.startSnap.point, snapped.point) > 0.25;
      setDrag({
        ...drag,
        currentPoint: snapped.point,
        dragged: drag.dragged || moved,
      });
      setHoverSnap(snapped);
    }
  };

  const handleSvgPointerUp = () => {
    if (activePointerIdRef.current !== null) {
      try {
        if (svgRef.current?.hasPointerCapture(activePointerIdRef.current)) {
          svgRef.current.releasePointerCapture(activePointerIdRef.current);
        }
      } catch {
        // ignore release errors
      }
      activePointerIdRef.current = null;
    }

    if (!drag) return;

    if (drag.kind === 'compass-sweep') {
      const absDelta = Math.abs(drag.accumulatedDelta);
      if (absDelta >= 0.08) {
        const isFull = absDelta >= Math.PI * 1.9;
        onAddArc({
          center: { ...compass.center },
          radius: compass.radius,
          startAngle: normalizeAngle(drag.startAngle),
          endAngle: normalizeAngle(drag.currentAngle),
          sweepCcw: drag.accumulatedDelta < 0,
          isFullCircle: isFull,
        });
      }
    } else if (drag.kind === 'draw-segment') {
      if (drag.dragged && dist(drag.startSnap.point, drag.currentSnap.point) >= 0.15) {
        onAddSegment(
          drag.startSnap.point,
          drag.currentSnap.point,
          drag.startSnap.pointId,
          drag.currentSnap.pointId
        );
        setPendingStart(null);
      } else {
        // Click-start mode: wait for second click
        setPendingStart(drag.startSnap);
      }
    } else if (drag.kind === 'draw-ray') {
      if (drag.dragged && dist(drag.startSnap.point, drag.currentPoint) >= 0.2) {
        const ang = Math.atan2(
          drag.currentPoint.y - drag.startSnap.point.y,
          drag.currentPoint.x - drag.startSnap.point.x
        );
        onAddRay(drag.startSnap.point, ang, drag.startSnap.pointId);
        setPendingStart(null);
      } else {
        setPendingStart(drag.startSnap);
      }
    }

    setHoverSnap(null);
    setDrag(null);
  };

  // Start drag helpers for instruments
  const capturePointer = (e: React.PointerEvent) => {
    activePointerIdRef.current = e.pointerId;
    try {
      svgRef.current?.setPointerCapture(e.pointerId);
    } catch {
      // fallback if synthetic or unsupported event
    }
  };

  // Build active sweep preview arc
  const sweepPreviewArc: DraftArc | null =
    drag && drag.kind === 'compass-sweep' && Math.abs(drag.accumulatedDelta) > 0.03
      ? {
          id: 'preview-arc',
          center: compass.center,
          radius: compass.radius,
          startAngle: normalizeAngle(drag.startAngle),
          endAngle: normalizeAngle(drag.currentAngle),
          sweepCcw: drag.accumulatedDelta < 0,
          isFullCircle: Math.abs(drag.accumulatedDelta) >= Math.PI * 1.9,
        }
      : null;

  // Active rubber-band segment preview
  const segmentPreview =
    drag && drag.kind === 'draw-segment'
      ? { p1: drag.startSnap.point, p2: drag.currentSnap.point }
      : tool === 'segment' && pendingStart && hoverSnap
        ? { p1: pendingStart.point, p2: hoverSnap.point }
        : null;

  const rayPreview =
    drag && drag.kind === 'draw-ray'
      ? { p1: drag.startSnap.point, p2: drag.currentPoint }
      : tool === 'ray' && pendingStart && hoverSnap
        ? { p1: pendingStart.point, p2: hoverSnap.point }
        : null;

  // Grid lines (every 0.5 cm minor, every 1 cm major)
  const gridLines = useMemo(() => {
    const els: React.ReactNode[] = [];
    for (let x = 0; x <= WORLD_WIDTH_CM * 2; x++) {
      const cm = x / 2;
      const px = cm * PX_PER_CM;
      const major = x % 2 === 0;
      els.push(
        <line
          key={`gx-${x}`}
          x1={px}
          y1={0}
          x2={px}
          y2={WORLD_HEIGHT_CM * PX_PER_CM}
          stroke={major ? '#e2e8f0' : '#f1f5f9'}
          strokeWidth={major ? 1 : 0.7}
        />
      );
      if (major && cm > 0 && cm < WORLD_WIDTH_CM && cm % 2 === 0) {
        els.push(
          <text
            key={`gxl-${cm}`}
            x={px}
            y={WORLD_HEIGHT_CM * PX_PER_CM - 6}
            textAnchor="middle"
            fontSize="9"
            fontFamily="IBM Plex Mono, monospace"
            fill="#94a3b8"
            className="select-none pointer-events-none"
          >
            {cm}
          </text>
        );
      }
    }
    for (let y = 0; y <= WORLD_HEIGHT_CM * 2; y++) {
      const cm = y / 2;
      const px = cm * PX_PER_CM;
      const major = y % 2 === 0;
      els.push(
        <line
          key={`gy-${y}`}
          x1={0}
          y1={px}
          x2={WORLD_WIDTH_CM * PX_PER_CM}
          y2={px}
          stroke={major ? '#e2e8f0' : '#f1f5f9'}
          strokeWidth={major ? 1 : 0.7}
        />
      );
    }
    return els;
  }, []);

  const instrumentsInteractive = tool === 'select';

  return (
    <div className="relative w-full bg-white border border-slate-200 rounded-lg overflow-hidden select-none">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${WORLD_WIDTH_CM * PX_PER_CM} ${WORLD_HEIGHT_CM * PX_PER_CM}`}
        className={`block w-full h-auto touch-none ${
          tool === 'eraser'
            ? 'cursor-not-allowed'
            : tool === 'select'
              ? 'cursor-default'
              : 'cursor-crosshair'
        }`}
        onPointerDown={handleSvgPointerDown}
        onPointerMove={handleSvgPointerMove}
        onPointerUp={handleSvgPointerUp}
        onPointerCancel={handleSvgPointerUp}
        onPointerLeave={() => {
          if (!drag) {
            setHoverSnap(null);
            setCursorWorld(null);
          }
        }}
      >
        {/* Crisp Drafting Sheet Background */}
        <rect
          x={0}
          y={0}
          width={WORLD_WIDTH_CM * PX_PER_CM}
          height={WORLD_HEIGHT_CM * PX_PER_CM}
          fill="#ffffff"
        />

        {/* Centimetre Grid */}
        <g className="pointer-events-none">{gridLines}</g>

        {/* Scale Bar Indicator (bottom-left of sheet) */}
        <g transform="translate(18, 622)" className="pointer-events-none">
          <line x1={0} y1={8} x2={PX_PER_CM} y2={8} stroke="#64748b" strokeWidth={1.5} />
          <line x1={0} y1={4} x2={0} y2={12} stroke="#64748b" strokeWidth={1.5} />
          <line x1={PX_PER_CM} y1={4} x2={PX_PER_CM} y2={12} stroke="#64748b" strokeWidth={1.5} />
          <text
            x={PX_PER_CM + 7}
            y={12}
            fontSize="10"
            fontFamily="IBM Plex Mono, monospace"
            fill="#64748b"
          >
            1.0 cm grid
          </text>
        </g>

        {/* Optional Ghost Reference Guide */}
        {showGhost &&
          ghostTriangles.map(([gA, gB, gC], idx) => (
            <g key={`ghost-${idx}`} className="pointer-events-none" opacity={0.42}>
              <polygon
                points={`${gA.x * PX_PER_CM},${gA.y * PX_PER_CM} ${gB.x * PX_PER_CM},${gB.y * PX_PER_CM} ${gC.x * PX_PER_CM},${gC.y * PX_PER_CM}`}
                fill="rgba(2, 132, 199, 0.06)"
                stroke="#0284c7"
                strokeWidth={1.6}
                strokeDasharray="6 5"
              />
              <text
                x={gA.x * PX_PER_CM - 14}
                y={gA.y * PX_PER_CM + 16}
                fontSize="11"
                fontFamily="IBM Plex Mono, monospace"
                fill="#0369a1"
              >
                A
              </text>
              <text
                x={gB.x * PX_PER_CM + 8}
                y={gB.y * PX_PER_CM + 16}
                fontSize="11"
                fontFamily="IBM Plex Mono, monospace"
                fill="#0369a1"
              >
                B
              </text>
              <text
                x={gC.x * PX_PER_CM}
                y={gC.y * PX_PER_CM - 10}
                textAnchor="middle"
                fontSize="11"
                fontFamily="IBM Plex Mono, monospace"
                fill="#0369a1"
              >
                {ghostTriangles.length > 1 ? `C${idx + 1}` : 'C'}
              </text>
            </g>
          ))}

        {/* Shaded fills & live interior angle annotations for detected closed triangles */}
        {detectedTriangles.map((tri) => {
          const [v0, v1, v2] = tri.vertices;
          const isVerified = tri.id === verifiedTriangleId;
          const centroidX = (v0.x + v1.x + v2.x) / 3;
          const centroidY = (v0.y + v1.y + v2.y) / 3;

          return (
            <g key={`tri-fill-${tri.id}`} className="pointer-events-none">
              <polygon
                points={`${v0.x * PX_PER_CM},${v0.y * PX_PER_CM} ${v1.x * PX_PER_CM},${v1.y * PX_PER_CM} ${v2.x * PX_PER_CM},${v2.y * PX_PER_CM}`}
                fill={isVerified ? 'rgba(5, 150, 105, 0.09)' : 'rgba(2, 132, 199, 0.06)'}
              />

              {showMeasurements &&
                tri.vertices.map((v, i) => {
                  const otherA = tri.vertices[(i + 1) % 3];
                  const otherB = tri.vertices[(i + 2) % 3];
                  const angA = Math.atan2(otherA.y - v.y, otherA.x - v.x);
                  const angB = Math.atan2(otherB.y - v.y, otherB.x - v.x);
                  const degVal = tri.angles[i];

                  // Draw interior angle arc of radius 24px
                  const rArc = 24;
                  let diff = normalizeAngle(angB - angA);
                  const startAng = diff <= Math.PI ? angA : angB;
                  const endAng = diff <= Math.PI ? angB : angA;
                  const sx = v.x * PX_PER_CM + Math.cos(startAng) * rArc;
                  const sy = v.y * PX_PER_CM + Math.sin(startAng) * rArc;
                  const ex = v.x * PX_PER_CM + Math.cos(endAng) * rArc;
                  const ey = v.y * PX_PER_CM + Math.sin(endAng) * rArc;

                  // Place angle label slightly toward centroid
                  const toCx = centroidX - v.x;
                  const toCy = centroidY - v.y;
                  const norm = Math.max(0.01, Math.hypot(toCx, toCy));
                  const lx = v.x * PX_PER_CM + (toCx / norm) * 42;
                  const ly = v.y * PX_PER_CM + (toCy / norm) * 42;

                  // Right-angle square marker if ~90 deg
                  const isRight = Math.abs(degVal - 90) <= 1.5;

                  return (
                    <g key={`ang-${tri.id}-${i}`}>
                      {isRight ? (
                        <path
                          d={`
                            M ${(v.x * PX_PER_CM + Math.cos(startAng) * 16).toFixed(1)} ${(v.y * PX_PER_CM + Math.sin(startAng) * 16).toFixed(1)}
                            L ${(v.x * PX_PER_CM + (Math.cos(startAng) + Math.cos(endAng)) * 16).toFixed(1)} ${(v.y * PX_PER_CM + (Math.sin(startAng) + Math.sin(endAng)) * 16).toFixed(1)}
                            L ${(v.x * PX_PER_CM + Math.cos(endAng) * 16).toFixed(1)} ${(v.y * PX_PER_CM + Math.sin(endAng) * 16).toFixed(1)}
                          `}
                          fill="none"
                          stroke={isVerified ? '#047857' : '#0369a1'}
                          strokeWidth={1.4}
                        />
                      ) : (
                        <path
                          d={`M ${sx.toFixed(1)} ${sy.toFixed(1)} A ${rArc} ${rArc} 0 0 1 ${ex.toFixed(1)} ${ey.toFixed(1)}`}
                          fill="none"
                          stroke={isVerified ? '#047857' : '#0369a1'}
                          strokeWidth={1.4}
                        />
                      )}
                      <text
                        x={lx}
                        y={ly + 3}
                        textAnchor="middle"
                        fontSize="10.5"
                        fontFamily="IBM Plex Mono, monospace"
                        fontWeight="600"
                        fill={isVerified ? '#065f46' : '#0369a1'}
                      >
                        {degVal.toFixed(1)}°
                      </text>
                    </g>
                  );
                })}
            </g>
          );
        })}

        {/* Drawn Compass Arcs */}
        {snapshot.arcs.map((arc) => (
          <g
            key={arc.id}
            className={tool === 'eraser' ? 'cursor-pointer hover:opacity-60' : ''}
            onPointerDown={
              tool === 'eraser'
                ? (e) => {
                    e.stopPropagation();
                    onEraseElement('arc', arc.id);
                  }
                : undefined
            }
          >
            {/* Wider invisible hit target for easy erasing */}
            {tool === 'eraser' && (
              <path d={arcToSvgPath(arc)} fill="none" stroke="transparent" strokeWidth={14} />
            )}
            <path
              d={arcToSvgPath(arc)}
              fill="none"
              stroke={tool === 'eraser' ? '#e11d48' : '#0284c7'}
              strokeWidth={1.65}
              strokeDasharray="6 4"
              strokeLinecap="round"
              opacity={0.85}
            />
          </g>
        ))}

        {/* Live Sweep Preview Arc */}
        {sweepPreviewArc && (
          <path
            d={arcToSvgPath(sweepPreviewArc)}
            fill="none"
            stroke="#0369a1"
            strokeWidth={2.2}
            strokeLinecap="round"
          />
        )}

        {/* Drawn Construction Rays */}
        {snapshot.rays.map((ray) => {
          const origin = pointMap.get(ray.originId);
          if (!origin) return null;
          const x1 = origin.x * PX_PER_CM;
          const y1 = origin.y * PX_PER_CM;
          const x2 = (origin.x + Math.cos(ray.angleRad) * ray.lengthCm) * PX_PER_CM;
          const y2 = (origin.y + Math.sin(ray.angleRad) * ray.lengthCm) * PX_PER_CM;

          return (
            <g
              key={ray.id}
              className={tool === 'eraser' ? 'cursor-pointer hover:opacity-60' : ''}
              onPointerDown={
                tool === 'eraser'
                  ? (e) => {
                      e.stopPropagation();
                      onEraseElement('ray', ray.id);
                    }
                  : undefined
              }
            >
              {tool === 'eraser' && (
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="transparent" strokeWidth={14} />
              )}
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={tool === 'eraser' ? '#e11d48' : '#0369a1'}
                strokeWidth={1.5}
                strokeDasharray="7 4"
                opacity={0.8}
              />
            </g>
          );
        })}

        {/* Drawn Line Segments */}
        {snapshot.segments.map((seg) => {
          const p1 = pointMap.get(seg.p1Id);
          const p2 = pointMap.get(seg.p2Id);
          if (!p1 || !p2) return null;
          const x1 = p1.x * PX_PER_CM;
          const y1 = p1.y * PX_PER_CM;
          const x2 = p2.x * PX_PER_CM;
          const y2 = p2.y * PX_PER_CM;
          const lenCm = dist(p1, p2);
          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2;
          const dx = x2 - x1;
          const dy = y2 - y1;
          const lenPx = Math.max(1, Math.hypot(dx, dy));
          // Normal offset for label
          let nx = -dy / lenPx;
          let ny = dx / lenPx;
          if (ny > 0.3) {
            nx = -nx;
            ny = -ny;
          }

          return (
            <g
              key={seg.id}
              className={tool === 'eraser' ? 'cursor-pointer hover:opacity-60' : ''}
              onPointerDown={
                tool === 'eraser'
                  ? (e) => {
                      e.stopPropagation();
                      onEraseElement('segment', seg.id);
                    }
                  : undefined
              }
            >
              {tool === 'eraser' && (
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="transparent" strokeWidth={16} />
              )}
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={tool === 'eraser' ? '#e11d48' : '#0f172a'}
                strokeWidth={2.6}
                strokeLinecap="round"
              />
              {showMeasurements && (
                <g transform={`translate(${mx + nx * 16}, ${my + ny * 16})`} className="pointer-events-none">
                  <rect
                    x={-26}
                    y={-9.5}
                    width={52}
                    height={18}
                    rx={3}
                    fill="rgba(255, 255, 255, 0.92)"
                    stroke="#e2e8f0"
                    strokeWidth={0.9}
                  />
                  <text
                    x={0}
                    y={3}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontFamily="IBM Plex Mono, monospace"
                    fontWeight="600"
                    fill="#0f172a"
                  >
                    {lenCm.toFixed(1)} cm
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* Rubber-band Segment Drawing Preview */}
        {segmentPreview && (
          <g className="pointer-events-none">
            <line
              x1={segmentPreview.p1.x * PX_PER_CM}
              y1={segmentPreview.p1.y * PX_PER_CM}
              x2={segmentPreview.p2.x * PX_PER_CM}
              y2={segmentPreview.p2.y * PX_PER_CM}
              stroke="#0369a1"
              strokeWidth={2.2}
              strokeDasharray="5 4"
            />
            {dist(segmentPreview.p1, segmentPreview.p2) > 0.1 && (
              <g
                transform={`translate(${((segmentPreview.p1.x + segmentPreview.p2.x) / 2) * PX_PER_CM}, ${
                  ((segmentPreview.p1.y + segmentPreview.p2.y) / 2) * PX_PER_CM - 18
                })`}
              >
                <rect x={-32} y={-11} width={64} height={21} rx={4} fill="#0f172a" />
                <text
                  x={0}
                  y={3.5}
                  textAnchor="middle"
                  fontSize="11"
                  fontFamily="IBM Plex Mono, monospace"
                  fontWeight="600"
                  fill="#ffffff"
                >
                  {dist(segmentPreview.p1, segmentPreview.p2).toFixed(1)} cm
                </text>
              </g>
            )}
          </g>
        )}

        {/* Rubber-band Ray Drawing Preview */}
        {rayPreview && dist(rayPreview.p1, rayPreview.p2) > 0.1 && (
          <g className="pointer-events-none">
            {(() => {
              const ang = Math.atan2(
                rayPreview.p2.y - rayPreview.p1.y,
                rayPreview.p2.x - rayPreview.p1.x
              );
              const ex = rayPreview.p1.x + Math.cos(ang) * 14;
              const ey = rayPreview.p1.y + Math.sin(ang) * 14;
              return (
                <line
                  x1={rayPreview.p1.x * PX_PER_CM}
                  y1={rayPreview.p1.y * PX_PER_CM}
                  x2={ex * PX_PER_CM}
                  y2={ey * PX_PER_CM}
                  stroke="#0369a1"
                  strokeWidth={1.6}
                  strokeDasharray="6 4"
                />
              );
            })()}
          </g>
        )}

        {/* Computed Exact Intersection Crosshairs (Arc-Arc, Arc-Ray, Ray-Ray) */}
        {intersections.map((pt, idx) => (
          <g
            key={`int-${idx}`}
            transform={`translate(${pt.x * PX_PER_CM}, ${pt.y * PX_PER_CM})`}
            className="pointer-events-none"
          >
            <line x1={-6} y1={-6} x2={6} y2={6} stroke="#d97706" strokeWidth={1.6} />
            <line x1={6} y1={-6} x2={-6} y2={6} stroke="#d97706" strokeWidth={1.6} />
            <circle cx={0} cy={0} r={3.5} fill="#fef3c7" stroke="#b45309" strokeWidth={1.3} />
          </g>
        ))}

        {/* Placed Points / Vertices */}
        {snapshot.points.map((pt) => (
          <g
            key={pt.id}
            transform={`translate(${pt.x * PX_PER_CM}, ${pt.y * PX_PER_CM})`}
            className={tool === 'eraser' ? 'cursor-pointer' : 'pointer-events-none'}
            onPointerDown={
              tool === 'eraser'
                ? (e) => {
                    e.stopPropagation();
                    onEraseElement('point', pt.id);
                  }
                : undefined
            }
          >
            {tool === 'eraser' && <circle cx={0} cy={0} r={14} fill="transparent" />}
            <circle
              cx={0}
              cy={0}
              r={5.2}
              fill={tool === 'eraser' ? '#e11d48' : '#0f172a'}
              stroke="#ffffff"
              strokeWidth={2}
            />
            <text
              x={11}
              y={-10}
              fontSize="13"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="700"
              fill="#0f172a"
              stroke="#ffffff"
              strokeWidth={3}
              paintOrder="stroke"
              className="select-none"
            >
              {pt.label}
            </text>
          </g>
        ))}

        {/* Active Magnetic Snap Indicator */}
        {hoverSnap && (
          <g
            transform={`translate(${hoverSnap.point.x * PX_PER_CM}, ${hoverSnap.point.y * PX_PER_CM})`}
            className="pointer-events-none"
          >
            <circle
              cx={0}
              cy={0}
              r={hoverSnap.kind === 'intersection' ? 11 : 9}
              fill="none"
              stroke={hoverSnap.kind === 'intersection' ? '#d97706' : '#0284c7'}
              strokeWidth={1.8}
            />
            {hoverSnap.label && (
              <text
                x={0}
                y={-14}
                textAnchor="middle"
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
                fontWeight="600"
                fill={hoverSnap.kind === 'intersection' ? '#b45309' : '#0369a1'}
                stroke="#ffffff"
                strokeWidth={3}
                paintOrder="stroke"
              >
                {hoverSnap.label}
              </text>
            )}
          </g>
        )}

        {/* Virtual Instruments Layer (Dynamic Z-Order: most recently active instrument renders on top) */}
        {instrumentOrder.map((inst) => {
          if (inst === 'ruler') {
            return (
              <RulerInstrument
                key="inst-ruler"
                ruler={ruler}
                interactive={instrumentsInteractive}
                onStartDragMove={(e) => {
                  onActivateInstrument?.('ruler');
                  capturePointer(e);
                  const raw = getWorldPointUnclamped(e);
                  setDrag({
                    kind: 'ruler-move',
                    offsetX: raw.x - ruler.origin.x,
                    offsetY: raw.y - ruler.origin.y,
                  });
                }}
                onStartDragRotate={(e) => {
                  onActivateInstrument?.('ruler');
                  capturePointer(e);
                  const raw = getWorldPointUnclamped(e);
                  const startAng = Math.atan2(raw.y - ruler.origin.y, raw.x - ruler.origin.x);
                  setDrag({
                    kind: 'ruler-rotate',
                    angleOffset: startAng - ruler.rotation,
                  });
                }}
              />
            );
          }

          if (inst === 'protractor') {
            return (
              <ProtractorInstrument
                key="inst-protractor"
                protractor={protractor}
                interactive={instrumentsInteractive}
                onStartDragMove={(e) => {
                  onActivateInstrument?.('protractor');
                  capturePointer(e);
                  const raw = getWorldPointUnclamped(e);
                  setDrag({
                    kind: 'protractor-move',
                    offsetX: raw.x - protractor.center.x,
                    offsetY: raw.y - protractor.center.y,
                  });
                }}
                onStartDragRotate={(e) => {
                  onActivateInstrument?.('protractor');
                  capturePointer(e);
                  const raw = getWorldPointUnclamped(e);
                  const startAng = Math.atan2(
                    raw.y - protractor.center.y,
                    raw.x - protractor.center.x
                  );
                  setDrag({
                    kind: 'protractor-rotate',
                    angleOffset: startAng - protractor.rotation,
                  });
                }}
                onStartDragSight={(e) => {
                  onActivateInstrument?.('protractor');
                  capturePointer(e);
                  setDrag({ kind: 'protractor-sight' });
                }}
                onCastRay={onCastProtractorRay}
              />
            );
          }

          return (
            <CompassInstrument
              key="inst-compass"
              compass={compass}
              interactive={instrumentsInteractive}
              isSweeping={drag?.kind === 'compass-sweep'}
              onStartDragPivot={(e) => {
                onActivateInstrument?.('compass');
                capturePointer(e);
                const raw = getWorldPointUnclamped(e);
                setDrag({
                  kind: 'compass-pivot',
                  offsetX: raw.x - compass.center.x,
                  offsetY: raw.y - compass.center.y,
                });
              }}
              onStartDragRadius={(e) => {
                onActivateInstrument?.('compass');
                capturePointer(e);
                const raw = getWorldPointUnclamped(e);
                setDrag({
                  kind: 'compass-radius',
                  startRadius: compass.radius,
                  startDist: dist(compass.center, raw),
                });
              }}
              onStartSweepArc={(e) => {
                onActivateInstrument?.('compass');
                capturePointer(e);
                setDrag({
                  kind: 'compass-sweep',
                  startAngle: compass.angle,
                  currentAngle: compass.angle,
                  accumulatedDelta: 0,
                  lastAngle: compass.angle,
                });
              }}
            />
          );
        })}
      </svg>

      {/* Helpful 1-click shortcut when instruments are visible but locked in drawing mode */}
      {!instrumentsInteractive &&
        onSwitchToInstruments &&
        (compass.visible || protractor.visible || ruler.visible) && (
          <button
            type="button"
            onClick={onSwitchToInstruments}
            className="absolute top-2.5 right-3 px-2.5 py-1 text-[11px] font-semibold text-sky-900 bg-sky-50/95 hover:bg-sky-100 border border-sky-200 rounded-md shadow-xs transition-colors"
          >
            Instruments locked while drawing · Click to Move Tools (V)
          </button>
        )}

      {/* Quiet Coordinate Readout in bottom-right corner of drafting sheet */}
      {cursorWorld && (
        <div className="pointer-events-none absolute bottom-2 right-3 text-[11px] font-mono tabular-nums text-slate-500 bg-white/85 px-1.5 py-0.5 rounded">
          ({cursorWorld.x.toFixed(1)} cm, {(WORLD_HEIGHT_CM - cursorWorld.y).toFixed(1)} cm)
        </div>
      )}
    </div>
  );
};
