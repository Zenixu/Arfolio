"use client";

import { useEffect, useRef, useState } from "react";
import type { Project } from "@arufolio/data";
import { cn } from "../lib/cn";

/**
 * ── SpaceCorridor ───────────────────────────────────────────────────────────
 *
 * "Karya terpilih" sebagai KORIDOR STASIUN LUAR ANGKASA first-person.
 *
 * Pengunjung berjalan perlahan menyusuri koridor melengkung (scroll / drag /
 * tombol / keyboard), panel hologram proyek melayang di dinding kiri-kanan.
 * Klik panel → kamera glide fokus mendekat (±0,95 dtk); klik lagi atau
 * tombol "Buka detail" → halaman /work/[slug]. Esc / scroll / drag melepas
 * fokus. Toggle "List" menampilkan grid biasa (fallback + aksesibilitas).
 *
 * Catatan teknis penting (syarat performa Zennn tetap berlaku):
 *  - three.js diimpor DINAMIS di dalam effect dan hanya saat bagian ini
 *    mendekati viewport (IntersectionObserver) — tidak masuk First Load JS.
 *  - Konten tidak pernah disembunyikan animasi: daftar proyek dirender
 *    server-side dan tetap tampil sampai koridor benar-benar siap; kalau
 *    WebGL gagal, daftar itu yang dipakai. prefers-reduced-motion membuka
 *    List view tanpa gerak otomatis.
 *  - DPR dibatasi 1,75; render berhenti saat tab tersembunyi / di luar
 *    viewport; geometri & material dipakai ulang (instancing strip lampu).
 *  - Roda mouse hanya "ditangkap" saat koridor masih bisa bergerak; di
 *    ujung koridor scroll halaman lanjut seperti biasa (tidak ada jebakan).
 */

const R = 16; // jari-jari garis tengah koridor
const HALF_W = 3.0; // setengah lebar koridor
const HEIGHT = 4.8;
const CAM_H = 1.78;
const SPACING = 0.4; // jarak sudut antar panel (rad)
const MARGIN = 0.36; // ruang jalan sebelum panel pertama / sesudah terakhir

type PanelSide = 1 | -1; // +1 dinding luar, -1 dinding dalam

function panelAngle(i: number) {
  return i * SPACING;
}
function panelSide(i: number): PanelSide {
  return i % 2 === 0 ? 1 : -1;
}
function polar(a: number, r: number, y: number) {
  return { x: Math.sin(a) * r, y, z: Math.cos(a) * r };
}
function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}
function smoothstep(t: number) {
  return t * t * (3 - 2 * t);
}

