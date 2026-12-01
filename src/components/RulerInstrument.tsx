import React from 'react';
import { RulerState } from '../types/geometry';
import { PX_PER_CM } from '../utils/geometryMath';

interface RulerInstrumentProps {
  ruler: RulerState;
  interactive: boolean;
  onStartDragMove: (e: React.PointerEvent) => void;
  onStartDragRotate: (e: React.PointerEvent) => void;
}

export const RulerInstrument: React.FC<RulerInstrumentProps> = ({
  ruler,
  interactive,
  onStartDragMove,
  onStartDragRotate,
}) => {
  if (!ruler.visible) return null;

  const lengthPx = ruler.lengthCm * PX_PER_CM;
  const heightPx = 68;
  const ox = ruler.origin.x * PX_PER_CM;
  const oy = ruler.origin.y * PX_PER_CM;
  const deg = (ruler.rotation * 180) / Math.PI;

  const ticks: React.ReactNode[] = [];
  const totalMm = Math.round(ruler.lengthCm * 10);
  for (let mm = 0; mm <= totalMm; mm++) {
    const x = (mm / 10) * PX_PER_CM;
    const isCm = mm % 10 === 0;
    const isHalf = mm % 5 === 0 && !isCm;
    const tickLen = isCm ? 18 : isHalf ? 12 : 7;

    ticks.push(
      <line
        key={`t-${mm}`}
        x1={x}
        y1={0}
        x2={x}
        y2={tickLen}
        stroke={isCm ? '#0f172a' : '#475569'}
        strokeWidth={isCm ? 1.4 : isHalf ? 1.0 : 0.7}
      />
    );

    if (isCm) {
      const cmVal = mm / 10;
      ticks.push(
        <text
          key={`lbl-${cmVal}`}
          x={x}
          y={31}
          textAnchor="middle"
          fontSize="11"
          fontFamily="IBM Plex Mono, monospace"
          fontWeight="600"
          fill="#0f172a"
          className="select-none pointer-events-none"
        >
          {cmVal}
        </text>
      );
    }
  }

  return (
    <g
      transform={`translate(${ox}, ${oy}) rotate(${deg})`}
      style={{ pointerEvents: interactive ? 'auto' : 'none' }}
      opacity={interactive ? 1 : 0.48}
    >
      {/* Translucent acrylic ruler body; top edge y=0 is the exact drafting edge */}
      <rect
        x={-16}
        y={0}
        width={lengthPx + 32}
        height={heightPx}
        rx={4}
        fill="rgba(241, 245, 249, 0.86)"
        stroke="#334155"
        strokeWidth={1.3}
        className={interactive ? 'cursor-grab active:cursor-grabbing' : ''}
        onPointerDown={
          interactive
            ? (e) => {
                e.stopPropagation();
                e.preventDefault();
                onStartDragMove(e);
              }
            : undefined
        }
      />

      {/* Precision bevel highlight along top drawing edge */}
      <line
        x1={-15}
        y1={0.8}
        x2={lengthPx + 15}
        y2={0.8}
        stroke="#0284c7"
        strokeWidth={1.6}
        opacity={0.7}
        className="pointer-events-none"
      />

      {/* Metric tick marks */}
      <g className="pointer-events-none">{ticks}</g>

      {/* Unit label */}
      <text
        x={lengthPx - 26}
        y={54}
        textAnchor="end"
        fontSize="10"
        fontFamily="IBM Plex Mono, monospace"
        fontWeight="500"
        fill="#475569"
        className="select-none pointer-events-none"
      >
        cm (SI)
      </text>

      {/* Origin (0 cm) alignment notch */}
      <circle
        cx={0}
        cy={0}
        r={4}
        fill="#0369a1"
        stroke="#ffffff"
        strokeWidth={1.4}
        className="pointer-events-none"
      />

      {/* Rotation handle on the right end */}
      {interactive && (
        <g
          transform={`translate(${lengthPx}, ${heightPx / 2 + 8})`}
          className="cursor-ew-resize"
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            onStartDragRotate(e);
          }}
        >
          <circle cx={0} cy={0} r={22} fill="transparent" />
          <circle
            cx={0}
            cy={0}
            r={13}
            fill="#ffffff"
            stroke="#0369a1"
            strokeWidth={1.8}
          />
          <path
            d="M -5 -2 A 5.5 5.5 0 1 1 2 5 M -5 -2 L -2 -5 M -5 -2 L -7 2"
            fill="none"
            stroke="#0369a1"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <title>Drag to rotate ruler</title>
        </g>
      )}
    </g>
  );
};
