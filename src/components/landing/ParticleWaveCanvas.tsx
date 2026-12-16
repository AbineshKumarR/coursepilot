import { useEffect, useRef } from "react";

interface ParticleWaveCanvasProps {
  className?: string;
  fixed?: boolean;
}

const TWO_PI = Math.PI * 2;
const ALPHA_BUCKETS = 8;
const MIN_ALPHA = 0.08;
const MAX_ALPHA = 0.58;

export default function ParticleWaveCanvas({
  className = "",
  fixed = false,
}: ParticleWaveCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    let width = 0;
    let height = 0;
    let dpr = 1;
    let cols = 0;
    let rows = 0;
    let rafId: number | null = null;
    let lastTime = 0;
    let elapsed = 0;

    // Preallocated bucket arrays to avoid per-frame garbage collection
    const bucketX: number[][] = Array.from({ length: ALPHA_BUCKETS }, () => []);
    const bucketY: number[][] = Array.from({ length: ALPHA_BUCKETS }, () => []);
    const bucketR: number[][] = Array.from({ length: ALPHA_BUCKETS }, () => []);

    const updateDimensions = () => {
      if (fixed) {
        width = Math.max(1, window.innerWidth || document.documentElement.clientWidth || 1);
        height = Math.max(1, window.innerHeight || document.documentElement.clientHeight || 1);
      } else {
        const parent = canvas.parentElement;
        const rect = parent
          ? parent.getBoundingClientRect()
          : canvas.getBoundingClientRect();

        width = Math.max(1, Math.floor(rect.width));
        height = Math.max(1, Math.floor(rect.height));
      }
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Adapt particle grid density cleanly across mobile, tablet, and desktop
      if (width < 640) {
        cols = Math.max(20, Math.min(30, Math.floor(width / 16)));
        rows = Math.max(12, Math.min(18, Math.floor(height / 36)));
      } else if (width < 1024) {
        cols = Math.max(28, Math.min(44, Math.floor(width / 22)));
        rows = Math.max(14, Math.min(22, Math.floor(height / 34)));
      } else {
        cols = Math.max(38, Math.min(62, Math.floor(width / 24)));
        rows = Math.max(16, Math.min(26, Math.floor(height / 32)));
      }
    };

    const renderFrame = (timeSec: number) => {
      ctx.clearRect(0, 0, width, height);

      for (let b = 0; b < ALPHA_BUCKETS; b++) {
        bucketX[b].length = 0;
        bucketY[b].length = 0;
        bucketR[b].length = 0;
      }

      const cx = width * 0.5;
      const horizonY = height * 0.34;
      const fieldDepth = height * 0.72;
      const baseSpread = Math.max(width * 1.38, 420);
      const amplitude = Math.min(Math.max(height * 0.055, 16), 44);
      const colDenom = Math.max(cols - 1, 1);
      const rowDenom = Math.max(rows - 1, 1);

      for (let r = 0; r < rows; r++) {
        // Depth from 0 (far horizon) to 1 (near foreground)
        const nz = r / rowDenom;
        // Perspective curve compresses rows smoothly toward the horizon
        const perspective = 0.28 + 0.72 * Math.pow(nz, 1.35);
        const rowBaseY = horizonY + nz * fieldDepth;
        const rowWidth = baseSpread * perspective;
        const dotRadius = (0.75 + 1.25 * perspective) * (width < 640 ? 0.9 : 1);

        // Edge fade along near and far rows
        const depthFade =
          Math.min(1, nz * 3.2) * Math.min(1, (1.05 - nz) * 4.0);

        for (let c = 0; c < cols; c++) {
          const nx = c / colDenom - 0.5; // -0.5 .. 0.5
          const px = cx + nx * rowWidth;

          // Skip dots projected outside horizontal bounds
          if (px < -6 || px > width + 6) continue;

          // Layered sine waves with varied frequencies and phase offsets
          const wavePrimary = Math.sin(nx * 6.8 + timeSec * 1.1 + nz * 3.2);
          const waveSecondary = Math.sin(
            nx * 12.4 - timeSec * 0.75 + nz * 5.6
          );
          const waveCross = Math.cos(
            nz * 7.2 + timeSec * 0.9 + Math.sin(nx * 3.4) * 0.65
          );

          const combined =
            wavePrimary * 0.55 + waveSecondary * 0.27 + waveCross * 0.18;

          const py = rowBaseY + combined * amplitude * perspective;

          if (py < -6 || py > height + 6) continue;

          // Subtle horizontal edge fade + wave-crest luminance modulation
          const edgeFade = Math.max(0, 1 - Math.pow(Math.abs(nx) * 2, 3));
          const crestBoost = (combined + 1) * 0.5; // 0 .. 1
          const alpha =
            (MIN_ALPHA + (MAX_ALPHA - MIN_ALPHA) * (0.35 + 0.65 * crestBoost)) *
            depthFade *
            edgeFade *
            (0.45 + 0.55 * perspective);

          if (alpha <= 0.02) continue;

          const normalizedAlpha = Math.min(
            1,
            Math.max(0, (alpha - 0.02) / (MAX_ALPHA - 0.02))
          );
          const bucketIdx = Math.min(
            ALPHA_BUCKETS - 1,
            Math.floor(normalizedAlpha * ALPHA_BUCKETS)
          );

          bucketX[bucketIdx].push(px);
          bucketY[bucketIdx].push(py);
          bucketR[bucketIdx].push(dotRadius);
        }
      }

      // Draw each alpha band in a single batched path
      for (let b = 0; b < ALPHA_BUCKETS; b++) {
        const xs = bucketX[b];
        const count = xs.length;
        if (count === 0) continue;

        const ys = bucketY[b];
        const rs = bucketR[b];
        const bucketAlpha =
          0.03 + ((b + 0.5) / ALPHA_BUCKETS) * (MAX_ALPHA - 0.03);

        ctx.fillStyle = `rgba(255, 255, 255, ${bucketAlpha.toFixed(3)})`;
        ctx.beginPath();
        for (let i = 0; i < count; i++) {
          const x = xs[i];
          const y = ys[i];
          const rad = rs[i];
          ctx.moveTo(x + rad, y);
          ctx.arc(x, y, rad, 0, TWO_PI);
        }
        ctx.fill();
      }
    };

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const tick = (now: number) => {
      if (document.visibilityState === "hidden") {
        stopLoop();
        return;
      }

      if (lastTime === 0) lastTime = now;
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      renderFrame(elapsed);
      rafId = window.requestAnimationFrame(tick);
    };

    const syncAnimationState = () => {
      stopLoop();
      if (motionQuery.matches || document.visibilityState === "hidden") {
        if (motionQuery.matches) {
          renderFrame(0);
        }
      } else {
        lastTime = 0;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handleResize = () => {
      updateDimensions();
      if (motionQuery.matches) {
        renderFrame(0);
      }
    };

    updateDimensions();
    syncAnimationState();

    const resizeObserver =
      !fixed && typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(handleResize)
        : null;

    if (resizeObserver && canvas.parentElement) {
      resizeObserver.observe(canvas.parentElement);
    }

    window.addEventListener("resize", handleResize);
    document.addEventListener("visibilitychange", syncAnimationState);
    motionQuery.addEventListener("change", syncAnimationState);

    return () => {
      stopLoop();
      resizeObserver?.disconnect();
      window.removeEventListener("resize", handleResize);
      document.removeEventListener("visibilitychange", syncAnimationState);
      motionQuery.removeEventListener("change", syncAnimationState);
    };
  }, [fixed]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none ${
        fixed ? "fixed" : "absolute"
      } inset-0 z-0 block h-full w-full ${className}`}
    />
  );
}
