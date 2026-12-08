import type * as ThreeNS from "three";

/**
 * Pembantu tekstur canvas untuk elemen 3D (SkillGlobe3D, Ouroboros3D).
 * Semua tekstur digambar di canvas supaya tidak ada aset tambahan:
 * cahaya radial, bintang bersinar, titik lembut, dan chip logo.
 */

export function canvasTexture(
  THREE: typeof ThreeNS,
  size: number,
  draw: (ctx: CanvasRenderingContext2D, size: number) => void,
) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Cahaya radial emas redup (di belakang inti). */
export function glowTexture(THREE: typeof ThreeNS) {
  return canvasTexture(THREE, 256, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, "rgba(217,164,65,0.55)");
    g.addColorStop(0.45, "rgba(217,164,65,0.18)");
    g.addColorStop(1, "rgba(217,164,65,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
}

/** Bintang 4 titik bersinar (inti globe / aksen). */
export function starTexture(THREE: typeof ThreeNS) {
  return canvasTexture(THREE, 256, (ctx, s) => {
    const c = s / 2, r = s * 0.46, w = s * 0.055;
    const g = ctx.createRadialGradient(c, c, 0, c, c, r);
    g.addColorStop(0, "#F5E9C8");
    g.addColorStop(0.55, "#E8BE6E");
    g.addColorStop(1, "rgba(217,164,65,0.10)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(c, c - r);
    ctx.quadraticCurveTo(c + w, c - w, c + r, c);
    ctx.quadraticCurveTo(c + w, c + w, c, c + r);
    ctx.quadraticCurveTo(c - w, c + w, c - r, c);
    ctx.quadraticCurveTo(c - w, c - w, c, c - r);
    ctx.fill();
  });
}

/** Titik lembut untuk bintang latar & satelit. */
export function dotTexture(THREE: typeof ThreeNS) {
  return canvasTexture(THREE, 64, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, "rgba(245,233,200,1)");
    g.addColorStop(0.4, "rgba(232,217,176,0.55)");
    g.addColorStop(1, "rgba(232,217,176,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
}

async function loadImage(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error(`load ${src}`));
    img.src = src;
  });
  return img;
}

/** Chip logo: lingkaran gelap berbingkai emas + logo asli dari /public/logos. */
export async function chipTexture(
  THREE: typeof ThreeNS,
  item: { name: string; slug: string },
) {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const mid = size / 2;
  ctx.beginPath();
  ctx.arc(mid, mid, mid - 4, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(18,20,30,0.94)";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(217,164,65,0.55)";
  ctx.stroke();
  try {
    const res = await fetch(`/logos/${item.slug}.svg`);
    if (!res.ok) throw new Error(String(res.status));
    let svg = await res.text();
    // Beri ukuran intrinsik supaya rasterisasi SVG tajam & konsisten.
    svg = svg.replace("<svg ", '<svg width="256" height="256" ');
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    try {
      const img = await loadImage(url);
      const logo = size * 0.54;
      ctx.drawImage(img, mid - logo / 2, mid - logo / 2, logo, logo);
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    ctx.fillStyle = "#E8BE6E";
    ctx.font = `700 ${size * 0.4}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(item.name.charAt(0), mid, mid + 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Chip inti: lingkaran gelap berbingkai emas + gambar mark di tengah. */
export async function markTexture(THREE: typeof ThreeNS, src: string) {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const mid = size / 2;
  ctx.beginPath();
  ctx.arc(mid, mid, mid - 4, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(18,20,30,0.95)";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(217,164,65,0.65)";
  ctx.stroke();
  const img = await loadImage(src);
  const inner = size * 0.72;
  ctx.save();
  ctx.beginPath();
  ctx.arc(mid, mid, inner / 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(img, mid - inner / 2, mid - inner / 2, inner, inner);
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/* ---------------- tema terang/gelap untuk adegan 3D ----------------
 * Emas pucat (#D9A441) yang menyala di latar gelap jadi nyaris hilang
 * di latar terang (#F5F3ED). Di mode terang garis memakai perunggu
 * lebih tua dengan opacity lebih tinggi, sprite cahaya diberi tint
 * lebih dalam, dan bintang latar digelapkan. */

export type SceneTheme = "dark" | "light";

export const SCENE_PALETTE = {
  dark: {
    line: 0xd9a441, // emas garis
    spriteTint: 0xffffff,
    starPoints: 0xe8d9b0,
  },
  light: {
    line: 0x8a6420, // perunggu tua — kontras di krem terang
    spriteTint: 0xb98a3e,
    starPoints: 0x9a7b3a,
  },
} as const;

export function currentSceneTheme(): SceneTheme {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

/** Panggil apply sekarang + setiap kali data-theme di <html> berubah. */
export function watchSceneTheme(apply: (theme: SceneTheme) => void): () => void {
  apply(currentSceneTheme());
  const mo = new MutationObserver(() => apply(currentSceneTheme()));
  mo.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  return () => mo.disconnect();
}

interface ThemedEntry {
  set: (theme: SceneTheme) => void;
}

/** Kumpulkan penyesuaian tema, lalu terapkan sekaligus. */
export function themedMaterials() {
  const entries: ThemedEntry[] = [];
  return {
    /** Material bergaris (LineBasic/LineDashed/Points): warna + opacity per tema. */
    line(
      mat: { color: ThreeNS.Color; opacity: number },
      darkOpacity: number,
      lightOpacity: number,
      kind: "line" | "starPoints" = "line",
    ) {
      entries.push({
        set: (t) => {
          mat.color.setHex(SCENE_PALETTE[t][kind]);
          mat.opacity = t === "light" ? lightOpacity : darkOpacity;
        },
      });
    },
    /** Sprite cahaya/bintang: tint pengali tekstur per tema. */
    sprite(mat: { color: ThreeNS.Color }) {
      entries.push({
        set: (t) => mat.color.setHex(SCENE_PALETTE[t].spriteTint),
      });
    },
    /** Uniform shader wireframe globe. */
    wire(uniforms: {
      uColor: { value: ThreeNS.Color };
      uOpacity: { value: number };
    }, darkOpacity: number, lightOpacity: number) {
      entries.push({
        set: (t) => {
          uniforms.uColor.value.setHex(SCENE_PALETTE[t].line);
          uniforms.uOpacity.value = t === "light" ? lightOpacity : darkOpacity;
        },
      });
    },
    apply(theme: SceneTheme) {
      entries.forEach((e) => e.set(theme));
    },
  };
}
