"use client";

import { cn } from "../lib/cn";
import { TechIcon, hasTechIcon } from "./TechIcon";

/**
 * WisteriaTree — keahlian sebagai pohon wisteria (pengganti globe 3D
 * setelah profil beralih tema taman wisteria, 2026-12-17).
 *
 * Logo teknologi tidak hanya di ujung untaian: tiap tangkai membawa
 * tiga medali di sepanjang batangnya (kecil di atas, membesar ke ujung)
 * supaya pohonnya lebat tanpa tabrakan. Ayunan daun/tangkai sedang:
 * rotasi kecil dan lambat dari titik gantung, membesar sedikit saat
 * disentuh. DOM + CSS saja, tanpa Three.js — ringan dan tajam.
 */

const PREFERRED = [
  "TypeScript", "React 19", "Next.js", "Tailwind CSS v4", "Node.js",
  "Laravel 12", "PostgreSQL", "Supabase", "Git", "Figma",
  "JavaScript", "GitHub",
];
const MAX = 21;
const STRANDS = 7;

/* Panjang tangkai (px) dan posisi medali di sepanjangnya. */
const LENGTHS = [430, 360, 470, 390, 455, 350, 420];
const DEPTHS = [0.34, 0.66, 1];
const SIZES = [38, 46, 54];

function pickFeatured(groups: { name: string; items: string[] }[]): string[] {
  const all = groups.flatMap((g) => g.items);
  const names = PREFERRED.filter((n) => all.includes(n));
  for (const n of all) {
    if (names.length >= MAX) break;
    if (!names.includes(n) && hasTechIcon(n)) names.push(n);
  }
  return names.slice(0, MAX);
}

export function WisteriaTree({
  groups,
  href = "/skills",
  className,
}: {
  groups: { name: string; items: string[] }[];
  href?: string;
  className?: string;
}) {
  const featured = pickFeatured(groups);
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  const strands = Array.from({ length: STRANDS }, (_, i) =>
    featured.filter((_, j) => j % STRANDS === i),
  );

  return (
    <div className={cn("globe-wrap", className)}>
      <div
        className="wisteria-tree"
        role="img"
        aria-label={`Pohon wisteria berisi logo ${featured.join(", ")}.`}
      >
        {/* Kanopi: cabang dan gugus bunga di atas */}
        <svg className="wisteria-tree__canopy" viewBox="0 0 1200 130" preserveAspectRatio="none" aria-hidden="true">
          <path d="M-20 26 C 240 66, 420 10, 640 40 S 1020 70, 1220 22" fill="none" stroke="#4A3A63" strokeWidth="7" strokeLinecap="round" />
          <path d="M-20 52 C 300 92, 560 34, 820 62 S 1100 88, 1220 48" fill="none" stroke="#3A2D52" strokeWidth="5" strokeLinecap="round" />
          {Array.from({ length: 46 }, (_, i) => {
            const x = (i * 173) % 1200;
            const y = 18 + ((i * 37) % 78);
            const r = 7 + ((i * 13) % 12);
            return (
              <ellipse key={i} cx={x} cy={y} rx={r} ry={r * 1.5}
                fill={i % 3 === 0 ? "rgba(203,174,240,.5)" : "rgba(183,156,224,.38)"} />
            );
          })}
        </svg>

        {strands.map((items, i) => (
          <div
            key={i}
            className="wisteria-strand"
            style={{
              left: `${7 + i * (86 / (STRANDS - 1))}%`,
              height: LENGTHS[i],
              animationDelay: `${-i * 1.7}s`,
              animationDuration: `${7 + (i % 3) * 1.6}s`,
            }}
          >
            <span className="wisteria-strand__stem" aria-hidden="true" />
            {/* Kelopak kecil di sepanjang tangkai */}
            {[0.14, 0.5, 0.82].map((d) => (
              <span key={d} className="wisteria-strand__bud" style={{ top: `${d * 100}%` }} aria-hidden="true" />
            ))}
            {items.map((name, j) => (
              <span
                key={name}
                className="wisteria-medal"
                style={{
                  top: `${DEPTHS[j] * 100}%`,
                  width: SIZES[j],
                  height: SIZES[j],
                }}
              >
                <TechIcon name={name} size={Math.round(SIZES[j] * 0.58)} />
                <span className="wisteria-medal__label">{name}</span>
              </span>
            ))}
          </div>
        ))}
      </div>

      <ul className="globe-pills">
        {groups.map((g) => (
          <li key={g.name}>
            <a className="globe-pill" href={href}>
              <span className="globe-pill__name">{g.name}</span>
              <span className="globe-pill__count">
                {String(g.items.length).padStart(2, "0")}
              </span>
            </a>
          </li>
        ))}
      </ul>

      <p className="globe-note">
        {featured.length} dari {total} teknologi di pohon wisteria —{" "}
        <a href={href}>lihat rincian per kategori</a>.
      </p>
    </div>
  );
}
