import React, { useRef } from 'react';

interface SpotlightCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
}

/**
 * Tactile cursor-tracking hairline spotlight surface (inspired by Aceternity UI / React Bits),
 * restrained to neutral graphite light so it enhances depth without visual slop.
 */
export const SpotlightCard: React.FC<SpotlightCardProps> = ({
  children,
  className = 'stat-card',
  style,
  ...rest
}) => {
  const ref = useRef<HTMLDivElement>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    el.style.setProperty('--my', `${e.clientY - rect.top}px`);
  };

  return (
    <div
      ref={ref}
      className={`spotlight-surface ${className}`}
      onMouseMove={handleMouseMove}
      style={style}
      {...rest}
    >
      {children}
    </div>
  );
};
