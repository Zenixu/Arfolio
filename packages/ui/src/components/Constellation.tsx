"use client";

import { useEffect, useId, useState } from "react";
import { cn } from "../lib/cn";

/**
 * ── Rasi bintang ────────────────────────────────────────────────────────────
 *
 * 12 rasi zodiak, satu halaman: tiap zona scroll (1/12 perjalanan halaman)
 * menyalakan satu rasi di tepi layar, di belakang konten. Garisnya digambar
 * pelan, bintangnya menyala berurutan, dan satu bintang per rasi bersinar
 * (halo + flare + denyut pelan). Tanpa nama — hanya jalurnya.
 *
 * Garisnya digambar sederhana (stylized) mengikuti bentuk umum tiap rasi,
 * bukan peta bintang astronomi yang persis. Urutan zodiak, dari Aries
 * sampai Pisces. Bintang yang bersinar adalah bintang paling terang rasi
 * itu (Hamal, Aldebaran, Pollux, Regulus, Spica, Antares, dst).
 *
 * Lapisan `ConstellationField` bersifat fixed di z-0; konten halaman harus
 * dibungkus `relative z-10` supaya rasi benar-benar di belakang teks.
 * Tanpa dependensi baru: SVG + CSS murni, satu scroll listener.
 */
type ConstellationData = {
  /** Titik bintang dalam viewBox 0–100. */
  points: [number, number][];
  /** Sisi yang dihubungkan (indeks titik). */
  edges: [number, number][];
  /** Indeks bintang yang bersinar. */
  bright: number;
};

const CONSTELLATIONS: ConstellationData[] = [
  // Aries — garis bengkok, Hamal di tikungan
  { points: [[22, 32], [46, 26], [60, 46], [76, 74]], edges: [[0, 1], [1, 2], [2, 3]], bright: 1 },
  // Taurus — wajah V + dua tanduk, Aldebaran di mata
  { points: [[24, 20], [46, 50], [24, 80], [76, 34], [82, 68]], edges: [[0, 1], [1, 2], [1, 3], [1, 4]], bright: 1 },
  // Gemini — dua garis sejajar + palang atas, Pollux
  { points: [[30, 14], [66, 20], [26, 50], [60, 56], [22, 86], [56, 90]], edges: [[0, 2], [2, 4], [1, 3], [3, 5], [0, 1]], bright: 1 },
  // Cancer — Y terbalik, simpul tengah bersinar
  { points: [[24, 24], [56, 40], [86, 28], [50, 76]], edges: [[0, 1], [2, 1], [1, 3]], bright: 1 },
  // Leo — sabit + segitiga, Regulus di dasar sabit
  { points: [[28, 22], [50, 12], [64, 30], [54, 48], [34, 44], [78, 68], [88, 48]], edges: [[0, 1], [1, 2], [2, 3], [3, 4], [3, 5], [5, 6], [6, 4]], bright: 3 },
  // Virgo — Y panjang, Spica di ujung bawah
  { points: [[22, 22], [48, 38], [74, 24], [62, 62], [56, 86]], edges: [[0, 1], [1, 2], [1, 3], [3, 4]], bright: 4 },
  // Libra — timbangan, Zubeneschamali
  { points: [[30, 30], [66, 20], [76, 56], [40, 62]], edges: [[0, 1], [1, 2], [2, 3], [3, 0]], bright: 1 },
  // Scorpius — kait + sengat, Antares di tengah badan
  { points: [[28, 12], [42, 24], [52, 40], [48, 58], [56, 74], [72, 82], [82, 72], [88, 86]], edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [5, 7]], bright: 2 },
  // Sagittarius — teko + cerat, Kaus Australis
  { points: [[28, 42], [48, 30], [68, 38], [72, 58], [52, 66], [30, 58], [88, 28]], edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [2, 6]], bright: 4 },
  // Capricornus — segitiga lebar + ekor, Deneb Algedi
  { points: [[20, 30], [50, 62], [80, 32], [88, 60]], edges: [[0, 1], [1, 2], [2, 3], [1, 3]], bright: 3 },
  // Aquarius — zigzag + kendi kecil, Sadalsuud
  { points: [[18, 28], [36, 46], [54, 28], [72, 46], [88, 30], [58, 68], [76, 68], [67, 84]], edges: [[0, 1], [1, 2], [2, 3], [3, 4], [5, 6], [6, 7], [7, 5]], bright: 2 },
  // Pisces — V panjang + simpul, Alpherg di ujung
  { points: [[15, 18], [32, 48], [48, 72], [68, 84], [80, 68], [90, 76], [84, 88], [72, 82]], edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 4]], bright: 0 },
];

