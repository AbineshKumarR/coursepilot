import { useEffect, useRef } from "react";

interface UnderwaterCausticsCanvasProps {
  className?: string;
}

export default function UnderwaterCausticsCanvas({
  className = "",
}: UnderwaterCausticsCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const simCanvas = document.createElement("canvas");
    const simCtx = simCanvas.getContext("2d");
    if (!simCtx) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    let width = 1;
    let height = 1;
    let simW = 128;
    let simH = 72;
    let isMobile = false;
    let imageData: ImageData;
    let pixels: Uint8ClampedArray;
    let rafId: number | null = null;
    let lastTime = 0;
    let elapsed = 1.8; // Start on an organic non-zero phase
    let accumDraw = 0;

    const updateDimensions = () => {
      const parent = canvas.parentElement;
      const rect = parent
        ? parent.getBoundingClientRect()
        : canvas.getBoundingClientRect();

      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      isMobile = width < 768;

      const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";

      // Low-res offscreen caustic buffer upscaled smoothly for organic soft refraction
      const aspect = width / height;
      simW = isMobile ? 88 : 148;
      simH = Math.max(48, Math.min(112, Math.round(simW / Math.max(0.5, aspect))));

      simCanvas.width = simW;
      simCanvas.height = simH;
      imageData = simCtx.createImageData(simW, simH);
      pixels = imageData.data;
    };

    const renderFrame = (timeSec: number) => {
      const aspect = width / height;
      const maxAlpha = isMobile ? 44 : 52; // Subtle ~17-20% peak cyan-blue filaments preserving white text contrast
      const invW = 1 / simW;
      const invH = 1 / simH;

      let ptr = 0;
      for (let py = 0; py < simH; py++) {
        const v = py * invH;
        // Gentle vertical light attenuation (stronger near upper water surface, softer deeper)
        const depthAtten = 1.0 - v * 0.22;

        for (let px = 0; px < simW; px++) {
          const u = px * invW * aspect;

          // Domain-warped coordinates mimic sunlit refraction through shifting surface ripples
          const warpX =
            u * 2.5 +
            Math.sin(v * 2.4 + timeSec * 0.36) * 0.48 +
            Math.cos(u * 1.55 - timeSec * 0.27) * 0.32;
          const warpY =
            v * 2.5 +
            Math.cos(u * 2.35 - timeSec * 0.33) * 0.48 +
            Math.sin(v * 1.75 + timeSec * 0.24) * 0.32;

          // Intersecting caustic web filaments (continuous light ribbons + bright nodes)
          const waveA =
            1 - Math.abs(Math.sin(warpX * 2.0 + Math.cos(warpY * 1.85 + timeSec * 0.46)));
          const waveB =
            1 - Math.abs(Math.sin(warpY * 2.15 - Math.cos(warpX * 1.9 - timeSec * 0.39)));

          const ribbonA = Math.pow(waveA, 4.4);
          const ribbonB = Math.pow(waveB, 4.4);
          let intensity = Math.max(ribbonA, ribbonB) * 0.72 + ribbonA * ribbonB * 0.28;

          if (!isMobile) {
            const waveC =
              1 - Math.abs(Math.sin((warpX + warpY) * 1.45 + timeSec * 0.3));
            intensity = Math.min(1, intensity * 0.8 + Math.pow(waveC, 5.0) * 0.26);
          }

          // Slow large-scale drift modulation so shimmer never looks uniform or mechanical
          const driftMask =
            0.7 + 0.3 * Math.sin(u * 1.15 - v * 0.85 + timeSec * 0.22);
          const lum = Math.min(1, intensity * driftMask * depthAtten);

          // Soft lighter-blue to cyan caustic highlight
          pixels[ptr] = 148 + Math.round(lum * 42); // R: 148..190
          pixels[ptr + 1] = 222 + Math.round(lum * 30); // G: 222..252
          pixels[ptr + 2] = 255; // B: 255
          pixels[ptr + 3] = Math.round(lum * maxAlpha);
          ptr += 4;
        }
      }

      simCtx.putImageData(imageData, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(simCanvas, 0, 0, width, height);
    };

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const tick = (now: number) => {
      if (document.visibilityState === "hidden") {
        lastTime = now;
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      if (lastTime === 0) lastTime = now;
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;
      accumDraw += dt;

      // Throttle mobile redraw rate slightly (~30fps) for battery efficiency
      const frameInterval = isMobile ? 0.032 : 0;
      if (accumDraw >= frameInterval) {
        accumDraw = 0;
        renderFrame(elapsed);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const syncAnimationState = () => {
      stopLoop();
      if (motionQuery.matches) {
        renderFrame(elapsed);
      } else {
        lastTime = 0;
        accumDraw = 0;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handleResize = () => {
      updateDimensions();
      if (motionQuery.matches) {
        renderFrame(elapsed);
      }
    };

    updateDimensions();
    syncAnimationState();

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(handleResize)
        : null;

    if (resizeObserver && canvas.parentElement) {
      resizeObserver.observe(canvas.parentElement);
    }

    window.addEventListener("resize", handleResize);
    motionQuery.addEventListener("change", syncAnimationState);

    return () => {
      stopLoop();
      resizeObserver?.disconnect();
      window.removeEventListener("resize", handleResize);
      motionQuery.removeEventListener("change", syncAnimationState);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-0 block h-full w-full ${className}`}
    />
  );
}
