"use client";

import { useEffect, useRef, useState } from "react";
import type * as ThreeNS from "three";
import { cn } from "../lib/cn";
import { hasTechIcon, techIconSlug } from "./TechIcon";

/**
 * SkillGlobe3D — keahlian sebagai globe wireframe 3D (Three.js).
 *
 * Pengganti SkillGlobe versi CSS: globe emas berputar pelan, 10 logo
 * teknologi utama mengorbit di cincin miring (yang di belakang globe
 * tampil lebih kecil & redup), cincin satelit kedua, bintang bersinar
 * di inti — sejalan dengan rasi bintang di tepi halaman. Di bawahnya
 * tetap enam pil kategori yang menaut ke /skills: halaman depan memberi
 * KESAN, /skills memberi ISI.
 *
 * Interaksi: seret untuk memutar (dengan inersia), arahkan kursor ke
 * logo untuk memperbesar + label nama. Di HP seretan vertikal tetap
 * menggulir halaman (touch-action: pan-y).
 *
 * Anggaran performa (syarat utama situs ini: cepat, tidak frame):
 * - three.js TIDAK masuk First Load JS — dimuat dinamis hanya saat
 *   bagian ini mendekati viewport (IntersectionObserver).
 * - Render berhenti total saat bagian di luar layar / tab tersembunyi.
 * - prefers-reduced-motion: tanpa putaran otomatis & denyut.
 * - DPR dibatasi 2. Semua resource dibuang saat unmount.
 */

/** Logo yang paling mewakili — dipakai kalau memang ada di data. */
const PREFERRED = [
  "TypeScript", "React 19", "Next.js", "Tailwind CSS v4", "Node.js",
  "Laravel 12", "PostgreSQL", "Supabase", "Git", "Figma",
];

/** Batas jumlah logo di cincin. Lebih dari ini cincin jadi kabut. */
const MAX = 10;

const GOLD = 0xd9a441;

type Featured = { name: string; slug: string };

function pickFeatured(groups: { name: string; items: string[] }[]): Featured[] {
  const all = groups.flatMap((g) => g.items);
  const names = PREFERRED.filter((n) => all.includes(n));
  for (const n of all) {
    if (names.length >= MAX) break;
    if (!names.includes(n) && hasTechIcon(n)) names.push(n);
  }
  return names
    .map((name) => ({ name, slug: techIconSlug(name) ?? "" }))
    .filter((f) => f.slug);
}

/* ---------------- tekstur canvas ---------------- */

