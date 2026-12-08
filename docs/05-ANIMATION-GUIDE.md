# Animation Guide — Arufolio

> Prinsip: **tipis, cepat, bermakna.** Animasi memperkuat hierarki & memberi rasa hidup — bukan menghibur diri sendiri.

## 0. Status implementasi (Fase 1 — Motion, 2026-12-07)

`motion` 15.0.1 terpasang sebagai dependency `packages/ui` (dipakai kedua
situs). Primitif berbasis `motion` tinggal di `packages/ui`:

| Primitif | File | Dipakai untuk |
|---|---|---|
| `Reveal` | `components/Reveal.tsx` | Reveal sekali saat masuk viewport (varian up/mask/left/scale/line, API sama seperti versi lama) |
| `TextReveal` | `components/Motion.tsx` | Judul muncul kata demi kata, pengaman 1,8 dtk |
| `Stagger` + `StaggerItem` | `components/MotionPrimitives.tsx` | Grid muncul berurutan (`staggerChildren` 70ms, viewport once, margin -80px) |
| `MagneticButton` | `components/MotionPrimitives.tsx` | CTA utama hero saja (transform saja, maks 10px, mati di sentuh/reduced-motion) |
| `PageTransition` | `components/MotionPrimitives.tsx` | Transisi antar-halaman via `app/template.tsx` tiap app (fade + slide 8px, 250ms) |

Yang TIDAK berubah: budget di bawah, dan pola keamanan no-JS (state
tersembunyi hanya lewat kelas `.js` dari inline script di `<head>`,
SSR HTML tidak mengandung inline `opacity:0`). Dua perubahan dari versi
lama: (1) blur (`filter`) pada reveal DIHAPUS — filter memaksa repaint
tiap frame; (2) varian `mask` tidak lagi memakai `clip-path`, melainkan
opacity + translateY 18px supaya tetap transform/opacity saja.
`StaggerItem` hanya boleh jadi anak langsung `Stagger` (di luar itu tidak
ada yang mengubah variannya ke terlihat). Yang masih CSS + Intersection-
Observer dan sengaja tidak dirombak: `CountUp`, `Marquee`, `Parallax`,
`SpotlightCard`, `TiltCard`, `ScrollProgress`, `CursorDot`, `StickyStack`,
`ScrollSweep`.

Three.js mulai dipakai 2026-12-08 (Fase 2): `SkillGlobe3D`
di bagian Keahlian profile — globe wireframe emas + logo-logo mengorbit
di dua cincin (12 utama + sisanya lebih kecil di cincin satelit),
bisa diseret & di-hover. Warna adegan 3D mengikuti tema terang/gelap
(perunggu tua di mode terang supaya garis tidak hilang di krem;
`themedMaterials`/`watchSceneTheme` di `lib/threeFx.ts`), sama seperti
rasi bintang yang punya override mode terang di tokens.css. Elemen kedua di hari yang sama: `Ouroboros3D`
di kolom kanan hero showcase — cincin armillary (cincin logo utama +
dua cincin emas tipis berpresesi + mark bercahaya) yang MENGGANTIKAN
Ouroboros CSS di posisi yang sama; versi CSS tampil duluan lalu
crossfade, dan tetap dipakai saat reduced-motion. Cincin hero memakai
proyeksi canvas 2D, BUKAN Three.js: versi Three.js membuat PageSpeed
mobile showcase jatuh ke 68-81 (chunk ~103 KiB + long task), sedangkan
canvas memberi tampilan sama dengan biaya ~3 KB. Konten hero (judul,
lede, CTA) memakai animasi CSS `eager` sejak paint pertama supaya LCP
tidak menunggu hidrasi — lede yang tertahan Reveal adalah penyebab
LCP 4,4 dtk pada pengukuran 8 Des 2026.
Guardrail-nya wajib untuk elemen 3D berikutnya:
three dimuat DINAMIS hanya saat bagian mendekati viewport (tidak masuk
First Load JS), render berhenti saat di luar layar/tab tersembunyi,
`prefers-reduced-motion` mematikan putaran otomatis, DPR maks 2, dan
panggung berukuran tetap supaya tidak ada lompatan layout.

