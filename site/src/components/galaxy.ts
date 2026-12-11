/**
 * The page's background: a field of stars on a fixed canvas, in three depths.
 * Stars drift slowly, twinkle, and move at different speeds as the page
 * scrolls. Near the pointer, the closest stars are drawn to it and joined to
 * it by faint lines, like a constellation being traced. In dark mode a
 * shooting star crosses now and then.
 *
 * It costs nothing while the tab is hidden, draws one still frame with
 * reduced motion, and reads its colours from CSS so it follows the theme.
 */
import { reducedMotion } from "./util";

interface Star {
  x: number;
  y: number;
  /** Depth, 0.2 (far) to 1 (near). Sets size, brightness, drift and parallax. */
  z: number;
  r: number;
  phase: number;
  speed: number;
}

interface Meteor {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

const LINK = 150; // px: how far the pointer reaches for stars
const MAX_LINKS = 6;

export function initGalaxy(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return;

  let w = 0;
  let h = 0;
  let dpr = 1;
  let stars: Star[] = [];
  let meteor: Meteor | null = null;
  let nextMeteor = performance.now() + 6000;
  let raf = 0;
  let last = performance.now();
  const pointer = { x: -9999, y: -9999, on: false, ex: -9999, ey: -9999 };
  let colour = "230, 234, 255";
  let dark = true;
  const still = reducedMotion();

  function readTheme() {
    const cs = getComputedStyle(document.documentElement);
    colour = cs.getPropertyValue("--star").trim() || colour;
    dark = document.documentElement.dataset.theme !== "light";
  }

  function seed() {
    const area = w * h;
    const n = Math.round(Math.min(340, Math.max(90, area / 5200)));
    // A seeded generator, so the sky is the same on every visit.
    let s = 1234567;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    stars = Array.from({ length: n }, () => {
      const z = 0.2 + Math.pow(rnd(), 2.2) * 0.8;
      return {
        x: rnd() * w,
        y: rnd() * h,
        z,
        r: 0.35 + z * 1.25 + (rnd() < 0.04 ? 0.8 : 0),
        phase: rnd() * Math.PI * 2,
        speed: 0.4 + rnd() * 1.4,
      };
    });
  }

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    w = innerWidth;
    h = innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    seed();
    if (still) draw(0, 0);
  }

  function wrap(v: number, max: number) {
    return ((v % max) + max) % max;
  }

  function draw(t: number, dt: number) {
    ctx!.clearRect(0, 0, w, h);
    const sy = scrollY;
    // Ease the pointer so the lines follow it smoothly.
    pointer.ex += (pointer.x - pointer.ex) * Math.min(1, dt * 0.012);
    pointer.ey += (pointer.y - pointer.ey) * Math.min(1, dt * 0.012);
    const near: { x: number; y: number; d: number; z: number }[] = [];

    for (const s of stars) {
      if (!still) {
        s.x -= dt * 0.006 * s.z;
        s.y -= dt * 0.0022 * s.z;
      }
      let x = wrap(s.x, w);
      let y = wrap(s.y - sy * 0.12 * s.z, h);
      if (pointer.on) {
        const dx = pointer.ex - x;
        const dy = pointer.ey - y;
        const d = Math.hypot(dx, dy);
        if (d < LINK) {
          const pull = (1 - d / LINK) * 10 * s.z;
          x += (dx / (d || 1)) * pull;
          y += (dy / (d || 1)) * pull;
          near.push({ x, y, d, z: s.z });
        }
      }
      const tw = still ? 0.8 : 0.62 + 0.38 * Math.sin(t * 0.001 * s.speed + s.phase);
      const a = (dark ? 0.25 + s.z * 0.65 : 0.14 + s.z * 0.42) * tw;
      ctx!.beginPath();
      ctx!.arc(x, y, s.r * (dark ? 1 : 0.85), 0, Math.PI * 2);
      ctx!.fillStyle = `rgba(${colour}, ${a.toFixed(3)})`;
      ctx!.fill();
      if (dark && s.r > 1.6) {
        ctx!.beginPath();
        ctx!.arc(x, y, s.r * 3.2, 0, Math.PI * 2);
        ctx!.fillStyle = `rgba(${colour}, ${(a * 0.08).toFixed(3)})`;
        ctx!.fill();
      }
    }

    if (near.length) {
      near.sort((a, b) => a.d - b.d);
      const pts = near.slice(0, MAX_LINKS);
      ctx!.lineWidth = 0.7;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const a = (1 - p.d / LINK) * (dark ? 0.42 : 0.3);
        ctx!.strokeStyle = `rgba(${colour}, ${a.toFixed(3)})`;
        ctx!.beginPath();
        ctx!.moveTo(pointer.ex, pointer.ey);
        ctx!.lineTo(p.x, p.y);
        ctx!.stroke();
        // Join each star to the next nearest, so the shape reads as a constellation.
        const q = pts[i + 1];
        if (q) {
          ctx!.strokeStyle = `rgba(${colour}, ${(a * 0.45).toFixed(3)})`;
          ctx!.beginPath();
          ctx!.moveTo(p.x, p.y);
          ctx!.lineTo(q.x, q.y);
          ctx!.stroke();
        }
      }
    }

    if (meteor) {
      const m = meteor;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.life -= dt;
      const a = Math.max(0, Math.min(1, m.life / 500));
      const g = ctx!.createLinearGradient(m.x, m.y, m.x - m.vx * 220, m.y - m.vy * 220);
      g.addColorStop(0, `rgba(${colour}, ${(0.9 * a).toFixed(3)})`);
      g.addColorStop(1, `rgba(${colour}, 0)`);
      ctx!.strokeStyle = g;
      ctx!.lineWidth = 1.2;
      ctx!.beginPath();
      ctx!.moveTo(m.x, m.y);
      ctx!.lineTo(m.x - m.vx * 220, m.y - m.vy * 220);
      ctx!.stroke();
      if (m.life <= 0 || m.x < -300 || m.y > h + 300) meteor = null;
    } else if (dark && t > nextMeteor) {
      const speed = 0.9 + Math.random() * 0.5;
      meteor = { x: w * (0.45 + Math.random() * 0.55), y: -20, vx: -speed * 0.86, vy: speed * 0.5, life: 1400 };
      nextMeteor = t + 9000 + Math.random() * 9000;
    }
  }

  function loop(t: number) {
    const dt = Math.min(64, t - last);
    last = t;
    draw(t, dt);
    raf = requestAnimationFrame(loop);
  }

  function start() {
    if (still || raf || document.hidden) return;
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }
  function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
  }

  readTheme();
  resize();
  addEventListener("resize", resize);
  new MutationObserver(() => { readTheme(); if (still) draw(0, 0); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
  if (!still) {
    window.addEventListener("pointermove", (e) => {
      if (!pointer.on) { pointer.ex = e.clientX; pointer.ey = e.clientY; }
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.on = true;
    }, { passive: true });
    window.addEventListener("pointerup", (e) => { if (e.pointerType !== "mouse") pointer.on = false; }, { passive: true });
    document.addEventListener("pointerleave", () => { pointer.on = false; });
    addEventListener("blur", () => { pointer.on = false; });
  }
  start();
}