/** Posisi tiap rasi di tepi layar — selang-seling kiri/kanan, tinggi beragam
 *  supaya tidak pernah dua rasi menumpuk di satu tempat. */
const SPOTS: { side: "left" | "right"; top: string }[] = [
  { side: "left", top: "16%" },
  { side: "right", top: "58%" },
  { side: "left", top: "30%" },
  { side: "right", top: "66%" },
  { side: "left", top: "20%" },
  { side: "right", top: "60%" },
  { side: "left", top: "34%" },
  { side: "right", top: "70%" },
  { side: "left", top: "14%" },
  { side: "right", top: "56%" },
  { side: "left", top: "28%" },
  { side: "right", top: "64%" },
];

function Constellation({ data, active }: { data: ConstellationData; active: boolean }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [bx, by] = data.points[data.bright];

  return (
    <svg
      viewBox="0 0 100 100"
      className={cn("constellation", active && "is-active")}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`cg-${uid}`}>
          <stop offset="0%" stopColor="#D9A441" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#D9A441" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`cs-${uid}`}>
          <stop offset="0%" stopColor="#F5E9C8" stopOpacity="0.9" />
          <stop offset="45%" stopColor="#E8BE6E" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#E8BE6E" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Cahaya lembut di belakang seluruh figur */}
      <ellipse cx="50" cy="50" rx="48" ry="48" fill={`url(#cg-${uid})`} />

      {/* Jalur: digambar satu-satu saat rasi menyala */}
      {data.edges.map(([a, b], i) => {
        const [x1, y1] = data.points[a];
        const [x2, y2] = data.points[b];
        return (
          <path
            key={i}
            className="constellation__line"
            d={`M${x1} ${y1} L${x2} ${y2}`}
            pathLength={100}
            style={{ transitionDelay: `${0.15 + i * 0.18}s` }}
          />
        );
      })}

      {/* Bintang: ukuran beragam + halo kecil di tiap titik */}
      {data.points.map(([x, y], i) => {
        const isBright = i === data.bright;
        const r = isBright ? 2.8 : i % 3 === 0 ? 2.1 : i % 3 === 1 ? 1.6 : 1.9;
        return (
          <g
            key={i}
            className="constellation__star"
            style={{ transitionDelay: `${0.5 + i * 0.12}s` }}
          >
            <circle cx={x} cy={y} r={r * 2.6} fill="#E8BE6E" opacity={0.1} />
            <circle cx={x} cy={y} r={r} fill={isBright ? "#F5E9C8" : "#E8BE6E"} />
          </g>
        );
      })}

      {/* Bintang yang bersinar: halo + flare empat arah + denyut pelan */}
      <g className="constellation__shine" transform={`translate(${bx} ${by})`}>
        <g className="constellation__pulse">
          <circle r={9} fill={`url(#cs-${uid})`} />
          <path
            d="M-8 0 H8 M0 -8 V8"
            stroke="#E8BE6E"
            strokeWidth={0.8}
            strokeLinecap="round"
            fill="none"
          />
        </g>
      </g>
    </svg>
  );
}

/**
 * Lapisan rasi untuk satu halaman: 12 rasi, satu per zona scroll.
 * Zona = 1/12 perjalanan scroll halaman; rasi yang zonanya sedang
 * dibaca menyala, yang lain meredup. Hanya tampil di layar besar
 * (di HP disembunyikan supaya teks tetap lega).
 */
export function ConstellationField() {
  const [active, setActive] = useState(0);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      setActive(Math.min(CONSTELLATIONS.length - 1, Math.floor(p * CONSTELLATIONS.length)));
    };
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div aria-hidden="true" className="constellation-field">
      {CONSTELLATIONS.map((c, i) => {
        const spot = SPOTS[i];
        return (
          <div
            key={i}
            className={cn(
              "constellation-field__slot",
              spot.side === "left" ? "is-left" : "is-right",
            )}
            style={{ top: spot.top }}
          >
            <Constellation data={c} active={i === active} />
          </div>
        );
      })}
    </div>
  );
}
