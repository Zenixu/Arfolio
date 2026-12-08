"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "../lib/cn";
import { hasTechIcon, techIconSlug } from "./TechIcon";
import { Ouroboros } from "./Ouroboros";

/**
 * Ouroboros3D — cincin armillary pengganti Ouroboros CSS di hero showcase.
 *
 * Bentuknya evolusi Ouroboros, bukan globe kedua: cincin utama berisi logo
 * tetap jadi identitasnya, tapi miring 3D beneran (logo lewat di depan &
 * di belakang inti), ditambah dua cincin emas tipis yang berputar pelan
 * di sumbu lain seperti bola armillary, bintang satelit kecil, dan inti
 * mark bercahaya. Bisa diseret, miring mengikuti kursor (parallax),
 * hover logo memperbesar + label nama.
 *
 * Posisi: MENGGANTIKAN Ouroboros di kolom kanan hero — bukan elemen baru
 * di bawah hero. Versi CSS tetap dirender duluan di panggung yang sama
 * (tampil seketika, LCP aman), lalu canvas fade-in menggantikannya.
 *
 * Kenapa canvas 2D, bukan Three.js: versi Three.js (8 Des 2026) membuat
 * PageSpeed mobile showcase jatuh ke 68-81 (chunk ~103 KiB, long task
 * 230ms, LCP tertahan). Proyeksi 3D sederhana di canvas 2D memberi
 * tampilan yang sama dengan biaya ~3 KB dan tanpa long task. Globe di
 * profile tetap Three.js karena di sana skornya 99 (dimuat saat
 * mendekati viewport, bukan di hero).
 */

type Vec = [number, number, number];

