"use client";

import {
  useCallback, useEffect, useRef, useState, type MouseEvent, type ReactNode,
} from "react";
import {
  AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring,
} from "motion/react";
import { cn } from "../lib/cn";
import {
  MOTION_EASE, PAGE_TRANSITION_DURATION, REVEAL_DURATION, STAGGER_MS,
} from "../lib/motion";

/* ------------------------------------------------------------------ *
 * Stagger + StaggerItem — grid yang muncul berurutan saat masuk
 * viewport (sekali, margin -80px). Dipakai untuk grid karya, filosofi,
 * layanan, dan elemen tema — menggantikan `Reveal delay={i * 55}` yang
 * dihitung manual di call site.
 *
 * Cara kerja (PENTING — sama seperti `Reveal`): varian `hidden` SENGAJA
 * kosong. State tersembunyi berasal dari CSS `.js .reveal` di tokens.css,
 * bukan dari inline style — jadi SSR HTML tidak mengandung `opacity:0`.
 * Saat induk masuk viewport, varian `visible` menjalar ke tiap item
 * dengan `staggerChildren`; `motion` menganimasikan dari nilai computed
 * yang disembunyikan CSS ke opacity 1 / y 0. Hanya transform + opacity.
 *
 * ATURAN PAKAI: `StaggerItem` HANYA boleh jadi anak langsung `Stagger`.
 * Di luar `Stagger` tidak ada yang mengubah variannya ke `visible`,
 * dan item akan tetap tersembunyi oleh CSS `.js .reveal`. Jangan pakai
 * `StaggerItem` sendirian — pakai `Reveal` untuk satu elemen.
 * ------------------------------------------------------------------ */
export function Stagger({
  children, className, stagger = STAGGER_MS, delay = 0,
}: {
  children: ReactNode; className?: string; stagger?: number; delay?: number;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: "-80px" }}
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: reduce ? 0 : stagger / 1000,
            delayChildren: delay / 1000,
          },
        },
      }}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children, className,
}: {
  children: ReactNode; className?: string;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={cn("reveal", className)}
      variants={{
        hidden: {},
        visible: {
          opacity: 1,
          y: 0,
          transition: {
            duration: reduce ? 0 : REVEAL_DURATION,
            ease: MOTION_EASE,
          },
        },
      }}
    >
      {children}
    </motion.div>
  );
}

/* ------------------------------------------------------------------ *
 * MagneticButton — pembungkus CTA utama (hero saja). Tombol sedikit
 * mengikuti kursor lalu kembali dengan spring saat kursor pergi.
 *
 * Hanya `transform` (x/y via spring) — tidak ada perubahan layout.
 * Geser dibatasi `max` piksel dan diskalakan `strength` (bukan 1:1
 * dengan kursor) supaya terasa magnetis, bukan menempel. Nonaktif di
 * perangkat sentuh (`hover: hover` + `pointer: fine` tidak terpenuhi)
 * dan saat `prefers-reduced-motion`: tanpa JS efek pun tombol tetap
 * berfungsi penuh — ini murni hiasan, bukan perilaku.
 * ------------------------------------------------------------------ */
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function MagneticButton({
  children, className, strength = 0.3, max = 10,
}: {
  children: ReactNode; className?: string; strength?: number; max?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const x = useSpring(mx, { stiffness: 180, damping: 16, mass: 0.4 });
  const y = useSpring(my, { stiffness: 180, damping: 16, mass: 0.4 });
  const [finePointer, setFinePointer] = useState(false);

  useEffect(() => {
    setFinePointer(window.matchMedia("(hover: hover) and (pointer: fine)").matches);
  }, []);

  // `enabled` baru true setelah mount (efek) — jadi SSR dan cat pertama
  // tidak pernah membawa inline transform apa pun.
  const enabled = finePointer && reduce !== true;

  const onMove = useCallback((e: MouseEvent) => {
    const el = ref.current;
    if (!el || !enabled) return;
    const r = el.getBoundingClientRect();
    mx.set(clamp((e.clientX - (r.left + r.width / 2)) * strength, -max, max));
    my.set(clamp((e.clientY - (r.top + r.height / 2)) * strength, -max, max));
  }, [enabled, mx, my, strength, max]);

  const reset = useCallback(() => { mx.set(0); my.set(0); }, [mx, my]);

  return (
    <motion.div
      ref={ref}
      className={cn("inline-flex", className)}
      style={enabled ? { x, y } : undefined}
      onMouseMove={enabled ? onMove : undefined}
      onMouseLeave={enabled ? reset : undefined}
    >
      {children}
    </motion.div>
  );
}

/* ------------------------------------------------------------------ *
 * PageTransition — transisi antar-halaman: fade + slide 8px, 250ms.
 * Dipakai lewat `app/template.tsx` di MASING-MASING app (bukan layout,
 * supaya remount terjadi tiap navigasi). `AnimatePresence initial={false}`
 * berarti kunjungan pertama TIDAK dianimasikan — hero punya stagger-nya
 * sendiri dan tidak boleh dianimasikan dua kali. `mode="wait"` supaya
 * halaman lama selesai keluar dulu; tidak ada dua halaman menumpuk yang
 * membuat tinggi halaman melonjak sesaat (layout shift).
 *
 * `pathname` diterima sebagai prop dari template (yang memanggil
 * `usePathname()`): packages/ui sengaja TIDAK mengimpor `next/navigation`
 * supaya tetap framework-agnostic dan bisa dipakai dua app.
 *
 * `initial` opacity 0 di sini HANYA berlaku untuk navigasi client-side,
 * bukan untuk HTML hasil SSR — cat pertama selalu utuh. Saat
 * `prefers-reduced-motion`, tidak ada animasi sama sekali.
 * ------------------------------------------------------------------ */
export function PageTransition({ children, pathname }: { children: ReactNode; pathname: string }) {
  const reduce = useReducedMotion();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={pathname}
        initial={reduce ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={reduce ? undefined : { opacity: 0, y: -8 }}
        transition={{ duration: PAGE_TRANSITION_DURATION, ease: MOTION_EASE }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
