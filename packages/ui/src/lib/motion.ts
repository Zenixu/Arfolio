/**
 * Konstanta gerak bersama — SATU sumber kebenaran untuk semua animasi
 * berbasis `motion` (lihat docs/05-ANIMATION-GUIDE.md).
 *
 * Budget docs/05: micro 120–180ms, transisi 200–300ms, reveal 400–600ms,
 * tidak ada yang > 800ms. Easing masuk: cubic-bezier(0.22, 1, 0.36, 1).
 * Hanya `transform` + `opacity` yang dianimasikan — tidak ada width/height/
 * top/left, tidak ada filter (blur), tidak ada layout shift.
 */
export const MOTION_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/** Durasi reveal (detik) — 550ms, di tengah rentang 400–600ms. */
export const REVEAL_DURATION = 0.55;

/** Durasi transisi antar-halaman (detik) — 250ms, ujung atas rentang transisi. */
export const PAGE_TRANSITION_DURATION = 0.25;

/** Jeda antar-item dalam stagger (milidetik) — 55–80ms sesuai docs/05. */
export const STAGGER_MS = 70;
