"use client";
import { useRef, type ReactNode } from "react";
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
 * Prinsip keamanan no-JS DIPERTAHANKAN — dan inilah alasan implementasinya
 * terlihat "tidak biasa" dibanding contoh `motion` pada umumnya:
 *
 *   1. State "tersembunyi" berasal dari CSS (`tokens.css`): `.js .reveal`
 *      menyembunyikan konten HANYA saat <html class="js"> — kelas itu
 *      disuntik inline script di <head> layout. Tanpa JS, kelas tidak ada
 *      dan konten terlihat penuh.
 *   2. Komponen ini me-render dengan `initial={false}` dan `animate`
 *      KOSONG sampai elemen masuk viewport. Artinya SSR HTML TIDAK
 *      mengandung inline `opacity:0` — tidak ada konten yang lahir
 *      tersembunyi di HTML. `motion` menganimasikan dari nilai computed
 *      yang sudah disembunyikan CSS (opacity 0, translateY 14px, …) ke
 *      target terlihat. Tidak ada flash hilang-muncul setelah hydration:
 *      sebelum observer menyala, CSS yang menyembunyikan; sesudahnya,
 *      `motion` yang menampilkan.
 *   3. Hanya `transform` + `opacity`. Blur (filter) dari versi lama
 *      DIHAPUS — filter memaksa repaint tiap frame dan itu perbaikan
 *      performa, bukan sekadar selera.
 *   4. `prefers-reduced-motion`: tampil langsung (durasi 0). CSS
 *      `tokens.css` juga memaksa terlihat sebagai jaring pengaman.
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

const MOTION_TAG = {
  div: motion.div,
  li: motion.li,
  section: motion.section,
  article: motion.article,
} as const;

export function Reveal({
  children, delay = 0, className, variant = "up", as: Tag = "div",
}: {
  children: ReactNode; delay?: number; className?: string;
  variant?: Variant; as?: "div" | "li" | "section" | "article";
}) {
  const ref = useRef<HTMLElement | null>(null);
  const inView = useInView(ref, {
    once: true,
    margin: "0px 0px -6% 0px",
    amount: 0.12,
  });
  const reduce = useReducedMotion();
  const show = inView || reduce === true;

  const Component = MOTION_TAG[Tag];
  const variantClass = variant === "up" ? "reveal" : `reveal-${variant}`;

  return (
    <Component
      ref={ref as never}
      className={cn(variantClass, className)}
      initial={false}
      animate={show ? TARGETS[variant] : undefined}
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
