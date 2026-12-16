import React, { useEffect, useRef } from 'react';

/**
 * Lightswind / React Bits inspired subtle WebGL-feel Canvas Aurora backdrop.
 * Renders slow-drifting Agnific indigo-violet and crimson atmospheric light ribbons
 * over deep obsidian, respecting prefers-reduced-motion.
 */
export const AuroraCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    let rafId = 0;
    let w = 0;
    let h = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const orbs = [
      { x: 0.18, y: 0.14, r: 0.42, color: 'rgba(123, 92, 230, 0.15)', speedX: 0.00018, speedY: 0.00012, phase: 0 },
      { x: 0.82, y: 0.18, r: 0.38, color: 'rgba(225, 29, 72, 0.13)', speedX: -0.00014, speedY: 0.00016, phase: 2.1 },
      { x: 0.52, y: 0.72, r: 0.45, color: 'rgba(45, 30, 232, 0.10)', speedX: 0.00011, speedY: -0.00013, phase: 4.2 },
    ];

    const draw = (time: number) => {
      ctx.clearRect(0, 0, w, h);

      for (const orb of orbs) {
        const dx = prefersReduced ? 0 : Math.sin(time * orb.speedX + orb.phase) * 0.08;
        const dy = prefersReduced ? 0 : Math.cos(time * orb.speedY + orb.phase) * 0.06;
        const cx = (orb.x + dx) * w;
        const cy = (orb.y + dy) * h;
        const radius = orb.r * Math.max(w, h);

        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
        grad.addColorStop(0, orb.color);
        grad.addColorStop(0.55, orb.color.replace(/0\.\d+\)/, '0.035)'));
        grad.addColorStop(1, 'rgba(9, 9, 15, 0)');

        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }

      if (!prefersReduced) {
        rafId = requestAnimationFrame(draw);
      }
    };

    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="aurora-canvas" aria-hidden="true" />;
};