/* ── Tekstur panel hologram: thumbnail + judul + ringkasan + tag ── */
function makePanelTexture(
  THREE: typeof import("three"),
  p: Project,
  index: number,
  total: number,
) {
  const W = 1024;
  const H = 640;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const draw = (img: HTMLImageElement | null) => {
    // Latar hologram
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "rgba(8,18,30,0.96)");
    bg.addColorStop(1, "rgba(4,8,16,0.96)");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Thumbnail proyek (atau gradien + inisial bila gambar gagal)
    const imgH = 348;
    if (img) {
      const scale = Math.max(W / img.width, imgH / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, imgH);
      ctx.clip();
      ctx.drawImage(img, (W - dw) / 2, (imgH - dh) / 2, dw, dh);
      ctx.restore();
      const fade = ctx.createLinearGradient(0, imgH - 90, 0, imgH);
      fade.addColorStop(0, "rgba(4,8,16,0)");
      fade.addColorStop(1, "rgba(4,8,16,0.9)");
      ctx.fillStyle = fade;
      ctx.fillRect(0, imgH - 90, W, 90);
    } else {
      const g = ctx.createLinearGradient(0, 0, W, imgH);
      g.addColorStop(0, "#12324a");
      g.addColorStop(1, "#0a1626");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, imgH);
      ctx.fillStyle = "rgba(125,211,252,0.85)";
      ctx.font = "700 190px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(p.title.slice(0, 1), W / 2, imgH / 2 + 68);
      ctx.textAlign = "left";
    }

    // Nomor + kategori
    ctx.fillStyle = "#7dd3fc";
    ctx.font = "600 30px ui-monospace, monospace";
    ctx.fillText(
      `${String(index + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`,
      44,
      imgH + 52,
    );
    ctx.fillStyle = "rgba(201,160,99,0.95)";
    ctx.textAlign = "right";
    ctx.fillText((p.category || "project").toUpperCase(), W - 44, imgH + 52);
    ctx.textAlign = "left";

    // Judul
    ctx.fillStyle = "#f4f7fb";
    ctx.font = "700 64px system-ui, sans-serif";
    ctx.fillText(p.title, 44, imgH + 128, W - 88);

    // Ringkasan (maks 2 baris)
    ctx.fillStyle = "rgba(203,220,240,0.88)";
    ctx.font = "400 31px system-ui, sans-serif";
    const words = (p.summary || "").split(/\s+/);
    const lines: string[] = [];
    let line = "";
    for (const w of words) {
      if (ctx.measureText(`${line} ${w}`).width > W - 88 && line) {
        lines.push(line);
        line = w;
        if (lines.length === 2) break;
      } else {
        line = line ? `${line} ${w}` : w;
      }
    }
    if (lines.length < 2 && line) lines.push(line);
    lines.slice(0, 2).forEach((l, i) => {
      ctx.fillText(l, 44, imgH + 182 + i * 42, W - 88);
    });

    // Tag teknologi
    ctx.fillStyle = "rgba(201,160,99,0.95)";
    ctx.font = "600 27px ui-monospace, monospace";
    ctx.fillText(p.tags.slice(0, 4).join("  ·  "), 44, H - 36, W - 88);

    // Garis pindai hologram + bingkai sudut
    ctx.fillStyle = "rgba(125,211,252,0.05)";
    for (let y = 0; y < H; y += 6) ctx.fillRect(0, y, W, 2);
    ctx.strokeStyle = "rgba(125,211,252,0.9)";
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, W - 12, H - 12);
    ctx.strokeStyle = "#c9a063";
    ctx.lineWidth = 8;
    const c = 54;
    const corners: Array<[number, number, number, number]> = [
      [6, 6, 1, 1],
      [W - 6, 6, -1, 1],
      [6, H - 6, 1, -1],
      [W - 6, H - 6, -1, -1],
    ];
    for (const [x, y, sx, sy] of corners) {
      ctx.beginPath();
      ctx.moveTo(x + sx * c, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y + sy * c);
      ctx.stroke();
    }
    tex.needsUpdate = true;
  };

  draw(null);
  if (p.thumbnail) {
    const img = new Image();
    img.onload = () => draw(img);
    img.src = p.thumbnail;
  }
  return tex;
}