Biaya terukur (build 2026-12-07, First Load JS): `/` showcase 120 → 162 kB
(+42 kB), `/` profile 121 → 162 kB (+41 kB), shared tetap 103 kB.

## 1. Aturan Dasar (Motion Budget)

- **Durasi:** micro `120–180ms`, transisi `200–300ms`, reveal `400–600ms`. Tidak ada yang > 800ms.
- **Easing:** masuk pakai `cubic-bezier(0.22, 1, 0.36, 1)` (ease-out ekspresif); keluar lebih cepat.
- **Jarak:** reveal geser maks. `12–24px` — jangan lempar elemen dari jauh.
- **Satu hal sekaligus:** jangan animasikan > 2 properti per elemen.
- **Hormati preferensi:** `@media (prefers-reduced-motion: reduce)` → matikan transform/auto-play, sisakan fade.
- **Jangan animasikan:** layout shift besar, scroll-jacking, autoplay video berkuat.
- **Target performa:** animasikan hanya `transform` & `opacity` (compositor-friendly).

## 2. Katalog Animasi (yang akan dipakai)

| # | Nama | Di mana | Detail |
|---|---|---|---|
| A1 | **Fade-up reveal** | Section, kartu | opacity 0→1 + translateY 16px→0, stagger 60ms |
| A2 | **Staggered list** | Grid proyek, sertifikat | Muncul berurutan saat masuk viewport — terpasang (`Stagger`/`StaggerItem`) |
| A3 | **Hover lift** | ProjectCard | translateY -4px + border aksen + shadow |
| A4 | **Marquee** | Baris skill/logo | Loop horizontal mulus, pause saat hover |
| A5 | **Magnetic button** | CTA utama | Tombol sedikit mengikuti kursor — terpasang (`MagneticButton`, hero saja) |
| A6 | **Text mask reveal** | Headline hero | Teks muncul dari balik mask (opacity + translateY; tanpa clip-path sejak Fase 1) |
| A7 | **Blur-in image** | Thumbnail proyek | placeholder blur → tajam saat load |
| A8 | **Underline sweep** | Link nav | Garis bawah menyapu dari kiri |
| A9 | **Number count-up** | Statistik (commit, proyek) | Angka naik saat terlihat |
| A10 | **Cursor glow** | Latar hero | Gradien aksen mengikuti kursor (halus) |
| A11 | **Page transition** | Antar halaman | Fade + slide 8px, 250ms — terpasang (`PageTransition` via `template.tsx`) |
| A12 | **Scroll progress** | Atas halaman | Garis tipis progres scroll |

> Mulai dari **A1–A5 + A11** (MVP). Sisanya masuk V1. Jangan pakai semuanya sekaligus.

## 3. Implementasi Teknis (status Fase 1)

- **CSS-first** untuk micro-interaction (hover, underline) — `transition`, `@keyframes`.
- **`motion` 15.0.1** untuk reveal, stagger, magnetic button, page transition.
  Primitifnya di `packages/ui` (`Reveal`, `TextReveal`, `Stagger`/
  `StaggerItem`, `MagneticButton`, `PageTransition`).
- **JANGAN meniru contoh `initial={{ opacity: 0 }}` di bawah ini** — contoh
  itu pola umum `motion`, tapi di repo ini DILARANG: ia menulis inline
  `opacity:0` ke SSR HTML dan merusak jaminan no-JS. Pola repo ini:
  state tersembunyi dari CSS `.js .reveal` (tokens.css), komponen
  me-render `initial={false}` tanpa inline style, lalu `motion`
  menganimasikan dari nilai computed ke terlihat. Lihat komentar di
  `packages/ui/src/components/Reveal.tsx`.