const rotX = (p: Vec, a: number): Vec => {
  const c = Math.cos(a), s = Math.sin(a);
  return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c];
};
const rotY = (p: Vec, a: number): Vec => {
  const c = Math.cos(a), s = Math.sin(a);
  return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c];
};

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function Ouroboros3D({
  items,
  className,
}: {
  items: string[];
  className?: string;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<"css" | "fading" | "canvas">("css");

  const list = items.filter(hasTechIcon);
  const itemsKey = list.join(",");

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const names = itemsKey ? itemsKey.split(",") : [];
    if (!names.length) return;

    let disposed = false;
    let cleanup: (() => void) | null = null;

    (async () => {
      const [markImg, ...logoImgs] = await Promise.all([
        loadImage("/logos/aruthtale-mark.webp"),
        ...names.map((n) => loadImage(`/logos/${techIconSlug(n)}.svg`)),
      ]);
      if (disposed || !stageRef.current) return;
      const stageEl = stageRef.current;

      const canvas = document.createElement("canvas");
      canvas.className = "ouro3d-canvas";
      canvas.setAttribute("aria-hidden", "true");
      stageEl.appendChild(canvas);
      const ctx = canvas.getContext("2d");
      if (!ctx) { canvas.remove(); return; }

      const tip = tipRef.current;
      let W = 0, H = 0;
      const DPR = Math.min(window.devicePixelRatio || 1, 2);
      const resize = () => {
        W = stageEl.clientWidth; H = stageEl.clientHeight;
        canvas.width = W * DPR; canvas.height = H * DPR;
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(stageEl);

      /* Warna mengikuti tema terang/gelap. */
      let lineRgb = "217,164,65";
      const applyTheme = () => {
        lineRgb = document.documentElement.dataset.theme === "light"
          ? "138,100,32" : "217,164,65";
      };
      applyTheme();
      const mo = new MutationObserver(applyTheme);
      mo.observe(document.documentElement, {
        attributes: true, attributeFilter: ["data-theme"],
      });

      const stars = Array.from({ length: 90 }, () => ({
        x: Math.random(), y: Math.random(),
        r: Math.random() * 1.2 + 0.4, p: Math.random() * 6.28,
      }));

      /* ---------- interaksi ---------- */
      let rotYv = 0.35, rotXv = 0.38, velY = 0;
      let parX = 0, parY = 0, parTX = 0, parTY = 0;
      let dragging = false, lastX = 0, lastY = 0;
      let hovered = -1;
      let chipPos: { x: number; y: number; r: number }[] = [];

      const onPointerDown = (e: PointerEvent) => {
        dragging = true;
        lastX = e.clientX; lastY = e.clientY; velY = 0;
        stageEl.classList.add("is-dragging");
        stageEl.setPointerCapture(e.pointerId);
      };
      const onPointerMove = (e: PointerEvent) => {
        const rect = stageEl.getBoundingClientRect();
        if (dragging) {
          const dx = e.clientX - lastX, dy = e.clientY - lastY;
          lastX = e.clientX; lastY = e.clientY;
          rotYv += dx * 0.005;
          velY = dx * 0.005;
          rotXv = Math.max(-0.9, Math.min(1.0, rotXv + dy * 0.003));
          return;
        }
        parTX = ((e.clientX - rect.left) / rect.width - 0.5) * 0.22;
        parTY = ((e.clientY - rect.top) / rect.height - 0.5) * 0.16;
        const mx = e.clientX - rect.left, my = e.clientY - rect.top;
        hovered = -1;
        chipPos.forEach((c, i) => {
          if (Math.hypot(mx - c.x, my - c.y) < c.r) hovered = i;
        });
        stageEl.classList.toggle("is-hovering", hovered >= 0);
        if (tip) {
          if (hovered >= 0) {
            tip.textContent = names[hovered];
            tip.style.opacity = "1";
          } else tip.style.opacity = "0";
        }
      };
      const endDrag = () => {
        dragging = false;
        stageEl.classList.remove("is-dragging");
      };
      const onPointerLeave = () => {
        hovered = -1; parTX = 0; parTY = 0;
        stageEl.classList.remove("is-hovering");
        if (tip) tip.style.opacity = "0";
      };
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === "ArrowLeft") { rotYv -= 0.22; e.preventDefault(); }
        else if (e.key === "ArrowRight") { rotYv += 0.22; e.preventDefault(); }
        else if (e.key === "ArrowUp") { rotXv = Math.max(-0.9, rotXv - 0.14); e.preventDefault(); }
        else if (e.key === "ArrowDown") { rotXv = Math.min(1.0, rotXv + 0.14); e.preventDefault(); }
      };
      stageEl.addEventListener("pointerdown", onPointerDown);
      stageEl.addEventListener("pointermove", onPointerMove);
      stageEl.addEventListener("pointerup", endDrag);
      stageEl.addEventListener("pointercancel", endDrag);
      stageEl.addEventListener("pointerleave", onPointerLeave);
      stageEl.addEventListener("keydown", onKeyDown);

      /* ---------- gambar ---------- */
      let raf = 0;
      let visible = true;
      const t0 = performance.now();

      const frame = (now: number) => {
        raf = requestAnimationFrame(frame);
        const t = (now - t0) / 1000;
        if (!dragging) { rotYv += velY; velY *= 0.94; }
        parX += (parTX - parX) * 0.045;
        parY += (parTY - parY) * 0.045;
        const viewY = rotYv + parX, viewX = rotXv + parY;
        const view = (p: Vec): Vec => rotX(rotY(p, viewY), viewX);

        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
        ctx.clearRect(0, 0, W, H);
        const cx = W / 2, cy = H / 2;
        const R = Math.min(W, H) * 0.365;
        const f = R * 3.6;
        const proj = (p: Vec) => {
          const s = f / (f + p[2]);
          return { x: cx + p[0] * s, y: cy + p[1] * s, z: p[2], s };
        };

        for (const st of stars) {
          ctx.globalAlpha = 0.22 + 0.32 * (0.5 + 0.5 * Math.sin(t * 1.4 + st.p));
          ctx.fillStyle = `rgb(${lineRgb})`;
          ctx.beginPath();
          ctx.arc(st.x * W, st.y * H, st.r, 0, 6.283);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.35);
        glow.addColorStop(0, `rgba(${lineRgb},0.16)`);
        glow.addColorStop(0.55, `rgba(${lineRgb},0.05)`);
        glow.addColorStop(1, `rgba(${lineRgb},0)`);
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, cy, R * 1.35, 0, 6.283);
        ctx.fill();

        ctx.lineWidth = 1;
        const drawRing = (
          radius: number,
          transform: (p: Vec) => Vec,
          baseA: number,
          dashed = false,
        ) => {
          const SEG = 110;
          let prev: ReturnType<typeof proj> | null = null;
          if (dashed) ctx.setLineDash([3, 5]);
          for (let k = 0; k <= SEG; k++) {
            const a = (k / SEG) * 6.283;
            const p = proj(view(transform([
              radius * Math.cos(a), 0, radius * Math.sin(a),
            ])));
            if (prev) {
              const zz = (prev.z + p.z) / 2 / radius;
              const alpha = baseA * (0.35 + 0.65 * (0.5 - zz * 0.5));
              ctx.strokeStyle = `rgba(${lineRgb},${alpha.toFixed(3)})`;
              ctx.beginPath();
              ctx.moveTo(prev.x, prev.y);
              ctx.lineTo(p.x, p.y);
              ctx.stroke();
            }
            prev = p;
          }
          if (dashed) ctx.setLineDash([]);
        };

        const orbit = t * 0.055;
        const precB = t * 0.11 + 0.7;
        const precC = -t * 0.08 - 0.5;

        drawRing(R * 1.16, (p) => rotY(rotX(p, 0.95), precC), 0.34);
        for (let i = 0; i < 3; i++) {
          const a = t * 0.22 + i * 2.094;
          const sp = proj(view(rotY(rotX(
            [R * 1.16 * Math.cos(a), 0, R * 1.16 * Math.sin(a)], 0.95,
          ), precC)));
          const sg = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, 9);
          sg.addColorStop(0, `rgba(${lineRgb},0.95)`);
          sg.addColorStop(0.4, `rgba(${lineRgb},0.45)`);
          sg.addColorStop(1, `rgba(${lineRgb},0)`);
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, 9, 0, 6.283);
          ctx.fill();
        }
        drawRing(R * 0.8, (p) => rotY(rotX(p, 1.15), precB), 0.46);
        drawRing(R, (p) => p, 0.6, true);

        /* Chip logo: gambar jauh -> dekat, inti di tengah urutan. */
        const chipBase = Math.max(36, Math.min(50, W * 0.115));
        const chips = names.map((name, i) => {
          const a = (i / names.length) * 6.283 + orbit;
          const p = proj(view([R * Math.cos(a), 0, R * Math.sin(a)]));
          const depth = 0.5 - p.z / (R * 2);
          const size = chipBase * (0.74 + 0.4 * depth) * (hovered === i ? 1.22 : 1);
          return { i, name, x: p.x, y: p.y, z: p.z, depth, size };
        });
        chipPos = chips.map((c) => ({ x: c.x, y: c.y, r: c.size / 2 }));

        const drawChip = (c: (typeof chips)[number]) => {
          const r = c.size / 2;
          ctx.globalAlpha = hovered === c.i ? 1 : 0.55 + 0.45 * c.depth;
          ctx.beginPath();
          ctx.arc(c.x, c.y, r, 0, 6.283);
          ctx.fillStyle = "rgba(18,20,30,0.94)";
          ctx.fill();
          ctx.lineWidth = 1;
          ctx.strokeStyle = hovered === c.i
            ? `rgba(${lineRgb},0.95)` : `rgba(${lineRgb},0.4)`;
          ctx.stroke();
          const img = logoImgs[c.i];
          if (img) {
            const s = c.size * 0.54;
            ctx.drawImage(img, c.x - s / 2, c.y - s / 2, s, s);
          } else {
            ctx.fillStyle = `rgb(${lineRgb})`;
            ctx.font = `700 ${c.size * 0.4}px system-ui, sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(c.name.charAt(0), c.x, c.y + 1);
          }
          ctx.globalAlpha = 1;
          if (hovered === c.i && tip) {
            tip.style.left = `${c.x}px`;
            tip.style.top = `${c.y - r - 6}px`;
          }
        };

        const sorted = [...chips].sort((a, b) => b.z - a.z);
        sorted.filter((c) => c.z > 0).forEach(drawChip);

        /* Inti mark berdenyut halus. */
        const coreR = Math.max(30, Math.min(42, W * 0.1)) * (1 + 0.025 * Math.sin(t * 2));
        ctx.beginPath();
        ctx.arc(cx, cy, coreR + 8, 0, 6.283);
        ctx.fillStyle = `rgba(${lineRgb},0.07)`;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(cx, cy, coreR, 0, 6.283);
        ctx.fillStyle = "rgba(18,20,30,0.95)";
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = `rgba(${lineRgb},0.65)`;
        ctx.stroke();
        if (markImg) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, cy, coreR * 0.78, 0, 6.283);
          ctx.clip();
          const s = coreR * 1.56;
          ctx.drawImage(markImg, cx - s / 2, cy - s / 2, s, s);
          ctx.restore();
        }

        sorted.filter((c) => c.z <= 0).forEach(drawChip);
      };

      const startLoop = () => {
        if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame);
      };
      const stopLoop = () => {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
      };
      const visIo = new IntersectionObserver((entries) => {
        visible = entries.some((e) => e.isIntersecting);
        if (visible) startLoop(); else stopLoop();
      }, { threshold: 0.02 });
      visIo.observe(stageEl);
      const onVis = () => { if (document.hidden) stopLoop(); else startLoop(); };
      document.addEventListener("visibilitychange", onVis);
      startLoop();

      setPhase("fading");
      const fadeTimer = window.setTimeout(() => {
        if (!disposed) setPhase("canvas");
      }, 750);

      cleanup = () => {
        window.clearTimeout(fadeTimer);
        stopLoop();
        visIo.disconnect();
        ro.disconnect();
        mo.disconnect();
        document.removeEventListener("visibilitychange", onVis);
        stageEl.removeEventListener("pointerdown", onPointerDown);
        stageEl.removeEventListener("pointermove", onPointerMove);
        stageEl.removeEventListener("pointerup", endDrag);
        stageEl.removeEventListener("pointercancel", endDrag);
        stageEl.removeEventListener("pointerleave", onPointerLeave);
        stageEl.removeEventListener("keydown", onKeyDown);
        canvas.remove();
      };
    })();

    return () => {
      disposed = true;
      cleanup?.();
    };
    // itemsKey adalah kunci stabil dari daftar logo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemsKey]);

  return (
    <div
      ref={stageRef}
      className={cn("ouro3d-stage", phase !== "css" && "is-3d", className)}
      role="img"
      tabIndex={0}
      aria-label={`Cincin 3D berisi logo ${list.join(", ")}. Seret atau gunakan tombol panah untuk memutar.`}
    >
      {phase !== "canvas" && (
        <div className="ouro3d-fallback" aria-hidden={phase === "fading"}>
          <Ouroboros items={list} size={22} />
        </div>
      )}
      <div ref={tipRef} className="ouro3d-tip" aria-hidden="true" />
    </div>
  );
}
