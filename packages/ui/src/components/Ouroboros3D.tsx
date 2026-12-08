"use client";

import { useEffect, useRef, useState } from "react";
import type * as ThreeNS from "three";
import { cn } from "../lib/cn";
import { hasTechIcon, techIconSlug } from "./TechIcon";
import { Ouroboros } from "./Ouroboros";
import {
  chipTexture, dotTexture, glowTexture, markTexture,
  themedMaterials, watchSceneTheme,
} from "../lib/threeFx";

/**
 * Ouroboros3D — cincin armillary 3D pengganti Ouroboros CSS di hero showcase.
 *
 * Bentuknya evolusi Ouroboros, bukan globe kedua: cincin utama berisi logo
 * tetap jadi identitasnya, tapi sekarang miring 3D beneran (logo lewat di
 * depan & di belakang inti), ditambah dua cincin emas tipis yang berputar
 * pelan di sumbu lain seperti bola armillary, bintang satelit kecil, dan
 * inti mark bercahaya. Bisa diseret, miring mengikuti kursor (parallax),
 * hover logo memperbesar + label nama.
 *
 * Posisi: MENGGANTIKAN Ouroboros di kolom kanan hero — bukan elemen baru
 * di bawah hero. Versi CSS tetap dirender duluan di panggung yang sama
 * (tampil seketika, LCP aman, tanpa lompatan layout), lalu versi 3D
 * fade-in menggantikannya setelah three.js selesai dimuat dinamis.
 * Kalau WebGL gagal / reduced-motion, versi CSS tetap dipakai.
 *
 * Guardrail performa sama seperti SkillGlobe3D: three tidak masuk First
 * Load JS, render berhenti saat di luar layar/tab tersembunyi, DPR maks 2.
 */

const GOLD = 0xd9a441;