- **`lenis`** (opsional) untuk smooth scroll halus — jangan berlebihan.
  Saat ini TIDAK dipakai (tidak ada scroll-jacking).
- **View Transitions API** (opsional) untuk page transition native —
  tidak dipakai; transisi halaman memakai `AnimatePresence` + `template.tsx`.

Contoh reveal (pola UMUM — jangan disalin mentah ke repo ini, lihat
peringatan di atas):
```tsx
<motion.div
  initial={{ opacity: 0, y: 16 }}
  whileInView={{ opacity: 1, y: 0 }}
  viewport={{ once: true, margin: "-80px" }}
  transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
/>
```

## 4. Referensi Animasi (untuk diambil inspirasinya)

> Catatan: ini tautan **inspirasi** — tiru *prinsip geraknya*, bukan menjiplak aset/kode berlisensi. Untuk kode siap pakai, lihat bagian 5.

### Galeri inspirasi
- **Dribbble — "portfolio web animation"**: https://dribbble.com/tags/web-animation — referensi visual micro-interaction & reveal.
- **Dribbble — "scroll animation"**: https://dribbble.com/tags/scroll-animation — ide reveal & parallax tipis.
- **Dribbble — "hover effect"**: https://dribbble.com/tags/hover-effect — ide A3/A5/A8.
- **Awwwards — Portfolio**: https://www.awwwards.com/websites/portfolio/ — contoh eksekusi kelas atas.
- **Awwwards — Collections (Animation)**: https://www.awwwards.com/websites/animation/ — pola motion premium.
- **Godly (godly.website)** — situs dengan motion berkelas.
- **Landbook (land-book.com)** — inspirasi landing page & sectioning.
- **Mobbin (mobbin.com)** — pola UI/motion mobile & web.
- **Codrops (tympanus.net/codrops)** — demo & tutorial motion tingkat lanjut (mis. page transition, WebGL ringan).

### Situs referensi langsung (pola motion)
- **brittanychiang.com** — scroll reveal halus, sidebar, tidak berlebihan.
- **bruno-simon.com** — contoh ambisi 3D (jangan ditiru di MVP).
- **rauno.me** — micro-interaction & craft detail (Rauno Freiberg).
- **emilkowalski.com** — prinsip animasi & kurva easing yang benar.

## 5. Library Siap Pakai (kode)

| Library | Fungsi | Cocok untuk |
|---|---|---|
| **motion** (Framer Motion) | Reveal, stagger, layout, page transition | React/Next utama |
| **GSAP** + ScrollTrigger | Timeline kompleks, scroll-linked | A12, animasi lanjutan |
| **Lenis** | Smooth scroll | Rasa halus global |
| **AutoAnimate** | Animasi list otomatis | Filter proyek |
| **View Transitions API** | Transisi halaman native | A11 (progressive) |
| **@formkit/auto-animate** | Sama seperti AutoAnimate | — |
| **Animista** (animista.net) | Copy-paste keyframes CSS | Micro-interaction cepat |
| **Hover.dev** | Komponen hover siap pakai | A3/A5/A8 |
| **Magic UI** (magicui.design) | Komponen animasi React | Marquee, blur, dsb |
| **Aceternity UI** (ui.aceternity.com) | Komponen efek (glow, beam) | Aksen hero |
| **React Bits** (reactbits.dev) | Koleksi animasi React | Inspirasi & siap pakai |

## 6. Checklist Motion (per komponen)

- [ ] Durasi dalam rentang yang ditentukan.
- [ ] Hanya `transform`/`opacity` yang dianimasikan.
- [ ] Ada fallback `prefers-reduced-motion`.
- [ ] Tidak memblokir interaksi / tidak menyebabkan layout shift.
- [ ] Terasa halus di perangkat low-end (uji throttle 4× CPU).
