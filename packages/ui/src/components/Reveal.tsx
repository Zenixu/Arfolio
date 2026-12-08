"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { cn } from "../lib/cn";
import { MOTION_EASE, REVEAL_DURATION } from "../lib/motion";

type Variant = "up" | "mask" | "left" | "scale" | "line";

/**
 * Animasi reveal saat elemen masuk viewport — sekarang di atas `motion`.
 *
 * API SAMA seperti sebelumnya (props `delay`, `variant`, `as`), jadi semua
 * call site (40 pemakaian di kedua app) tidak berubah.
 *
 * PELAJARAN BUG (7 Des 2026, produksi kosong): implementasi sebelumnya
 * memakai `initial={false}` + `animate={undefined}` sampai observer
 * menyala, dengan asumsi `motion` akan menganimasikan dari nilai computed
 * yang disembunyikan CSS (opacity 0, translateY 14px) ke terlihat.
 * Di produksi, elemen hero (yang sudah di viewport saat load) TIDAK
 * PERNAH muncul — sementara `TextReveal` (yang punya pengaman timeout
 * 1,8 dtk + fallback CSS `data-reveal`) dan `Stagger` (whileInView)
 * tetap jalan. Karena itu `Reveal` kini meniru pola `TextReveal` yang
 * terbukti jalan di produksi:
 *
 *   1. State tersembunyi EKSPLISIT sebagai `initial` motion (nilainya
 *      disamakan dengan CSS `.js .reveal*` di tokens.css), jadi `motion`
 *      pasti menulis inline style dan tidak bergantung pada pembacaan
 *      nilai computed.
 *   2. Pengaman waktu 1,8 dtk: apa pun yang terjadi pada observer,
 *      elemen tampil — sama seperti `TextReveal`.
 *   3. Mount gate: sebelum hydration selesai, yang di-render adalah
 *      `<div>` biasa (tanpa inline style), jadi SSR HTML tetap bersih
 *      tanpa `opacity:0`. CSS `.js .reveal` tetap menyembunyikan konten
 *      sebelum hydration, jadi tidak ada flash.
 *
 * Prinsip keamanan no-JS DIPERTAHANKAN: tanpa JS, kelas `.js` tidak ada
 * dan konten terlihat penuh. `prefers-reduced-motion`: tampil langsung
 * (durasi 0); CSS `tokens.css` juga memaksa terlihat sebagai jaring
 * pengaman. Hanya `transform` + `opacity`; blur (filter) dari versi
 * lama DIHAPUS — filter memaksa repaint tiap frame.
 *
 * Varian `mask` dulu memakai `clip-path` (bukan transform/opacity); kini
 * didefinisikan ulang sebagai opacity + translateY 18px supaya tetap
 * dalam budget properti. `line` tetap scaleX — itu transform.
 */
const TARGETS: Record<
  Variant,
  { opacity?: number; x?: number; y?: number; scale?: number; scaleX?: number }
> = {
  up: { opacity: 1, y: 0 },
  mask: { opacity: 1, y: 0 },
  left: { opacity: 1, x: 0 },
  scale: { opacity: 1, scale: 1 },
  line: { scaleX: 1 },
};

/** State awal tersembunyi — HARUS sama dengan `.js .reveal*` di tokens.css. */
const HIDDEN: Record<
  Variant,
  { opacity?: number; x?: number; y?: number; scale?: number; scaleX?: number }
> = {
  up: { opacity: 0, y: 14 },
  mask: { opacity: 0, y: 18 },
  left: { opacity: 0, x: -22 },
  scale: { opacity: 0, scale: 0.965 },
  line: { scaleX: 0 },
};

const MOTION_TAG = {
  div: motion.div,
  li: motion.li,
  section: motion.section,
  article: motion.article,
} as const;

export function Reveal({
  children, delay = 0, className, variant = "up", as: Tag = "div", eager = false,
}: {
  children: ReactNode; delay?: number; className?: string;
  variant?: Variant; as?: "div" | "li" | "section" | "article";
  /** Konten hero (kandidat LCP): animasi CSS murni sejak paint pertama,
      tidak menunggu hidrasi JS — LCP tidak tertahan observer/hidrasi. */
  eager?: boolean;
}) {
  const ref = useRef<HTMLElement | null>(null);
  const inView = useInView(ref, {
    once: true,
    margin: "0px 0px -6% 0px",
    amount: 0.12,
  });
  const reduce = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Pengaman: kalau observer tak pernah menyala, tetap tampilkan.
  // (Pola yang sama dengan TextReveal — terbukti jalan di produksi.)
  useEffect(() => {
    const safety = window.setTimeout(() => setTimedOut(true), 1800);
    return () => window.clearTimeout(safety);
  }, []);

  const show = inView || timedOut || reduce === true;
  const variantClass = variant === "up" ? "reveal" : `reveal-${variant}`;
  const Component = MOTION_TAG[Tag];

  if (eager) {
    return (
      <div
        ref={ref as never}
        className={cn(variantClass, className)}
        data-eager="true"
        style={{ animationDelay: `${delay / 1000}s` }}
      >
        {children}
      </div>
    );
  }

  // Sebelum hydration: div biasa, tanpa inline style — SSR HTML bersih.
  // ref TETAP dipasang di sini: kalau ref.current null, useInView akan
  // memanggil observe({}) di setiap commit dan memicu render tanpa henti.
  if (!mounted) {
    return (
      <div ref={ref as never} className={cn(variantClass, className)}>
        {children}
      </div>
    );
  }

  return (
    <Component
      ref={ref as never}
      className={cn(variantClass, className)}
      initial={HIDDEN[variant]}
      animate={show ? TARGETS[variant] : HIDDEN[variant]}
      transition={{
        duration: reduce ? 0 : REVEAL_DURATION,
        ease: MOTION_EASE,
        delay: delay / 1000,
      }}
    >
      {children}
    </Component>
  );
}
