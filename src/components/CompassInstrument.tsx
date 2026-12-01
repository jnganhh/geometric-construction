import React from 'react';
import { CompassState } from '../types/geometry';
import { PX_PER_CM } from '../utils/geometryMath';

interface CompassInstrumentProps {
  compass: CompassState;
  interactive: boolean;
  isSweeping: boolean;
  onStartDragPivot: (e: React.PointerEvent) => void;
  onStartDragRadius: (e: React.PointerEvent) => void;
  onStartSweepArc: (e: React.PointerEvent) => void;
}

export const CompassInstrument: React.FC<CompassInstrumentProps> = ({
  compass,
  interactive,
  isSweeping,
  onStartDragPivot,
  onStartDragRadius,
  onStartSweepArc,
}) => {
  if (!compass.visible) return null;

  const cx = compass.center.x * PX_PER_CM;
  const cy = compass.center.y * PX_PER_CM;
  const rPx = compass.radius * PX_PER_CM;
  const tipX = cx + Math.cos(compass.angle) * rPx;
  const tipY = cy + Math.sin(compass.angle) * rPx;

  // Compute an aesthetically grounded hinged crown position perched above the midpoint of needle & pencil tip
  const midX = (cx + tipX) / 2;
  const midY = (cy + tipY) / 2;
  const ux = (tipX - cx) / Math.max(1, rPx);
  const uy = (tipY - cy) / Math.max(1, rPx);
  // Perpendicular vector pointing generally upward on screen
  let nx = -uy;
  let ny = ux;
  if (ny > 0) {
    nx = -nx;
    ny = -ny;
  }
  const legHeight = Math.max(105, Math.min(185, 195 - rPx * 0.16));
  const crownX = midX + nx * legHeight;
  const crownY = midY + ny * legHeight;

  // Radius handle sits along the crossbar halfway down the pencil leg
  const radiusHandleX = cx + Math.cos(compass.angle) * Math.max(38, rPx * 0.62);
  const radiusHandleY = cy + Math.sin(compass.angle) * Math.max(38, rPx * 0.62);

  const handleMoveDown = interactive
    ? (e: React.PointerEvent) => {
        e.stopPropagation();
        e.preventDefault();
        onStartDragPivot(e);
      }
    : undefined;

  return (
    <g
      style={{ pointerEvents: interactive ? 'auto' : 'none' }}
      opacity={interactive ? 1 : 0.48}
    >
      {/* Faint preview circle indicating current compass radius */}
      <circle
        cx={cx}
        cy={cy}
        r={rPx}
        fill="none"
        stroke="#0284c7"
        strokeWidth={isSweeping ? 1.5 : 1}
        strokeDasharray="4 4"
        opacity={isSweeping ? 0.55 : 0.28}
        className="pointer-events-none"
      />

      {/* Radius dashed dimension line between needle and pencil tip */}
      <line
        x1={cx}
        y1={cy}
        x2={tipX}
        y2={tipY}
        stroke="#0369a1"
        strokeWidth={1.1}
        strokeDasharray="3 3"
        opacity={0.7}
        className="pointer-events-none"
      />

      {/* Draggable Compass Body (Needle Leg, Crossbar & Hinged Crown Grip) */}
      <g
        className={interactive ? 'cursor-grab active:cursor-grabbing' : ''}
        onPointerDown={handleMoveDown}
      >
        {/* Invisible wide hit areas along legs and crown so the compass is effortless to grab */}
        {interactive && (
          <>
            <line
              x1={crownX}
              y1={crownY}
              x2={cx}
              y2={cy}
              stroke="transparent"
              strokeWidth={24}
              strokeLinecap="round"
            />
            <line
              x1={crownX}
              y1={crownY}
              x2={tipX}
              y2={tipY}
              stroke="transparent"
              strokeWidth={20}
              strokeLinecap="round"
            />
            <circle cx={crownX} cy={crownY} r={26} fill="transparent" />
            <circle cx={crownX + nx * 16} cy={crownY + ny * 16} r={20} fill="transparent" />
          </>
        )}

        {/* Compass Needle Leg (Left / Pivot Leg) */}
        <line
          x1={crownX}
          y1={crownY}
          x2={cx}
          y2={cy}
          stroke="#334155"
          strokeWidth={6}
          strokeLinecap="round"
        />
        <line
          x1={crownX}
          y1={crownY}
          x2={cx}
          y2={cy}
          stroke="#94a3b8"
          strokeWidth={2}
          strokeLinecap="round"
        />

        {/* Compass Pencil Leg (Right / Drawing Leg) */}
        <line
          x1={crownX}
          y1={crownY}
          x2={tipX}
          y2={tipY}
          stroke="#1e293b"
          strokeWidth={6}
          strokeLinecap="round"
        />
        <line
          x1={crownX}
          y1={crownY}
          x2={tipX}
          y2={tipY}
          stroke="#0284c7"
          strokeWidth={2.2}
          strokeLinecap="round"
        />

        {/* Adjusting wheel bar connecting legs */}
        <line
          x1={(crownX + cx) / 2}
          y1={(crownY + cy) / 2}
          x2={(crownX + tipX) / 2}
          y2={(crownY + tipY) / 2}
          stroke="#64748b"
          strokeWidth={3}
        />
        <circle
          cx={(crownX + midX) / 2}
          cy={(crownY + midY) / 2}
          r={5}
          fill="#cbd5e1"
          stroke="#334155"
          strokeWidth={1.3}
        />

        {/* Hinged Crown Grip at top */}
        <line
          x1={crownX}
          y1={crownY}
          x2={crownX + nx * 22}
          y2={crownY + ny * 22}
          stroke="#0f172a"
          strokeWidth={5.5}
          strokeLinecap="round"
        />
        <circle cx={crownX} cy={crownY} r={9} fill="#0f172a" stroke="#e2e8f0" strokeWidth={2} />
        <circle cx={crownX} cy={crownY} r={3.2} fill="#38bdf8" />
        <title>Drag compass crown, legs, or needle pivot to move compass</title>
      </g>

      {/* Live Radius Label Crisp Readout */}
      <g
        transform={`translate(${(cx + tipX) / 2}, ${(cy + tipY) / 2 - 14})`}
        className="pointer-events-none"
      >
        <rect
          x={-36}
          y={-11}
          width={72}
          height={20}
          rx={4}
          fill="rgba(255, 255, 255, 0.94)"
          stroke="#0284c7"
          strokeWidth={1}
        />
        <text
          x={0}
          y={3}
          textAnchor="middle"
          fontSize="11"
          fontFamily="IBM Plex Mono, monospace"
          fontWeight="600"
          fill="#0369a1"
          className="select-none"
        >
          r = {compass.radius.toFixed(1)} cm
        </text>
      </g>

      {/* HANDLE 1: Needle Pivot (drag to reposition compass centre, snaps to vertices) */}
      <g
        transform={`translate(${cx}, ${cy})`}
        className={interactive ? 'cursor-grab active:cursor-grabbing' : ''}
        onPointerDown={handleMoveDown}
      >
        <circle cx={0} cy={0} r={22} fill="transparent" />
        <circle cx={0} cy={0} r={7.5} fill="#ffffff" stroke="#0f172a" strokeWidth={2} />
        <circle cx={0} cy={0} r={2.4} fill="#0f172a" />
        <title>Drag needle pivot to position compass (snaps to vertices)</title>
      </g>

      {/* HANDLE 2: Radius Width Adjuster (drag radially to set cm opening smoothly) */}
      {interactive && (
        <g
          transform={`translate(${radiusHandleX}, ${radiusHandleY})`}
          className="cursor-ew-resize"
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            onStartDragRadius(e);
          }}
        >
          <circle cx={0} cy={0} r={20} fill="transparent" />
          <circle cx={0} cy={0} r={10} fill="#ffffff" stroke="#475569" strokeWidth={1.8} />
          <path
            d="M -4.5 0 L 4.5 0 M -2 -2.8 L -5 0 L -2 2.8 M 2 -2.8 L 5 0 L 2 2.8"
            fill="none"
            stroke="#0f172a"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <title>Drag to adjust compass radius (cm)</title>
        </g>
      )}

      {/* HANDLE 3: Pencil Lead Tip (drag circularly to sweep/draw an arc!) */}
      <g
        transform={`translate(${tipX}, ${tipY})`}
        className={interactive ? 'cursor-crosshair' : ''}
        onPointerDown={
          interactive
            ? (e) => {
                e.stopPropagation();
                e.preventDefault();
                onStartSweepArc(e);
              }
            : undefined
        }
      >
        <circle cx={0} cy={0} r={24} fill="transparent" />
        <circle
          cx={0}
          cy={0}
          r={11}
          fill={isSweeping ? '#0369a1' : '#0284c7'}
          stroke="#ffffff"
          strokeWidth={2.2}
        />
        <circle cx={0} cy={0} r={2.8} fill="#ffffff" />
        <title>Drag pencil tip to sweep a compass arc</title>
      </g>
    </g>
  );
};