/* ── Tekstur dinding logam + porthole berbintang ── */
function makeWallTexture(THREE: typeof import("three")) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#131a26";
  ctx.fillRect(0, 0, 512, 256);
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, "rgba(255,255,255,0.07)");
  g.addColorStop(0.5, "rgba(255,255,255,0)");
  g.addColorStop(1, "rgba(0,0,0,0.35)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = "rgba(0,0,0,0.55)";
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, 248, 248);
  ctx.strokeRect(260, 4, 248, 248);
  ctx.strokeStyle = "rgba(125,211,252,0.16)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 196);
  ctx.lineTo(512, 196);
  ctx.stroke();
  ctx.fillStyle = "rgba(200,220,245,0.35)";
  for (const [x, y] of [
    [18, 18], [238, 18], [18, 238], [238, 238],
    [274, 18], [494, 18], [274, 238], [494, 238],
  ]) {
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePortholeTexture(THREE: typeof import("three")) {
  const S = 256;
  const canvas = document.createElement("canvas");
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(S / 2, S / 2, 10, S / 2, S / 2, S / 2);
  g.addColorStop(0, "#0b1d33");
  g.addColorStop(0.7, "#050b16");
  g.addColorStop(1, "#02040a");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 220; i++) {
    const x = Math.random() * S;
    const y = Math.random() * S;
    const r = Math.random() * 1.6 + 0.3;
    ctx.fillStyle = `rgba(220,238,255,${0.35 + Math.random() * 0.65})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Planet jauh + cincin tipis
  ctx.fillStyle = "rgba(125,211,252,0.8)";
  ctx.beginPath();
  ctx.arc(S * 0.68, S * 0.34, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(201,160,99,0.75)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(S * 0.68, S * 0.34, 34, 10, -0.35, 0, Math.PI * 2);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function SpaceCorridor({ projects }: { projects: Project[] }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [listMode, setListMode] = useState(false);
  const [active, setActive] = useState(0);
  const [focused, setFocused] = useState<number | null>(null);
  const listModeRef = useRef(false);
  listModeRef.current = listMode;

  // Keadaan gerak disimpan di ref agar loop render tidak memicu re-render.
  const motion = useRef({
    target: -MARGIN,
    current: -MARGIN,
    focusIndex: null as number | null,
    focusBlend: 0,
    dragging: false,
  });

  const minA = -MARGIN;
  const maxA = panelAngle(projects.length - 1) + MARGIN;

  const walkTo = (a: number) => {
    motion.current.focusIndex = null;
    setFocused(null);
    motion.current.target = clamp(a, minA, maxA);
  };

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setListMode(true);
      return;
    }

    let disposed = false;
    let cleanup: (() => void) | null = null;

    const init = async () => {
      let THREE: typeof import("three");
      try {
        THREE = await import("three");
      } catch {
        if (!disposed) setFailed(true);
        return;
      }
      if (disposed) return;

      let renderer: import("three").WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          canvas,
          antialias: true,
          powerPreference: "high-performance",
        });
      } catch {
        if (!disposed) setFailed(true);
        return;
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x04060c);
      scene.fog = new THREE.Fog(0x04060c, 7, 30);

      const camera = new THREE.PerspectiveCamera(60, 16 / 10, 0.1, 80);

      scene.add(new THREE.HemisphereLight(0x8fb8dd, 0x0a0d14, 1.05));
      const camLight = new THREE.PointLight(0xffe2b0, 30, 16, 1.8);
      scene.add(camLight);
      const rimLight = new THREE.PointLight(0x38bdf8, 18, 22, 1.8);
      scene.add(rimLight);

      const arcStart = minA - 0.85;
      const arcLen = maxA - minA + 1.7;
      const wallTex = makeWallTexture(THREE);
      const wallMat = new THREE.MeshStandardMaterial({
        map: wallTex,
        roughness: 0.62,
        metalness: 0.55,
      });

      // Dinding luar (dilihat dari dalam) + dinding dalam
      const outerWall = new THREE.Mesh(
        new THREE.CylinderGeometry(R + HALF_W, R + HALF_W, HEIGHT, 72, 1, true, arcStart, arcLen),
        new THREE.MeshStandardMaterial({
          map: wallTex, roughness: 0.62, metalness: 0.55, side: THREE.BackSide,
        }),
      );
      outerWall.position.y = HEIGHT / 2;
      scene.add(outerWall);
      const innerWall = new THREE.Mesh(
        new THREE.CylinderGeometry(R - HALF_W, R - HALF_W, HEIGHT, 72, 1, true, arcStart, arcLen),
        wallMat,
      );
      innerWall.position.y = HEIGHT / 2;
      scene.add(innerWall);

      // Lantai + langit-langit sebagai strip mengikuti lengkung
      const strip = (y: number, mat: import("three").Material) => {
        const seg = 72;
        const pos: number[] = [];
        const idx: number[] = [];
        for (let i = 0; i <= seg; i++) {
          const a = arcStart + (arcLen * i) / seg;
          const pIn = polar(a, R - HALF_W, y);
          const pOut = polar(a, R + HALF_W, y);
          pos.push(pIn.x, y, pIn.z, pOut.x, y, pOut.z);
          if (i < seg) {
            const b = i * 2;
            idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
          }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        geo.setIndex(idx);
        geo.computeVertexNormals();
        return new THREE.Mesh(geo, mat);
      };
      scene.add(strip(0, new THREE.MeshStandardMaterial({
        color: 0x0d1420, roughness: 0.32, metalness: 0.72, side: THREE.DoubleSide,
      })));
      scene.add(strip(HEIGHT, new THREE.MeshStandardMaterial({
        color: 0x0a101b, roughness: 0.8, metalness: 0.4, side: THREE.DoubleSide,
      })));

      // Strip lampu langit-langit (cyan) + tepi lantai (emas), instanced
      const stripGeo = new THREE.BoxGeometry(0.09, 0.05, 0.62);
      const cyanMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });
      const goldMat = new THREE.MeshBasicMaterial({ color: 0xc9a063 });
      const steps = Math.floor(arcLen / 0.055);
      const mkStrips = (radius: number, y: number, mat: import("three").Material) => {
        const inst = new THREE.InstancedMesh(stripGeo, mat, steps);
        const m = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        const e = new THREE.Euler();
        const s = new THREE.Vector3(1, 1, 1);
        for (let i = 0; i < steps; i++) {
          const a = arcStart + i * 0.055;
          const p = polar(a, radius, y);
          e.set(0, a, 0);
          q.setFromEuler(e);
          m.compose(new THREE.Vector3(p.x, y, p.z), q, s);
          inst.setMatrixAt(i, m);
        }
        scene.add(inst);
        return inst;
      };
      mkStrips(R - HALF_W + 0.28, HEIGHT - 0.09, cyanMat);
      mkStrips(R + HALF_W - 0.28, HEIGHT - 0.09, cyanMat);
      mkStrips(R - HALF_W + 0.16, 0.05, goldMat);
      mkStrips(R + HALF_W - 0.16, 0.05, goldMat);

      // Rusuk rangka dinding
      const ribGeo = new THREE.BoxGeometry(0.16, HEIGHT, 0.3);
      const ribMat = new THREE.MeshStandardMaterial({
        color: 0x1b2536, roughness: 0.5, metalness: 0.7,
      });
      const ribCount = Math.floor(arcLen / (SPACING / 2)) + 1;
      const ribs = new THREE.InstancedMesh(ribGeo, ribMat, ribCount * 2);
      {
        const m = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        const e = new THREE.Euler();
        const s = new THREE.Vector3(1, 1, 1);
        let k = 0;
        for (let i = 0; i < ribCount; i++) {
          const a = arcStart + 0.2 + i * (SPACING / 2);
          for (const side of [1, -1] as PanelSide[]) {
            const p = polar(a, R + side * (HALF_W - 0.08), HEIGHT / 2);
            e.set(0, a, 0);
            q.setFromEuler(e);
            m.compose(new THREE.Vector3(p.x, HEIGHT / 2, p.z), q, s);
            ribs.setMatrixAt(k++, m);
          }
        }
      }
      scene.add(ribs);

      // Porthole di dinding luar, di antara panel
      const portTex = makePortholeTexture(THREE);
      const portGeo = new THREE.CircleGeometry(0.58, 40);
      const frameGeo = new THREE.TorusGeometry(0.6, 0.055, 12, 40);
      const frameMat = new THREE.MeshStandardMaterial({
        color: 0x8a6a34, roughness: 0.35, metalness: 0.85,
      });
      for (let i = 0; i < projects.length; i++) {
        const a = panelAngle(i) + SPACING / 2;
        if (a > maxA) continue;
        const p = polar(a, R + HALF_W - 0.04, 2.5);
        const port = new THREE.Mesh(portGeo, new THREE.MeshBasicMaterial({ map: portTex }));
        port.position.set(p.x, 2.5, p.z);
        port.lookAt(0, 2.5, 0);
        scene.add(port);
        const frame = new THREE.Mesh(frameGeo, frameMat);
        frame.position.copy(port.position);
        frame.lookAt(0, 2.5, 0);
        scene.add(frame);
      }

      // Debu bintang halus di dalam koridor
      {
        const N = 420;
        const pos = new Float32Array(N * 3);
        for (let i = 0; i < N; i++) {
          const a = arcStart + Math.random() * arcLen;
          const r = R + (Math.random() * 2 - 1) * (HALF_W - 0.4);
          const p = polar(a, r, 0.3 + Math.random() * (HEIGHT - 0.6));
          pos.set([p.x, p.y, p.z], i * 3);
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        const dust = new THREE.Points(geo, new THREE.PointsMaterial({
          color: 0x9fd8f5, size: 0.035, transparent: true, opacity: 0.55,
          depthWrite: false,
        }));
        scene.add(dust);
      }

      // Panel hologram proyek
      const panelMeshes: import("three").Mesh[] = [];
      const panelGroups: import("three").Group[] = [];
      projects.forEach((p, i) => {
        const side = panelSide(i);
        const a = panelAngle(i);
        const pos = polar(a, R + side * (HALF_W - 0.42), 2.02);
        const group = new THREE.Group();
        group.position.set(pos.x, 2.02, pos.z);
        const center = polar(a, R, 2.02);
        group.lookAt(center.x, 2.02, center.z);

        const glow = new THREE.Mesh(
          new THREE.PlaneGeometry(3.28, 2.08),
          new THREE.MeshBasicMaterial({
            color: 0x22d3ee, transparent: true, opacity: 0.14,
            blending: THREE.AdditiveBlending, depthWrite: false,
          }),
        );
        glow.position.z = -0.03;
        group.add(glow);

        const panel = new THREE.Mesh(
          new THREE.PlaneGeometry(3.0, 1.88),
          new THREE.MeshBasicMaterial({
            map: makePanelTexture(THREE, p, i, projects.length),
            transparent: true,
          }),
        );
        panel.userData.index = i;
        group.add(panel);
        panelMeshes.push(panel);
        panelGroups.push(group);
        scene.add(group);
      });

      const resize = () => {
        const w = stage.clientWidth;
        const h = stage.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.fov = camera.aspect < 1 ? 76 : 60;
        camera.updateProjectionMatrix();
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(stage);

      // ── Interaksi ──
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      let downX = 0;
      let downY = 0;
      let downT = 0;
      let lastX = 0;
      let lastY = 0;

      const releaseFocus = () => {
        if (motion.current.focusIndex !== null) {
          motion.current.focusIndex = null;
          setFocused(null);
        }
      };

      const onWheel = (ev: WheelEvent) => {
        const m = motion.current;
        const delta = ev.deltaY * 0.00042;
        const next = clamp(m.target + delta, minA, maxA);
        if (next === m.target && m.focusIndex === null) return; // di ujung: scroll halaman lanjut
        ev.preventDefault();
        releaseFocus();
        m.target = next;
      };
      stage.addEventListener("wheel", onWheel, { passive: false });

      const onPointerDown = (ev: PointerEvent) => {
        // Tombol/tautan HUD: biarkan kliknya jalan, jangan tangkap pointer.
        // (stopPropagation React terlambat: listener native di panggung
        // keburu jalan dan setPointerCapture mencuri klik tombol.)
        if ((ev.target as HTMLElement).closest("button, a")) return;
        motion.current.dragging = true;
        downX = lastX = ev.clientX;
        downY = lastY = ev.clientY;
        downT = performance.now();
        stage.setPointerCapture(ev.pointerId);
      };
      const onPointerMove = (ev: PointerEvent) => {
        if (!motion.current.dragging) return;
        const dx = ev.clientX - lastX;
        const dy = ev.clientY - lastY;
        lastX = ev.clientX;
        lastY = ev.clientY;
        if (Math.abs(ev.clientX - downX) + Math.abs(ev.clientY - downY) > 7) {
          releaseFocus();
          motion.current.target = clamp(
            motion.current.target - dx * 0.0011 + dy * 0.00045,
            minA, maxA,
          );
        }
      };
      const onPointerUp = (ev: PointerEvent) => {
        if ((ev.target as HTMLElement).closest("button, a")) return;
        motion.current.dragging = false;
        const moved = Math.hypot(ev.clientX - downX, ev.clientY - downY);
        if (moved > 7 || performance.now() - downT > 450) return;
        // Klik: cari panel yang kena
        const rect = stage.getBoundingClientRect();
        pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hit = raycaster.intersectObjects(panelMeshes, false)[0];
        if (hit) {
          const i = hit.object.userData.index as number;
          if (motion.current.focusIndex === i) {
            window.location.href = `/work/${projects[i].slug}`;
          } else {
            motion.current.focusIndex = i;
            motion.current.target = panelAngle(i);
            setFocused(i);
          }
        } else {
          releaseFocus();
        }
      };
      stage.addEventListener("pointerdown", onPointerDown);
      stage.addEventListener("pointermove", onPointerMove);
      stage.addEventListener("pointerup", onPointerUp);

      const onKey = (ev: KeyboardEvent) => {
        if (ev.key === "ArrowRight") { ev.preventDefault(); walkTo(motion.current.target + SPACING); }
        else if (ev.key === "ArrowLeft") { ev.preventDefault(); walkTo(motion.current.target - SPACING); }
        else if (ev.key === "Escape") releaseFocus();
        else if (ev.key === "Enter") {
          const i = motion.current.focusIndex ?? nearestIndex(motion.current.current);
          if (motion.current.focusIndex === i) {
            window.location.href = `/work/${projects[i].slug}`;
          } else {
            motion.current.focusIndex = i;
            motion.current.target = panelAngle(i);
            setFocused(i);
          }
        }
      };
      stage.addEventListener("keydown", onKey);

      const nearestIndex = (a: number) =>
        clamp(Math.round(a / SPACING), 0, projects.length - 1);

      // ── Loop render (pause saat tak terlihat) ──
      let raf = 0;
      let running = false;
      let last = performance.now();
      let lastActive = -1;
      const clockStart = performance.now();

      const frame = (now: number) => {
        if (!running) return;
        raf = requestAnimationFrame(frame);
        const dt = Math.min(0.08, (now - last) / 1000);
        last = now;
        if (listModeRef.current) return; // List view: tidak perlu render 3D
        const t = (now - clockStart) / 1000;
        const m = motion.current;

        // Jalan perlahan dengan peredaman
        const damp = 1 - Math.exp(-dt * 3.1);
        m.current += (m.target - m.current) * damp;

        // Blend fokus ±0,95 detik
        const focusGoal = m.focusIndex !== null ? 1 : 0;
        m.focusBlend = clamp(
          m.focusBlend + Math.sign(focusGoal - m.focusBlend) * (dt / 0.95),
          0, 1,
        );
        const fb = smoothstep(m.focusBlend);

        const fi = m.focusIndex ?? nearestIndex(m.current);
        const camAngle = m.current + (panelAngle(fi) - m.current) * fb;
        const camRadius = R - panelSide(fi) * 0.55 * fb;
        const speed = Math.abs(m.target - m.current);
        const bob = Math.sin(t * 2.1) * 0.028 * clamp(speed * 6, 0.25, 1) * (1 - fb);
        const cp = polar(camAngle, camRadius, CAM_H + bob);
        camera.position.set(cp.x, cp.y, cp.z);

        const ahead = polar(camAngle + 0.34, R, CAM_H - 0.06);
        const panelPos = panelGroups[fi].position;
        camera.lookAt(
          ahead.x + (panelPos.x - ahead.x) * fb,
          ahead.y + (panelPos.y - ahead.y) * fb,
          ahead.z + (panelPos.z - ahead.z) * fb,
        );

        camLight.position.set(cp.x, cp.y + 0.7, cp.z);
        const rim = polar(camAngle + 0.55, R, HEIGHT - 0.6);
        rimLight.position.set(rim.x, rim.y, rim.z);

        // Panel melayang halus + sorot panel terdekat/fokus
        panelGroups.forEach((g, i) => {
          g.position.y = 2.02 + Math.sin(t * 0.85 + i * 1.7) * 0.035;
          const glow = g.children[0] as import("three").Mesh;
          const mat = glow.material as import("three").MeshBasicMaterial;
          const isHot = i === fi && (m.focusIndex !== null || Math.abs(panelAngle(i) - m.current) < SPACING / 2);
          mat.opacity += ((isHot ? 0.3 : 0.13) - mat.opacity) * damp;
        });

        const near = nearestIndex(m.current);
        if (near !== lastActive) {
          lastActive = near;
          setActive(near);
        }

        renderer.render(scene, camera);
      };

      const setRunning = (on: boolean) => {
        if (on === running) return;
        running = on;
        if (on) {
          last = performance.now();
          raf = requestAnimationFrame(frame);
        } else {
          cancelAnimationFrame(raf);
        }
      };

      let visible = false;
      const io = new IntersectionObserver(
        (entries) => {
          visible = entries[0].isIntersecting;
          setRunning(visible && !document.hidden);
        },
        { rootMargin: "120px" },
      );
      io.observe(stage);
      const onVis = () => setRunning(visible && !document.hidden);
      document.addEventListener("visibilitychange", onVis);

      if (!disposed) setReady(true);

      cleanup = () => {
        setRunning(false);
        io.disconnect();
        ro.disconnect();
        document.removeEventListener("visibilitychange", onVis);
        stage.removeEventListener("wheel", onWheel);
        stage.removeEventListener("pointerdown", onPointerDown);
        stage.removeEventListener("pointermove", onPointerMove);
        stage.removeEventListener("pointerup", onPointerUp);
        stage.removeEventListener("keydown", onKey);
        scene.traverse((obj) => {
          const mesh = obj as import("three").Mesh;
          if (mesh.geometry) mesh.geometry.dispose();
          const mat = mesh.material as import("three").Material | import("three").Material[] | undefined;
          if (Array.isArray(mat)) mat.forEach((mm) => mm.dispose());
          else if (mat) mat.dispose();
        });
        renderer.dispose();
      };
    };

    // Mulai hanya saat bagian ini mendekati viewport (hemat unduhan three.js)
    const starter = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          starter.disconnect();
          void init();
        }
      },
      { rootMargin: "600px" },
    );
    starter.observe(stage);

    return () => {
      disposed = true;
      starter.disconnect();
      cleanup?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projects]);

  const showCorridor = ready && !failed && !listMode;
  const current = projects[focused ?? active];

  return (
    <div>
      <div
        ref={stageRef}
        tabIndex={showCorridor ? 0 : -1}
        role={showCorridor ? "application" : undefined}
        aria-label={
          showCorridor
            ? "Koridor proyek luar angkasa. Scroll atau seret untuk berjalan, klik panel untuk fokus, Enter untuk membuka detail."
            : undefined
        }
        className={cn(
          "relative w-full touch-pan-y overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-strong)] bg-[#04060c] shadow-[var(--shadow-lift)] outline-none",
          showCorridor && "aspect-[4/5] cursor-grab active:cursor-grabbing sm:aspect-[16/10]",
        )}
      >
        <canvas
          ref={canvasRef}
          className={cn(
            "absolute inset-0 h-full w-full transition-opacity duration-700",
            showCorridor ? "opacity-100" : "pointer-events-none opacity-0",
          )}
          aria-hidden="true"
        />

        {/* Daftar proyek: fallback server-side, List view, & reduced-motion.
            Mengalir mengikuti halaman (tanpa scrollbar dalam) dan ringkas:
            ringkasan maks 2 baris supaya grid tidak menjulang. */}
        {!showCorridor && (
          <div className="relative p-4 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <p className="font-mono text-[0.65rem] tracking-[0.16em] text-cyan-300">
                {projects.length} PROYEK UNGGULAN
              </p>
              {ready && !failed ? (
                <button
                  type="button"
                  onClick={() => setListMode(false)}
                  className="rounded-full border border-white/20 bg-black/40 px-3.5 py-2 font-mono text-[0.65rem] font-semibold tracking-[0.12em] text-white transition-colors hover:border-cyan-300/60"
                >
                  KORIDOR
                </button>
              ) : (
                !failed && (
                  <span className="font-mono text-[0.65rem] tracking-[0.12em] text-slate-400">
                    MEMUAT KORIDOR…
                  </span>
                )
              )}
            </div>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {projects.map((p, i) => (
                <li key={p.slug}>
                  <a
                    href={`/work/${p.slug}`}
                    className="group block h-full overflow-hidden rounded-xl border border-white/12 bg-white/[0.04] transition-colors hover:border-cyan-300/50"
                  >
                    {p.thumbnail && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={p.thumbnail}
                        alt={`Tangkapan layar ${p.title}`}
                        loading="lazy"
                        decoding="async"
                        width={1280}
                        height={720}
                        className="aspect-[16/9] w-full object-cover"
                      />
                    )}
                    <span className="block p-3.5">
                      <span className="font-mono text-[0.65rem] tracking-[0.14em] text-cyan-300">
                        {String(i + 1).padStart(2, "0")} · {(p.category || "project").toUpperCase()}
                      </span>
                      <span className="mt-0.5 block font-display text-base font-semibold text-white">
                        {p.title}
                      </span>
                      <span
                        className="mt-1 text-[0.8rem] leading-relaxed text-slate-300"
                        style={{
                          display: "-webkit-box",
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: "vertical",
                          overflow: "hidden",
                        }}
                      >
                        {p.summary}
                      </span>
                      <span className="mt-2 block truncate font-mono text-[0.65rem] tracking-wide text-[#c9a063]">
                        {p.tags.slice(0, 4).join("  ·  ")}
                      </span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* HUD koridor */}
        {showCorridor && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-4 pt-14 sm:p-5 sm:pt-16">
            <div className="min-w-0">
              <p className="font-mono text-[0.65rem] tracking-[0.16em] text-cyan-300">
                {String((focused ?? active) + 1).padStart(2, "0")} / {String(projects.length).padStart(2, "0")}
                {focused !== null ? " · FOKUS" : ""}
              </p>
              <p className="truncate font-display text-xl font-semibold text-white sm:text-2xl">
                {current?.title}
              </p>
              <p className="mt-0.5 hidden text-xs text-slate-300 sm:block">
                {focused !== null
                  ? "Klik panel lagi atau tombol Buka detail untuk masuk."
                  : "Scroll / seret untuk berjalan · klik panel untuk fokus"}
              </p>
            </div>
            <div
              className="pointer-events-auto flex shrink-0 items-center gap-2"
              onPointerDown={(ev) => ev.stopPropagation()}
            >
              {focused !== null && current && (
                <a
                  href={`/work/${current.slug}`}
                  className="rounded-full border border-[#c9a063] bg-[#c9a063]/15 px-3.5 py-2 font-mono text-[0.65rem] font-semibold tracking-[0.12em] text-[#e8cf9e] backdrop-blur transition-colors hover:bg-[#c9a063]/30"
                >
                  BUKA DETAIL
                </a>
              )}
              <button
                type="button"
                aria-label="Proyek sebelumnya"
                onClick={() => walkTo(panelAngle(clamp(active - 1, 0, projects.length - 1)))}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-black/40 text-white backdrop-blur transition-colors hover:border-cyan-300/60"
              >
                ‹
              </button>
              <button
                type="button"
                aria-label="Proyek berikutnya"
                onClick={() => walkTo(panelAngle(clamp(active + 1, 0, projects.length - 1)))}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-black/40 text-white backdrop-blur transition-colors hover:border-cyan-300/60"
              >
                ›
              </button>
              <button
                type="button"
                onClick={() => setListMode(true)}
                aria-pressed={listMode}
                className="rounded-full border border-white/20 bg-black/40 px-3.5 py-2 font-mono text-[0.65rem] font-semibold tracking-[0.12em] text-white backdrop-blur transition-colors hover:border-cyan-300/60"
              >
                LIST
              </button>
            </div>
          </div>
        )}
      </div>
      <p className="mt-3 text-center font-mono text-[0.65rem] tracking-[0.14em] text-[var(--text-muted)]">
        KORIDOR ANTARIKSA · {projects.length} PROYEK UNGGULAN · SEMUA KARYA DI HALAMAN WORK
      </p>
    </div>
  );
}
