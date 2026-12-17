"use client";

import { useEffect, useRef } from "react";

/* ------------------------------------------------------------------ *
 * WisteriaPetals — kelopak wisteria lavender jatuh perlahan di latar
 * profil. Sengaja jarang (sedikit kelopak) supaya tenang, bukan hujan.
 * Canvas 2D ringan: tanpa library, berhenti saat tab tidak aktif,
 * diam total pada prefers-reduced-motion.
 * ------------------------------------------------------------------ */

type Petal = {
  x: number; y: number; size: number; speed: number;
  sway: number; phase: number; rot: number; rotSpeed: number; alpha: number;
};

export function WisteriaPetals({ count = 16 }: { count?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = 0, h = 0, raf = 0, running = true;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const petals: Petal[] = [];

    const spawn = (anywhere: boolean): Petal => ({
      x: Math.random() * w,
      y: anywhere ? Math.random() * h : -30,
      size: 7 + Math.random() * 9,
      speed: 0.25 + Math.random() * 0.45,
      sway: 18 + Math.random() * 30,
      phase: Math.random() * Math.PI * 2,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.008,
      alpha: 0.35 + Math.random() * 0.4,
    });

    const resize = () => {
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    for (let i = 0; i < count; i++) petals.push(spawn(true));

    const drawPetal = (p: Petal, t: number) => {
      const x = p.x + Math.sin(t / 1600 + p.phase) * p.sway * 0.35;
      ctx.save();
      ctx.translate(x, p.y);
      ctx.rotate(p.rot + Math.sin(t / 1200 + p.phase) * 0.5);
      const s = p.size;
      const grad = ctx.createLinearGradient(0, -s, 0, s);
      grad.addColorStop(0, `rgba(214, 196, 242, ${p.alpha})`);
      grad.addColorStop(0.6, `rgba(183, 156, 224, ${p.alpha * 0.9})`);
      grad.addColorStop(1, `rgba(142, 111, 192, ${p.alpha * 0.75})`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.bezierCurveTo(s * 0.85, -s * 0.55, s * 0.7, s * 0.55, 0, s);
      ctx.bezierCurveTo(-s * 0.7, s * 0.55, -s * 0.85, -s * 0.55, 0, -s);
      ctx.fill();
      ctx.restore();
    };

    const loop = (t: number) => {
      if (!running) return;
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < petals.length; i++) {
        const p = petals[i];
        p.y += p.speed;
        p.rot += p.rotSpeed;
        if (p.y > h + 40) petals[i] = spawn(false);
        drawPetal(p, t);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const onVis = () => {
      if (document.hidden) { running = false; cancelAnimationFrame(raf); }
      else if (!running) { running = true; raf = requestAnimationFrame(loop); }
    };
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      running = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [count]);

  return <canvas ref={ref} className="wisteria-petals" aria-hidden="true" />;
}
