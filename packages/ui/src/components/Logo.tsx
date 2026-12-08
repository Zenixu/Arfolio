import { cn } from "../lib/cn";

type MarkProps = { size?: number; className?: string };

/**
 * Sumber mark lewat endpoint optimizer gambar Next (`/_next/image`),
 * supaya browser menerima ukuran yang pas (mark 256px untuk tampilan
 * 28-56px membuang ~30 KiB — temuan PageSpeed 8 Des 2026) tanpa perlu
 * komponen `next/image` yang menambah JS klien.
 */
const OPT_WIDTHS = [32, 48, 64, 96, 128, 256, 384, 640];
function optSrc(src: string, size: number) {
  const pick = (target: number) =>
    OPT_WIDTHS.find((w) => w >= target) ?? 640;
  const url = (w: number) =>
    `/_next/image?url=${encodeURIComponent(src)}&w=${w}&q=75`;
  return {
    src: url(pick(size)),
    srcSet: `${url(pick(size))} 1x, ${url(pick(size * 2))} 2x`,
  };
}

/**
 * ── Lambang aruthtale ───────────────────────────────────────────────────────
 *
 * SATU berkas saja: `aruthtale-mark.webp` — lambang utama brand (arch emas
 * ganda + monogram "A" ivory + bunga, 4 bintang di poros) di atas lempeng navy
 * bundar. Karena lambangnya sudah punya lempeng(latar) sendiri, ia terbaca
 * jelas di tema gelap MAUPUN terang tanpa perlu dua varian gambar.
 *
 * (Dulu ada dua berkas — `-ivory` & `-indigo` — yang ditumpuk lalu ditukar
 * lewat CSS `[data-theme]`. Salah satu berkasnya bahkan tidak pernah ikut
 * ter-build, sehingga di tema gelap lambangnya kosong. Satu berkas
 * menyelesaikan keduanya sekaligus.)
 *
 * WebP, bukan PNG: 512×512 PNG seberat 221 KB; WebP 256×256 cuma 29 KB.
 * Ukuran render terbesar adalah 260 px (watermark 6 % opacity) dan 56 px
 * (kartu profil), jadi 256 px sudah menutup layar 3× pada 56 px.
 */
export function AruthtaleMark({ size = 28, className }: MarkProps) {
  return (
    <span
      className={cn("brand-mark shrink-0", className)}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img {...optSrc("/logos/aruthtale-mark.webp", size)} alt="" width={size} height={size} />
    </span>
  );
}

/**
 * ── Lambang Rchibnu ─────────────────────────────────────────────────────────
 *
 * Monogram serif “IR” menyatu + lotus lavender di atas lempeng navy
 * bundar bering emas ganda (8 Des 2026, turunan polos dari emblem
 * mewah pemilik brand; versi penuhnya untuk tampilan besar). Satu
 * keluarga dengan lambang aruthtale, terbaca di tema gelap maupun
 * terang. WebP 256×256 transparan (18 KB).
 */
export function RchibnuMark({ size = 28, className }: MarkProps) {
  return (
    <span
      className={cn("brand-mark brand-mark--framed shrink-0", className)}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img {...optSrc("/logos/rchibnu-mark.webp", size)} alt="" width={size} height={size} />
    </span>
  );
}

/** Lambang sesuai situs — dipakai Navbar/Footer agar tidak salah pasang. */
export function Mark({ site, size = 28, className }: { site: "showcase" | "profile"; size?: number; className?: string }) {
  return site === "profile"
    ? <RchibnuMark size={size} className={className} />
    : <AruthtaleMark size={size} className={className} />;
}
