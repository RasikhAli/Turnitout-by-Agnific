import React from 'react';
import { AnimatedNumber } from './AnimatedNumber';

interface RiskGaugeProps {
  score: number;
  label: string;
  size?: number;
}

/**
 * High-craft SVG radial instrument gauge for AI-Pattern Risk / Entropy readout.
 */
export const RiskGauge: React.FC<RiskGaugeProps> = ({ score, label, size = 104 }) => {
  const clamped = Math.max(0, Math.min(100, score));
  const strokeWidth = 7;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);

  const strokeColor =
    clamped >= 60 ? '#f43f5e' : clamped >= 32 ? '#f59e0b' : '#34d399';

  return (
    <div className="risk-gauge">
      <div style={{ position: 'relative', width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgba(255, 255, 255, 0.08)"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{
              transition: 'stroke-dashoffset 480ms cubic-bezier(0.22, 1, 0.36, 1), stroke 260ms ease',
            }}
          />
        </svg>
        <div className="risk-gauge-center">
          <div className="risk-gauge-value" style={{ color: strokeColor }}>
            <AnimatedNumber value={clamped} suffix="%" />
          </div>
          <div className="risk-gauge-sub">risk</div>
        </div>
      </div>
      <div className="risk-gauge-label">{label}</div>
    </div>
  );
};
