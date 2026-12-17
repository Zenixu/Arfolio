"use client";

import {
  Fragment, useEffect, useRef, useState, type ReactNode, type CSSProperties,
} from "react";
import { motion, useInView as useMotionInView, useReducedMotion } from "motion/react";
import { cn } from "../lib/cn";
import { MOTION_EASE } from "../lib/motion";

/* ------------------------------------------------------------------ *
 * useInView — satu observer sederhana, dipakai ulang banyak komponen.
 * ------------------------------------------------------------------ */
function useInView<T extends HTMLElement>(threshold = 0.15, once = true) {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) { setInView(true); if (once) io.disconnect(); }
        else if (!once) setInView(false);
      },
      { threshold, rootMargin: "0px 0px -8% 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold, once]);
  return { ref, inView };
}

/* ------------------------------------------------------------------ *
 * SpotlightCard — sorot gradien mengikuti kursor (dribbble-style).
 * Hanya 1 variabel CSS yang di-update lewat rAF; tidak memicu re-render.
 * ------------------------------------------------------------------ */
export function SpotlightCard({
  children, className, as: Tag = "div", ...rest
}: {
  children: ReactNode; className?: string; as?: "div" | "article" | "li" | "a";
} & React.HTMLAttributes<HTMLElement> & { href?: string; target?: string; rel?: string }) {
  const ref = useRef<HTMLElement>(null);
  const raf = useRef(0);

  function onMove(e: React.MouseEvent) {
    const el = ref.current;
    if (!el) return;
    if (raf.current) return;
    raf.current = requestAnimationFrame(() => {
      raf.current = 0;
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${e.clientX - r.left}px`);
      el.style.setProperty("--my", `${e.clientY - r.top}px`);
    });
  }

  return (
    <Tag ref={ref as React.Ref<never>} onMouseMove={onMove} className={cn("spotlight", className)} {...rest}>
      {children}
    </Tag>
  );
}

/* ------------------------------------------------------------------ *
 * CursorDot — titik kursor; saat menyentuh elemen interaktif (tombol,
 * tautan, konten yang bisa diklik) berubah jadi bintang kecil bercahaya,
 * sejalan dengan rasi bintang di tepi halaman. Cahayanya redup supaya
 * enak dipandang dan tidak menutupi teks.
 * Dimatikan otomatis di perangkat sentuh & saat reduced-motion.
 * ------------------------------------------------------------------ */
export function CursorDot({ variant = "star" }: { variant?: "star" | "petal" }) {
  const ref = useRef<HTMLDivElement>(null);
  const tailRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current;
    const canvas = tailRef.current;
    if (!el || !canvas) return;
    if (window.matchMedia("(hover: none), (max-width: 900px), (prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    document.documentElement.classList.add("has-custom-cursor");
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);
    let x = window.innerWidth / 2, y = window.innerHeight / 2, cx = x, cy = y, raf = 0;
    const trail: { x: number; y: number; t: number }[] = [];
    const loop = () => {
      cx += (x - cx) * 0.35; cy += (y - cy) * 0.35;
      el.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
      const now = performance.now();
      trail.push({ x: cx, y: cy, t: now });
      while (trail.length && now - trail[0].t > 420) trail.shift();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (trail.length > 1) {
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        for (let i = 1; i < trail.length; i++) {
          const a = trail[i - 1], b = trail[i];
          const life = 1 - (now - b.t) / 420;
          if (life <= 0) continue;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.strokeStyle = variant === "petal" ? `rgba(183, 156, 224, ${(life * 0.5).toFixed(3)})` : `rgba(232, 190, 110, ${(life * 0.55).toFixed(3)})`;
          ctx.lineWidth = 1 + life * 5;
          ctx.shadowColor = variant === "petal" ? "rgba(183, 156, 224, 0.9)" : "rgba(217, 164, 65, 0.9)";
          ctx.shadowBlur = 12 * life;
          ctx.stroke();
        }
        ctx.shadowBlur = 0;
      }
      raf = requestAnimationFrame(loop);
    };
    const move = (e: PointerEvent) => { x = e.clientX; y = e.clientY; };
    const over = (e: PointerEvent) => {
      const t = (e.target as HTMLElement)?.closest?.(
        "a,button,[data-cursor],[role='button'],input,select,textarea,summary",
      );
      el.classList.toggle("cursor-dot--star", Boolean(t));
    };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerover", over, { passive: true });
    raf = requestAnimationFrame(loop);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerover", over);
      window.removeEventListener("resize", resize);
      document.documentElement.classList.remove("has-custom-cursor");
      cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <>
    <canvas ref={tailRef} className="cursor-tail" aria-hidden="true" />
    <div ref={ref} className={`cursor-dot${variant === "petal" ? " cursor-dot--petal" : ""}`} aria-hidden="true">
      <span className="cursor-dot__glow" />
      {variant === "petal" ? (
      <svg className="cursor-dot__star cursor-dot__flower" viewBox="0 0 24 24" aria-hidden="true">
        {[0, 72, 144, 216, 288].map((deg) => (
          <path key={deg} transform={`rotate(${deg} 12 12)`}
            d="M12 12 C9.5 8 9.8 4.2 12 1.6 C14.2 4.2 14.5 8 12 12 Z"
            fill="rgba(203,174,240,.92)" />
        ))}
        <circle cx="12" cy="12" r="2.1" fill="#E3A57C" />
      </svg>
      ) : (
      <svg className="cursor-dot__star" viewBox="0 0 24 24" aria-hidden="true">
        <defs>
          <radialGradient id="cursor-star-grad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#F5E9C8" />
            <stop offset="55%" stopColor="#E8BE6E" />
            <stop offset="100%" stopColor="#D9A441" />
          </radialGradient>
        </defs>
        <path
          d="M12 1 C12.8 7.5 16.5 11.2 23 12 C16.5 12.8 12.8 16.5 12 23 C11.2 16.5 7.5 12.8 1 12 C7.5 11.2 11.2 7.5 12 1 Z"
          fill="url(#cursor-star-grad)"
        />
      </svg>
      )}
      <span className="cursor-dot__core" />
    </div>
    </>
  );
}

/* ------------------------------------------------------------------ *
 * Marquee — deretan item berjalan; berhenti saat disentuh kursor.
 * `items` digandakan supaya loop mulus (translate -50%).
 * ------------------------------------------------------------------ */
export function Marquee({
  children, duration = 38, className,
}: { children: ReactNode; duration?: number; className?: string }) {
  return (
    <div className={cn("marquee", className)} style={{ ["--marquee-dur" as string]: `${duration}s` }}>
      <div className="marquee__track">
        <div className="flex shrink-0 items-center">{children}</div>
        <div className="flex shrink-0 items-center" aria-hidden="true">{children}</div>
      </div>
      <div className="marquee__fade marquee__fade--l" aria-hidden="true" />
      <div className="marquee__fade marquee__fade--r" aria-hidden="true" />
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * CountUp — angka berhitung naik saat masuk viewport.
 *
 * PENTING: angka akhir dirender dari server (`useState(to)`), bukan 0.
 * Versi lama memulai dari 0, jadi tanpa JS — atau sebelum hidrasi selesai —
 * halaman menampilkan "0 proyek" dan itu informasi yang salah. Sekarang:
 *   - Angka yang sudah terlihat saat halaman dimuat langsung tampil final
 *     (tidak ada lompatan 7 → 0 → 7).
 *   - Hanya angka di bawah lipatan yang dianimasikan saat digulir.
 * ------------------------------------------------------------------ */
export function CountUp({
  to, duration = 1200, suffix = "", className,
}: { to: number; duration?: number; suffix?: string; className?: string }) {
  const { ref, inView } = useInView<HTMLSpanElement>(0.4);
  const [n, setN] = useState(to);
  const visibleOnMount = useRef<boolean | null>(null);
  const animated = useRef(false);

  // Catat apakah elemen sudah terlihat sejak awal, sebelum animasi apa pun.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    visibleOnMount.current = r.top < window.innerHeight && r.bottom > 0;
  }, [ref]);

  useEffect(() => {
    if (animated.current || !inView) return;
    if (visibleOnMount.current) { setN(to); return; }
    animated.current = true;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setN(to); return; }
    let raf = 0; const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);           // easeOutCubic
      setN(Math.round(to * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, to, duration]);

  return <span ref={ref} className={cn("mono-num", className)}>{n}{suffix}</span>;
}

/* ------------------------------------------------------------------ *
 * TiltCard — sedikit kemiringan 3D mengikuti kursor.
 * ------------------------------------------------------------------ */
export function TiltCard({
  children, className, max = 5, style,
}: { children: ReactNode; className?: string; max?: number; style?: CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null);
  function onMove(e: React.MouseEvent) {
    const el = ref.current; if (!el) return;
    if (window.matchMedia("(hover: none)").matches) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `perspective(900px) rotateY(${px * max}deg) rotateX(${-py * max}deg) translateZ(0)`;
  }
  function onLeave() {
    const el = ref.current; if (!el) return;
    el.style.transform = "perspective(900px) rotateY(0) rotateX(0)";
  }
  return (
    <div
      ref={ref} onMouseMove={onMove} onMouseLeave={onLeave} style={style}
      className={cn("transition-transform duration-300 [transition-timing-function:var(--ease-out)] [transform-style:preserve-3d]", className)}
    >
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * SkillBar — bilah keahlian yang tumbuh saat terlihat.
 * ------------------------------------------------------------------ */
export function SkillBar({ value = 1, delay = 0 }: { value?: number; delay?: number }) {
  const { ref, inView } = useInView<HTMLDivElement>(0.3);
  return (
    <div ref={ref} className={cn("skill-bar", inView && "is-visible")}>
      <i style={{ transform: inView ? `scaleX(${value})` : undefined, transitionDelay: `${delay}ms` }} />
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * useScrollY — nilai gulir yang di-throttle lewat rAF.
 * Dipakai beberapa komponen; tidak ada listener per-elemen.
 * ------------------------------------------------------------------ */
export function useScrollY() {
  const [y, setY] = useState(0);
  useEffect(() => {
    let raf = 0;
    const update = () => { raf = 0; setY(window.scrollY); };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); if (raf) cancelAnimationFrame(raf); };
  }, []);
  return y;
}

/* ------------------------------------------------------------------ *
 * Parallax — elemen bergeser lebih lambat/cepat dari gulir.
 * `speed` positif = tertinggal (terasa jauh), negatif = mendahului.
 * Ditulis ke transform via CSS var supaya tetap di compositor.
 * ------------------------------------------------------------------ */
export function Parallax({
  children, speed = 0.12, className,
}: { children: ReactNode; speed?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const center = r.top + r.height / 2 - window.innerHeight / 2;
      el.style.transform = `translate3d(0, ${(-center * speed).toFixed(2)}px, 0)`;
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [speed]);
  return <div ref={ref} className={cn("will-change-transform", className)}>{children}</div>;
}

/* ------------------------------------------------------------------ *
 * TextReveal — judul muncul kata demi kata. Sekarang di atas `motion`.
 *
 * PELAJARAN PENTING (bug nyata): versi pertama memakai `overflow:hidden`
 * pada pembungkus kata. Kalau animasinya tidak pernah jalan — JS gagal,
 * React belum hydrate, atau observer tidak menyala — teks TERTUTUP
 * SELAMANYA dan halaman tampak kosong. Dua kesalahan yang diperbaiki:
 *   1. Teks SELALU terlihat tanpa JS (state tersembunyi hanya via .js).
 *   2. Ada pengaman waktu: apa pun yang terjadi, teks muncul <= 1,8 dtk.
 * `overflow:clip` + ruang ekstra di bawah supaya ekor huruf (p, y, g)
 * tidak terpotong — penyebab "Proof, not promises" terlihat terpangkas.
 *
 * Mekanisme motion-nya sama seperti `Reveal`: tiap kata me-render dengan
 * `initial={false}` tanpa inline style, jadi SSR HTML tidak mengandung
 * `opacity:0`; CSS `.js .word-inner` (translateY 115%) adalah state awal,
 * dan `motion` menganimasikan tiap kata ke y:0 dengan jeda per kata.
 * Hanya `transform` yang dianimasikan. Atribut `data-reveal` dipertahankan:
 * CSS `.js .word-mask[data-reveal="on"] .word-inner` tetap ada sebagai
 * jaring pengaman — kalau `motion` entah kenapa tidak menulis inline
 * style, stylesheet sendiri yang menampilkan kata.
 * ------------------------------------------------------------------ */
export function TextReveal({
  text, children, className, delay = 0, stagger = 55, as: Tag = "span", eager = false,
}: {
  text?: string; children?: ReactNode; className?: string;
  delay?: number; stagger?: number;
  as?: "span" | "h1" | "h2" | "p" | "div";
  /** Judul hero (kandidat LCP): animasi CSS murni mulai paint pertama,
      tidak menunggu hidrasi JS. */
  eager?: boolean;
}) {
  const ref = useRef<HTMLElement>(null);
  const inView = useMotionInView(ref, {
    once: true,
    margin: "0px 0px -4% 0px",
    amount: 0.1,
  });
  const reduce = useReducedMotion();
  const [timedOut, setTimedOut] = useState(false);

  // Pengaman: kalau observer tak pernah menyala, tetap tampilkan.
  useEffect(() => {
    const safety = window.setTimeout(() => setTimedOut(true), 1800);
    return () => window.clearTimeout(safety);
  }, []);

  const on = eager || inView || timedOut || reduce === true;

  const content = text ?? children;
  const words = typeof content === "string" ? content.split(" ") : null;
  const Component = Tag as unknown as React.ElementType;

  // Konten non-teks: tidak perlu animasi per kata, cukup tampil.
  if (!words) {
    return <Component ref={ref as React.Ref<never>} className={className}>{content}</Component>;
  }

  return (
    <Component ref={ref as React.Ref<never>} className={className}>
      {words.map((w, i) => (
        <Fragment key={`${w}-${i}`}>
          <span
            className="word-mask"
            data-reveal={on ? "on" : "off"}
            data-eager={eager || undefined}
          >
            <motion.span
              className="word-inner"
              style={eager ? { animationDelay: `${(delay + i * stagger) / 1000}s` } : undefined}
              initial={false}
              animate={on ? { y: 0 } : undefined}
              transition={{
                duration: reduce ? 0 : 0.6,
                ease: MOTION_EASE,
                delay: (delay + i * stagger) / 1000,
              }}
            >
              {w}
            </motion.span>
          </span>
          {/* Spasi ditaruh DI LUAR mask, sebagai simpul teks biasa. Dulu spasi
              ada di dalam `.word-gap` (inline-block selebar .28em), dan browser
              tidak menghitungnya sebagai spasi saat teks disalin atau dibaca —
              nama jadi "IbnuHambalAlBantaniRch". */}
          {i < words.length - 1 && " "}
        </Fragment>
      ))}
    </Component>
  );
}

/* ------------------------------------------------------------------ *
 * StickyStack — daftar kartu yang menumpuk saat digulir (sticky pin).
 * Anak-anaknya diberi `top` bertingkat supaya terlihat seperti tumpukan.
 * ------------------------------------------------------------------ */
export function StickyStack({
  children, className, offset = 96, step = 18,
}: { children: ReactNode[]; className?: string; offset?: number; step?: number }) {
  return (
    <div className={cn("relative", className)}>
      {children.map((child, i) => (
        <div
          key={i}
          className="sticky"
          style={{ top: `${offset + i * step}px` }}
        >
          {child}
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * ScrollTicker — garis kata berjalan yang kecepatannya ikut gulir.
 * Memberi "napas" pada halaman tanpa animasi yang mengganggu.
 * ------------------------------------------------------------------ */
export function ScrollTicker({
  children, className, baseSpeed = 0.4,
}: { children: ReactNode; className?: string; baseSpeed?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const y = useScrollY();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.style.transform = `translate3d(${(-y * baseSpeed).toFixed(1)}px, 0, 0)`;
  }, [y, baseSpeed]);
  return (
    <div ref={ref} className={cn("will-change-transform", className)} aria-hidden="true">
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * ScrollSweep — pita yang MENYAPU: masuk dari kiri saat bagiannya
 * muncul, lalu melaju ke kanan seiring gulir (bukan loop, bukan ikut
 * gulir linier). Progres gulir dipetakan ke satu kali lintasan penuh.
 *
 * Dua hal yang membuatnya enak dilihat:
 *  1. Isi digandakan beberapa kali (di pemanggil) sehingga LEBIH lebar
 *     dari layar. Dengan begitu, selama pita terlihat, layar selalu
 *     tertutup isi — tidak pernah ada celah kosong di tengah.
 *  2. Ada MARGIN ekstra (`--sweep-margin`, kelipatan tinggi layar) di
 *     luar pandangan. Progres baru mulai/habis di luar margin itu, jadi
 *     fase "pita masih di luar layar" terjadi saat bagiannya memang
 *     belum/kembali tak terlihat. Tanpa margin ini, pita melintas
 *     terlalu cepat dan sisi kosongnya terlihat lama.
 * ------------------------------------------------------------------ */
export function ScrollSweep({
  children, className, margin = 0,
}: { children: ReactNode; className?: string; margin?: number }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const inner = innerRef.current;
    if (!wrap || !inner) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;

    const update = () => {
      raf = 0;
      const row = inner.firstElementChild as HTMLElement | null;
      const W = row ? row.scrollWidth : inner.scrollWidth;
      const vw = window.innerWidth;

      if (reduce) {
        // Tanpa gerak: tahan di posisi yang menutup layar penuh.
        inner.style.transform = "translate3d(0,0,0)";
        return;
      }

      const r = wrap.getBoundingClientRect();
      const vh = window.innerHeight;
      const E = vh * margin;
      const total = vh + r.height + 2 * E;
      // p=0 saat pita masih E di bawah layar, p=1 saat sudah E di atasnya.
      const p = total > 0 ? Math.max(0, Math.min(1, (vh + E - r.top) / total)) : 0;

      // Tepi kanan tepat di tepi kiri layar (masuk) → tepi kiri tepat di
      // tepi kanan layar (keluar).
      const from = -W;
      const to = vw;
      const x = from + (to - from) * p;
      inner.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
    };

    update();
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [margin]);

  return (
    <div ref={wrapRef} className={cn("overflow-hidden", className)} aria-hidden="true">
      <div ref={innerRef} className="will-change-transform">{children}</div>
    </div>
  );
}

export { useInView };