export function Ouroboros3D({
  items,
  className,
}: {
  items: string[];
  className?: string;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<"css" | "fading" | "3d">("css");

  const list = items.filter(hasTechIcon);
  const itemsKey = list.join(",");

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    // Reduced-motion: tetap versi CSS (yang juga menghormati preferensi itu).
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const names = itemsKey ? itemsKey.split(",") : [];
    if (!names.length) return;

    let disposed = false;
    let cleanup: (() => void) | null = null;
    // Three.js besar (~150 KB gzip): jangan berebut jalur kritis hero.
    // Muat saat browser idle SETELAH load — versi CSS tampil duluan,
    // crossfade menyusul. Di koneksi lambat / mode hemat data, tunggu
    // sampai pengunjung menyentuh panggungnya; versi CSS tetap bagus.
    const conn = (navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }).connection;
    const slowConn = Boolean(
      conn?.saveData || /(^|-)2g$/.test(conn?.effectiveType ?? ""),
    );
    let idleId = 0;
    let loadHandler: (() => void) | null = null;
    const start = () => { if (!disposed) init().catch(() => { /* tetap versi CSS */ }); };
    if (slowConn) {
      stage.addEventListener("pointerenter", start, { once: true });
      stage.addEventListener("pointerdown", start, { once: true });
    } else {
      const schedule = () => {
        if ("requestIdleCallback" in window) {
          idleId = window.requestIdleCallback(start, { timeout: 3000 });
        } else {
          idleId = (window as Window).setTimeout(start, 1200);
        }
      };
      if (document.readyState === "complete") schedule();
      else {
        loadHandler = schedule;
        window.addEventListener("load", loadHandler, { once: true });
      }
    }

    async function init() {
      const THREE = await import("three");
      if (disposed || !stageRef.current) return;
      const stageEl = stageRef.current;

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.domElement.className = "ouro3d-canvas";
      renderer.domElement.setAttribute("aria-hidden", "true");
      stageEl.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 60);
      camera.position.set(0, 0, 7.4);

      const world = new THREE.Group();
      world.rotation.order = "YXZ";
      scene.add(world);

      const disposables: { dispose: () => void }[] = [];
      const track = <T extends { dispose: () => void }>(o: T): T => {
        disposables.push(o);
        return o;
      };
      // Warna adegan mengikuti tema terang/gelap (lihat threeFx).
      const themed = themedMaterials();

      const R = 1.9;
      const ringLine = (radius: number, opacity: number, dashed = false) => {
        const pts: ThreeNS.Vector3[] = [];
        for (let i = 0; i <= 128; i++) {
          const a = (i / 128) * Math.PI * 2;
          pts.push(new THREE.Vector3(radius * Math.cos(a), 0, radius * Math.sin(a)));
        }
        const mat = dashed
          ? track(new THREE.LineDashedMaterial({
              color: GOLD, transparent: true, opacity,
              dashSize: 0.09, gapSize: 0.07, depthWrite: false,
            }))
          : track(new THREE.LineBasicMaterial({
              color: GOLD, transparent: true, opacity, depthWrite: false,
            }));
        themed.line(mat, opacity, Math.min(opacity * 1.9, 0.9));
        const line = new THREE.Line(
          track(new THREE.BufferGeometry().setFromPoints(pts)),
          mat,
        );
        if (dashed) line.computeLineDistances();
        return line;
      };

      /* Cahaya inti */
      const glowMat = track(new THREE.SpriteMaterial({
        map: track(glowTexture(THREE)), transparent: true, opacity: 0.5, depthWrite: false,
      }));
      themed.sprite(glowMat);
      const glow = new THREE.Sprite(glowMat);
      glow.scale.setScalar(3.6);
      world.add(glow);

      /* Cincin utama berisi logo */
      world.add(ringLine(R, 0.45, true));
      const logoSprites: ThreeNS.Sprite[] = [];
      await Promise.all(names.map(async (name, i) => {
        const slug = techIconSlug(name);
        if (!slug) return;
        const tex = track(await chipTexture(THREE, { name, slug }));
        if (disposed) return;
        const sp = new THREE.Sprite(track(new THREE.SpriteMaterial({
          map: tex, transparent: true, depthWrite: false,
        })));
        sp.userData.name = name;
        sp.userData.index = i;
        world.add(sp);
        logoSprites.push(sp);
      }));
      if (disposed) { renderer.dispose(); return; }
      logoSprites.sort((a, b) => a.userData.index - b.userData.index);

      /* Cincin armillary dalam — miring, berpresesi pelan */
      const innerTilt = new THREE.Group();
      innerTilt.rotation.x = 1.15;
      const innerSpin = new THREE.Group();
      innerSpin.add(ringLine(R * 0.8, 0.38));
      innerTilt.add(innerSpin);
      world.add(innerTilt);

      /* Cincin luar + bintang satelit */
      const outerTilt = new THREE.Group();
      outerTilt.rotation.x = 0.95;
      const outerSpin = new THREE.Group();
      outerSpin.add(ringLine(R * 1.16, 0.26));
      outerTilt.add(outerSpin);
      world.add(outerTilt);

      const dotTex = track(dotTexture(THREE));
      const satellites: ThreeNS.Sprite[] = [];
      for (let i = 0; i < 3; i++) {
        const satMat = track(new THREE.SpriteMaterial({
          map: dotTex, transparent: true, opacity: 0.9, depthWrite: false,
        }));
        themed.sprite(satMat);
        const sp = new THREE.Sprite(satMat);
        sp.scale.setScalar(0.2);
        outerSpin.add(sp);
        satellites.push(sp);
      }

      /* Inti: mark aruthtale bercahaya */
      let core: ThreeNS.Sprite | null = null;
      try {
        const tex = track(await markTexture(THREE, "/logos/aruthtale-mark.webp"));
        if (!disposed) {
          core = new THREE.Sprite(track(new THREE.SpriteMaterial({
            map: tex, transparent: true, depthWrite: false,
          })));
          core.scale.setScalar(0.92);
          world.add(core);
        }
      } catch { /* inti kosong tidak apa-apa, cahaya tetap ada */ }
      if (disposed) { renderer.dispose(); return; }

      /* Bintang latar */
      const starCount = 110;
      const starPos = new Float32Array(starCount * 3);
      for (let i = 0; i < starCount; i++) {
        const r = 3.2 + Math.random() * 2.4;
        const th = Math.random() * Math.PI * 2;
        const ph = Math.acos(2 * Math.random() - 1);
        starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
        starPos[i * 3 + 1] = r * Math.cos(ph) * 0.8;
        starPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th) - 1.4;
      }
      const starGeo = track(new THREE.BufferGeometry());
      starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
      const starsMat = track(new THREE.PointsMaterial({
        map: dotTex, size: 0.05, transparent: true, opacity: 0.7,
        depthWrite: false, color: 0xe8d9b0,
      }));
      themed.line(starsMat, 0.7, 0.9, "starPoints");
      const stars = new THREE.Points(starGeo, starsMat);
      scene.add(stars);

      const unwatchTheme = watchSceneTheme((t) => themed.apply(t));

      /* ---------- interaksi ---------- */
      let rotY = 0.35, rotX = 0.38, velY = 0;
      let parX = 0, parY = 0, parTX = 0, parTY = 0;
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
          rotX = Math.max(-0.9, Math.min(1.0, rotX + dy * 0.003));
          return;
        }
        // Parallax halus mengikuti posisi kursor di panggung.
        parTX = ((e.clientX - rect.left) / rect.width - 0.5) * 0.22;
        parTY = ((e.clientY - rect.top) / rect.height - 0.5) * 0.16;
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
        parTX = 0; parTY = 0;
        stageEl.classList.remove("is-hovering");
        if (tip) tip.style.opacity = "0";
      };
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === "ArrowLeft") { rotY -= 0.22; e.preventDefault(); }
        else if (e.key === "ArrowRight") { rotY += 0.22; e.preventDefault(); }
        else if (e.key === "ArrowUp") { rotX = Math.max(-0.9, rotX - 0.14); e.preventDefault(); }
        else if (e.key === "ArrowDown") { rotX = Math.min(1.0, rotX + 0.14); e.preventDefault(); }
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
        camera.updateProjectionMatrix();
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(stageEl);

      /* ---------- loop render ---------- */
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
          velY *= Math.pow(0.06, dt);
        }
        parX += (parTX - parX) * 0.045;
        parY += (parTY - parY) * 0.045;
        world.rotation.y = rotY + parX;
        world.rotation.x = rotX + parY;
        stars.rotation.y = t * 0.004;

        innerSpin.rotation.y = t * 0.11 + 0.7;
        outerSpin.rotation.y = -t * 0.08 - 0.5;
        satellites.forEach((sp, i) => {
          const a = t * 0.22 + i * ((Math.PI * 2) / 3);
          sp.position.set(R * 1.16 * Math.cos(a), 0, R * 1.16 * Math.sin(a));
        });
        if (core) core.scale.setScalar(0.92 * (1 + 0.025 * Math.sin(t * 2.0)));

        const orbit = t * 0.055;
        const rect = stageEl.getBoundingClientRect();
        logoSprites.forEach((sp, i) => {
          const a = (i / logoSprites.length) * Math.PI * 2 + orbit;
          sp.position.set(R * Math.cos(a), 0, R * Math.sin(a));
          sp.getWorldPosition(tmpV);
          const depth = Math.max(0, Math.min(1, (tmpV.z + R) / (R * 2)));
          const isHover = sp === hovered;
          const s = (0.44 + 0.26 * depth) * (isHover ? 1.25 : 1);
          sp.scale.set(s, s, 1);
          (sp.material as ThreeNS.SpriteMaterial).opacity = isHover ? 1 : 0.55 + 0.45 * depth;
          if (isHover && tip) {
            tmpV.project(camera);
            tip.style.left = `${((tmpV.x + 1) / 2) * rect.width}px`;
            tip.style.top = `${((1 - tmpV.y) / 2) * rect.height - 32}px`;
          }
        });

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

      // Crossfade dari versi CSS ke 3D, lalu lepas versi CSS.
      setPhase("fading");
      const fadeTimer = window.setTimeout(() => { if (!disposed) setPhase("3d"); }, 750);

      cleanup = () => {
        unwatchTheme();
        window.clearTimeout(fadeTimer);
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
      if ("cancelIdleCallback" in window) window.cancelIdleCallback(idleId);
      window.clearTimeout(idleId);
      if (loadHandler) window.removeEventListener("load", loadHandler);
      stage.removeEventListener("pointerenter", start);
      stage.removeEventListener("pointerdown", start);
      cleanup?.();
    };
    // itemsKey adalah kunci stabil dari daftar logo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemsKey]);

  return (
    <div
      ref={stageRef}
      className={cn("ouro3d-stage", phase !== "css" && "is-3d", className)}
      role="img"
      tabIndex={0}
      aria-label={`Cincin 3D berisi logo ${list.join(", ")}. Seret atau gunakan tombol panah untuk memutar.`}
    >
      {phase !== "3d" && (
        <div className="ouro3d-fallback" aria-hidden={phase === "fading"}>
          <Ouroboros items={list} size={22} />
        </div>
      )}
      <div ref={tipRef} className="ouro3d-tip" aria-hidden="true" />
    </div>
  );
}
