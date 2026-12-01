import React from 'react';
import { ProtractorState } from '../types/geometry';
import { degToRad, PX_PER_CM } from '../utils/geometryMath';

interface ProtractorInstrumentProps {
  protractor: ProtractorState;
  interactive: boolean;
  onStartDragMove: (e: React.PointerEvent) => void;
  onStartDragRotate: (e: React.PointerEvent) => void;
  onStartDragSight: (e: React.PointerEvent) => void;
  onCastRay: () => void;
}

export const ProtractorInstrument: React.FC<ProtractorInstrumentProps> = ({
  protractor,
  interactive,
  onStartDragMove,
  onStartDragRotate,
  onStartDragSight,
  onCastRay,
}) => {
  if (!protractor.visible) return null;

  const cx = protractor.center.x * PX_PER_CM;
  const cy = protractor.center.y * PX_PER_CM;
  const degRot = (protractor.rotation * 180) / Math.PI;
  const outerR = 178;
  const innerR = 104;

  // Build 0..180 degree ticks (0 deg is right along +X, 90 deg is up along -Y, 180 deg is left along -X)
  const ticks: React.ReactNode[] = [];
  for (let d = 0; d <= 180; d++) {
    const rad = degToRad(d);
    const cos = Math.cos(rad);
    const sin = -Math.sin(rad); // upward semicircle
    const isMajor = d % 10 === 0;
    const isMid = d % 5 === 0 && !isMajor;
    const len = isMajor ? 14 : isMid ? 9 : 5;

    const x1 = cos * outerR;
    const y1 = sin * outerR;
    const x2 = cos * (outerR - len);
    const y2 = sin * (outerR - len);

    ticks.push(
      <line
        key={`pt-${d}`}
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={isMajor ? '#0f172a' : '#64748b'}
        strokeWidth={isMajor ? 1.2 : 0.7}
      />
    );

    if (isMajor && d % 10 === 0) {
      // Counter-clockwise scale (0° on right -> 180° on left) — outer labels
      const ox = cos * (outerR - 25);
      const oy = sin * (outerR - 25);
      const textAngle = 90 - d;
      ticks.push(
        <text
          key={`po-${d}`}
          x={ox}
          y={oy}
          textAnchor="middle"
          dominantBaseline="central"
          transform={`rotate(${textAngle}, ${ox}, ${oy})`}
          fontSize="10"
          fontFamily="IBM Plex Mono, monospace"
          fontWeight="600"
          fill="#0f172a"
          className="select-none pointer-events-none"
        >
          {d}
        </text>
      );

      // Supplementary clockwise scale (180° on right -> 0° on left) — inner labels
      if (d > 0 && d < 180) {
        const ix = cos * (outerR - 43);
        const iy = sin * (outerR - 43);
        ticks.push(
          <text
            key={`pi-${d}`}
            x={ix}
            y={iy}
            textAnchor="middle"
            dominantBaseline="central"
            transform={`rotate(${textAngle}, ${ix}, ${iy})`}
            fontSize="9"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="500"
            fill="#0369a1"
            className="select-none pointer-events-none"
          >
            {180 - d}
          </text>
        );
      }
    }
  }

  // Sight arm coordinates
  const sightRad = degToRad(protractor.sightAngleDeg);
  const sightCos = Math.cos(sightRad);
  const sightSin = -Math.sin(sightRad);
  const sightTipX = sightCos * (outerR + 18);
  const sightTipY = sightSin * (outerR + 18);
  const supplementary = Math.round((180 - protractor.sightAngleDeg) * 10) / 10;

  return (
    <g
      transform={`translate(${cx}, ${cy}) rotate(${degRot})`}
      style={{ pointerEvents: interactive ? 'auto' : 'none' }}
      opacity={interactive ? 1 : 0.48}
    >
      {/* Translucent semicircular protractor body with inner cutout window */}
      <path
        d={`
          M ${-outerR} 0
          A ${outerR} ${outerR} 0 0 1 ${outerR} 0
          L ${outerR} 20
          L ${-outerR} 20
          Z
          M ${-innerR} 0
          A ${innerR} ${innerR} 0 0 1 ${innerR} 0
          Z
        `}
        fillRule="evenodd"
        fill="rgba(241, 245, 249, 0.80)"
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

      {/* Precision 0°-180° baseline & 90° vertical hairline */}
      <line x1={-outerR} y1={0} x2={outerR} y2={0} stroke="#0f172a" strokeWidth={1.1} className="pointer-events-none" />
      <line x1={0} y1={0} x2={0} y2={-innerR} stroke="#94a3b8" strokeWidth={0.9} strokeDasharray="3 3" className="pointer-events-none" />

      {/* Degree ticks and numbers */}
      <g className="pointer-events-none">{ticks}</g>

      {/* Active Sight Arm for exact angle measurement & ray casting */}
      <line
        x1={0}
        y1={0}
        x2={sightTipX}
        y2={sightTipY}
        stroke="#0369a1"
        strokeWidth={1.8}
        strokeDasharray="5 3"
        className="pointer-events-none"
      />

      {/* Small shaded angle wedge inside inner window */}
      {protractor.sightAngleDeg > 0 && protractor.sightAngleDeg < 180 && (
        <path
          d={`M 0 0 L 42 0 A 42 42 0 0 0 ${(sightCos * 42).toFixed(2)} ${(sightSin * 42).toFixed(2)} Z`}
          fill="rgba(2, 132, 199, 0.14)"
          stroke="#0284c7"
          strokeWidth={1}
          className="pointer-events-none"
        />
      )}

      {/* Draggable Angle Sight Knob on rim */}
      {interactive && (
        <g
          transform={`translate(${sightTipX}, ${sightTipY})`}
          className="cursor-pointer"
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            onStartDragSight(e);
          }}
        >
          <circle cx={0} cy={0} r={24} fill="transparent" />
          <circle cx={0} cy={0} r={10.5} fill="#0369a1" stroke="#ffffff" strokeWidth={2} />
          <circle cx={0} cy={0} r={2.6} fill="#ffffff" />
          <title>Drag along protractor rim to set exact angle</title>
        </g>
      )}

      {/* Crisp dual-scale angle readout near sight arm */}
      <g
        transform={`translate(${sightCos * (outerR - 66)}, ${sightSin * (outerR - 66)}) rotate(${-degRot})`}
        className="pointer-events-none"
      >
        <rect
          x={-44}
          y={-12}
          width={88}
          height={24}
          rx={4}
          fill="rgba(255, 255, 255, 0.95)"
          stroke="#0369a1"
          strokeWidth={1}
        />
        <text
          x={0}
          y={4}
          textAnchor="middle"
          fontSize="10.5"
          fontFamily="IBM Plex Mono, monospace"
          fontWeight="600"
          fill="#0f172a"
          className="select-none"
        >
          {protractor.sightAngleDeg.toFixed(0)}° / {supplementary.toFixed(0)}°
        </text>
      </g>

      {/* Quick inline "Mark Ray" button anchored on the protractor base */}
      {interactive && (
        <g
          transform="translate(0, 10)"
          className="cursor-pointer"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onCastRay();
          }}
        >
          <rect
            x={-48}
            y={-9}
            width={96}
            height={18}
            rx={3}
            fill="#0369a1"
          />
          <text
            x={0}
            y={3.5}
            textAnchor="middle"
            fontSize="9.5"
            fontFamily="DM Sans, sans-serif"
            fontWeight="600"
            fill="#ffffff"
            className="select-none"
          >
            Cast {protractor.sightAngleDeg.toFixed(0)}° Ray
          </text>
        </g>
      )}

      {/* Origin crosshair target */}
      <g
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
      >
        <circle cx={0} cy={0} r={20} fill="transparent" />
        <circle cx={0} cy={0} r={5.5} fill="#ffffff" stroke="#0f172a" strokeWidth={1.6} />
        <line x1={-8} y1={0} x2={8} y2={0} stroke="#0f172a" strokeWidth={1.1} />
        <line x1={0} y1={-8} x2={0} y2={8} stroke="#0f172a" strokeWidth={1.1} />
      </g>

      {/* Rotation Handle on right baseline edge */}
      {interactive && (
        <g
          transform={`translate(${outerR - 6}, 10)`}
          className="cursor-ew-resize"
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            onStartDragRotate(e);
          }}
        >
          <circle cx={0} cy={0} r={22} fill="transparent" />
          <circle cx={0} cy={0} r={12} fill="#ffffff" stroke="#0369a1" strokeWidth={1.6} />
          <path
            d="M -4 -1.5 A 4.5 4.5 0 1 1 1.5 4 M -4 -1.5 L -1.5 -4 M -4 -1.5 L -5.5 1.5"
            fill="none"
            stroke="#0369a1"
            strokeWidth={1.4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <title>Drag to rotate protractor baseline</title>
        </g>
      )}
    </g>
  );
};