function canvasTexture(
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

function glowTexture(THREE: typeof ThreeNS) {
  return canvasTexture(THREE, 256, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, "rgba(217,164,65,0.55)");
    g.addColorStop(0.45, "rgba(217,164,65,0.18)");
    g.addColorStop(1, "rgba(217,164,65,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
}

function starTexture(THREE: typeof ThreeNS) {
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

function dotTexture(THREE: typeof ThreeNS) {
  return canvasTexture(THREE, 64, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, "rgba(245,233,200,1)");
    g.addColorStop(0.4, "rgba(232,217,176,0.55)");
    g.addColorStop(1, "rgba(232,217,176,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
}

/** Chip logo: lingkaran gelap berbingkai emas + logo asli dari /public/logos. */
async function chipTexture(THREE: typeof ThreeNS, item: Featured) {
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
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("logo load"));
      img.src = url;
    });
    const logo = size * 0.54;
    ctx.drawImage(img, mid - logo / 2, mid - logo / 2, logo, logo);
    URL.revokeObjectURL(url);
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

/* ---------------- komponen ---------------- */

export function SkillGlobe3D({
  groups,
  href = "/skills",
  className,
}: {
  groups: { name: string; items: string[] }[];
  href?: string;
  className?: string;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  const featured = pickFeatured(groups);
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  // Kunci stabil supaya effect tidak jalan ulang tiap render.
  const featuredKey = featured.map((f) => f.slug).join(",");

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const items = featuredKey
      ? featuredKey.split(",").map((slug) => ({
          slug,
          name: featured.find((f) => f.slug === slug)?.name ?? slug,
        }))
      : [];
    if (!items.length) return;

    let disposed = false;
    let cleanup: (() => void) | null = null;

    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          init().catch(() => { if (!disposed) setFailed(true); });
        }
      },
      { rootMargin: "240px" },
    );
    io.observe(stage);

    async function init() {
      const THREE = await import("three");
      if (disposed || !stageRef.current) return;
      const stageEl = stageRef.current;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.domElement.className = "globe3d-canvas";
      renderer.domElement.setAttribute("aria-hidden", "true");
      stageEl.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 60);
      camera.position.set(0, 0, 7.6);

      const world = new THREE.Group();
      world.rotation.order = "YXZ";
      scene.add(world);

      const disposables: { dispose: () => void }[] = [];
      const track = <T extends { dispose: () => void }>(o: T): T => {
        disposables.push(o);
        return o;
      };

      /* Globe wireframe dengan fade kedalaman (sisi belakang lebih redup) */
      const R = 1.55;
      const wireMat = track(new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          uColor: { value: new THREE.Color(GOLD) },
          uOpacity: { value: 0.5 },
        },
        vertexShader: `
          varying float vZ;
          void main() {
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vZ = mv.z;
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uOpacity;
          varying float vZ;
          void main() {
            float t = smoothstep(-9.4, -5.9, vZ);
            gl_FragColor = vec4(uColor, uOpacity * mix(0.22, 1.0, t));
          }`,
      }));
      const globe = new THREE.LineSegments(
        track(new THREE.WireframeGeometry(track(new THREE.SphereGeometry(R, 36, 24)))),
        wireMat,
      );
      world.add(globe);

      /* Ekuator lebih terang */
      const eqPts: ThreeNS.Vector3[] = [];
      for (let i = 0; i <= 96; i++) {
        const a = (i / 96) * Math.PI * 2;
        eqPts.push(new THREE.Vector3(R * Math.cos(a), 0, R * Math.sin(a)));
      }
      const equator = new THREE.Line(
        track(new THREE.BufferGeometry().setFromPoints(eqPts)),
        track(new THREE.LineBasicMaterial({ color: GOLD, transparent: true, opacity: 0.5, depthWrite: false })),
      );
      world.add(equator);

      /* Cahaya inti + bintang di tengah */
      const glow = new THREE.Sprite(track(new THREE.SpriteMaterial({
        map: track(glowTexture(THREE)), transparent: true, opacity: 0.55, depthWrite: false,
      })));
      glow.scale.setScalar(4.4);
      world.add(glow);

      const centerStar = new THREE.Sprite(track(new THREE.SpriteMaterial({
        map: track(starTexture(THREE)), transparent: true, opacity: 0.95, depthWrite: false,
      })));
      centerStar.scale.setScalar(0.62);
      world.add(centerStar);

      /* Cincin orbit logo */
      const RING_R = R * 1.52;
      const ringTilt = new THREE.Group();
      ringTilt.rotation.set(-0.34, 0, 0.1);
      world.add(ringTilt);

      const ringPts: ThreeNS.Vector3[] = [];
      for (let i = 0; i <= 128; i++) {
        const a = (i / 128) * Math.PI * 2;
        ringPts.push(new THREE.Vector3(RING_R * Math.cos(a), 0, RING_R * Math.sin(a)));
      }
      const ring = new THREE.Line(
        track(new THREE.BufferGeometry().setFromPoints(ringPts)),
        track(new THREE.LineDashedMaterial({
          color: GOLD, transparent: true, opacity: 0.45,
          dashSize: 0.09, gapSize: 0.07, depthWrite: false,
        })),
      );
      ring.computeLineDistances();
      ringTilt.add(ring);

      const logoSprites: ThreeNS.Sprite[] = [];
      await Promise.all(items.map(async (item, i) => {
        const tex = track(await chipTexture(THREE, item));
        if (disposed) return;
        const mat = track(new THREE.SpriteMaterial({
          map: tex, transparent: true, depthWrite: false,
        }));
        const sp = new THREE.Sprite(mat);
        const a = (i / items.length) * Math.PI * 2;
        sp.position.set(RING_R * Math.cos(a), 0, RING_R * Math.sin(a));
        sp.userData.name = item.name;
        sp.userData.index = i;
        ringTilt.add(sp);
        logoSprites.push(sp);
      }));
      if (disposed) { renderer.dispose(); return; }
      logoSprites.sort((a, b) => a.userData.index - b.userData.index);

      /* Cincin satelit kedua + 3 bintang kecil yang mengorbit */
      const SAT_R = R * 1.78;
      const satTilt = new THREE.Group();
      satTilt.rotation.set(0.42, 0, -0.16);
      world.add(satTilt);
      const satPts: ThreeNS.Vector3[] = [];
      for (let i = 0; i <= 128; i++) {
        const a = (i / 128) * Math.PI * 2;
        satPts.push(new THREE.Vector3(SAT_R * Math.cos(a), 0, SAT_R * Math.sin(a)));
      }
      satTilt.add(new THREE.Line(
        track(new THREE.BufferGeometry().setFromPoints(satPts)),
        track(new THREE.LineBasicMaterial({ color: GOLD, transparent: true, opacity: 0.22, depthWrite: false })),
      ));
      const satTex = track(dotTexture(THREE));
      const satellites: ThreeNS.Sprite[] = [];
      for (let i = 0; i < 3; i++) {
        const sp = new THREE.Sprite(track(new THREE.SpriteMaterial({
          map: satTex, transparent: true, opacity: 0.9, depthWrite: false,
        })));
        sp.scale.setScalar(0.22);
        satTilt.add(sp);
        satellites.push(sp);
      }

      /* Bintang latar */
      const starCount = 150;
      const starPos = new Float32Array(starCount * 3);
      for (let i = 0; i < starCount; i++) {
        const r = 3.6 + Math.random() * 2.6;
        const th = Math.random() * Math.PI * 2;
        const ph = Math.acos(2 * Math.random() - 1);
        starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
        starPos[i * 3 + 1] = r * Math.cos(ph) * 0.72;
        starPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th) - 1.2;
      }
      const starGeo = track(new THREE.BufferGeometry());
      starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
      const stars = new THREE.Points(starGeo, track(new THREE.PointsMaterial({
        map: satTex, size: 0.055, transparent: true, opacity: 0.75,
        depthWrite: false, color: 0xe8d9b0,
      })));
      scene.add(stars);

      /* ---------- interaksi ---------- */
      let rotY = 0.6, rotX = 0.32, velY = 0;
      let dragging = false, lastX = 0, lastY = 0;
      let hovered: ThreeNS.Sprite | null = null;
      const raycaster = new THREE.Raycaster();
      raycaster.camera = camera;
      const pointer = new THREE.Vector2();
      const tip = tipRef.current;

      const onPointerDown = (e: PointerEvent) => {
        dragging = true;
        lastX = e.clientX; lastY = e.clientY; velY = 0;
        stageEl.classList.add("is-dragging");
        stageEl.setPointerCapture(e.pointerId);
      };
      const onPointerMove = (e: PointerEvent) => {
        const rect = stageEl.getBoundingClientRect();
        if (dragging) {
          const dx = e.clientX - lastX, dy = e.clientY - lastY;
          lastX = e.clientX; lastY = e.clientY;
          rotY += dx * 0.005;
          velY = dx * 0.005;
          rotX = Math.max(-0.75, Math.min(0.85, rotX + dy * 0.003));
          return;
        }
        pointer.set(
          ((e.clientX - rect.left) / rect.width) * 2 - 1,
          -((e.clientY - rect.top) / rect.height) * 2 + 1,
        );
        raycaster.setFromCamera(pointer, camera);
        const hit = raycaster.intersectObjects(logoSprites, false)[0];
        hovered = (hit?.object as ThreeNS.Sprite) ?? null;
        stageEl.classList.toggle("is-hovering", Boolean(hovered));
        if (tip) {
          if (hovered) {
            tip.textContent = hovered.userData.name;
            tip.style.opacity = "1";
          } else {
            tip.style.opacity = "0";
          }
        }
      };
      const endDrag = () => {
        dragging = false;
        stageEl.classList.remove("is-dragging");
      };
      const onPointerLeave = () => {
        hovered = null;
        stageEl.classList.remove("is-hovering");
        if (tip) tip.style.opacity = "0";
      };
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === "ArrowLeft") { rotY -= 0.22; e.preventDefault(); }
        else if (e.key === "ArrowRight") { rotY += 0.22; e.preventDefault(); }
        else if (e.key === "ArrowUp") { rotX = Math.max(-0.75, rotX - 0.14); e.preventDefault(); }
        else if (e.key === "ArrowDown") { rotX = Math.min(0.85, rotX + 0.14); e.preventDefault(); }
      };
      stageEl.addEventListener("pointerdown", onPointerDown);
      stageEl.addEventListener("pointermove", onPointerMove);
      stageEl.addEventListener("pointerup", endDrag);
      stageEl.addEventListener("pointercancel", endDrag);
      stageEl.addEventListener("pointerleave", onPointerLeave);
      stageEl.addEventListener("keydown", onKeyDown);

      /* ---------- ukuran ---------- */
      const resize = () => {
        const w = stageEl.clientWidth, h = stageEl.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.position.z = camera.aspect < 1.15 ? 8.9 : 7.6;
        camera.updateProjectionMatrix();
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(stageEl);

      /* ---------- loop render (berhenti saat tak terlihat) ---------- */
      let raf = 0;
      let visible = true;
      let last = performance.now();
      const clockStart = last;
      const tmpV = new THREE.Vector3();

      const frame = (now: number) => {
        raf = requestAnimationFrame(frame);
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        const t = (now - clockStart) / 1000;

        if (!dragging) {
          rotY += velY;
          velY *= Math.pow(0.06, dt); // inersia mereda halus
          if (!reduced && !hovered) rotY += dt * 0.09;
        }
        world.rotation.y = rotY;
        world.rotation.x = rotX;
        stars.rotation.y = t * 0.004;

        if (!reduced) {
          centerStar.scale.setScalar(0.62 * (0.92 + 0.08 * Math.sin(t * 2.2)));
          satellites.forEach((sp, i) => {
            const a = t * 0.25 + i * ((Math.PI * 2) / 3);
            sp.position.set(SAT_R * Math.cos(a), 0, SAT_R * Math.sin(a));
          });
        } else {
          satellites.forEach((sp, i) => {
            const a = i * ((Math.PI * 2) / 3);
            sp.position.set(SAT_R * Math.cos(a), 0, SAT_R * Math.sin(a));
          });
        }

        const rect = stageEl.getBoundingClientRect();
        for (const sp of logoSprites) {
          sp.getWorldPosition(tmpV);
          const depth = Math.max(0, Math.min(1, (tmpV.z + RING_R) / (RING_R * 2)));
          const isHover = sp === hovered;
          const s = (0.46 + 0.3 * depth) * (isHover ? 1.28 : 1);
          sp.scale.set(s, s, 1);
          (sp.material as ThreeNS.SpriteMaterial).opacity = isHover ? 1 : 0.55 + 0.45 * depth;
          if (isHover && tip) {
            tmpV.project(camera);
            tip.style.left = `${((tmpV.x + 1) / 2) * rect.width}px`;
            tip.style.top = `${((1 - tmpV.y) / 2) * rect.height - 34}px`;
          }
        }

        renderer.render(scene, camera);
      };
      const startLoop = () => {
        if (!raf && visible && !document.hidden) {
          last = performance.now();
          raf = requestAnimationFrame(frame);
        }
      };
      const stopLoop = () => {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
      };
      const visIo = new IntersectionObserver((entries) => {
        visible = entries.some((e) => e.isIntersecting);
        if (visible) startLoop(); else stopLoop();
      }, { threshold: 0.02 });
      visIo.observe(stageEl);
      const onVis = () => { if (document.hidden) stopLoop(); else startLoop(); };
      document.addEventListener("visibilitychange", onVis);
      startLoop();
      setReady(true);

      cleanup = () => {
        stopLoop();
        visIo.disconnect();
        ro.disconnect();
        document.removeEventListener("visibilitychange", onVis);
        stageEl.removeEventListener("pointerdown", onPointerDown);
        stageEl.removeEventListener("pointermove", onPointerMove);
        stageEl.removeEventListener("pointerup", endDrag);
        stageEl.removeEventListener("pointercancel", endDrag);
        stageEl.removeEventListener("pointerleave", onPointerLeave);
        stageEl.removeEventListener("keydown", onKeyDown);
        disposables.forEach((d) => d.dispose());
        renderer.dispose();
        renderer.domElement.remove();
      };
    }

    return () => {
      disposed = true;
      io.disconnect();
      cleanup?.();
    };
    // featuredKey adalah kunci stabil dari daftar logo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [featuredKey]);

  return (
    <div className={cn("globe-wrap", className)}>
      <div
        ref={stageRef}
        className={cn("globe3d-stage", ready && "is-ready")}
        role="img"
        tabIndex={0}
        aria-label={`Globe 3D berisi logo ${featured.map((f) => f.name).join(", ")}. Seret atau gunakan tombol panah untuk memutar.`}
      >
        <div ref={tipRef} className="globe3d-tip" aria-hidden="true" />
        {failed ? (
          <p className="globe3d-fallback">
            Globe 3D tidak tersedia di perangkat ini — rincian teknologinya
            tetap bisa dilihat per kategori di bawah.
          </p>
        ) : (
          <span className="globe3d-hint" aria-hidden="true">
            seret untuk memutar · arahkan kursor ke logo
          </span>
        )}
      </div>

      {/* Enam pil kategori — inilah "isi" yang menaut ke rincian. */}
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
        {featured.length} dari {total} teknologi di globe —{" "}
        <a href={href}>lihat rincian per kategori</a>.
      </p>
    </div>
  );
}
