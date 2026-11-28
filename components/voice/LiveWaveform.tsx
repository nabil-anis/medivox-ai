"use client";

import { useEffect, useRef } from "react";

/** Live oscilloscope view of the microphone signal. */
export function LiveWaveform({ analyser, active, label }: { analyser: AnalyserNode; active: boolean; label: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const data = new Float32Array(analyser.fftSize);
    let raf = 0;
    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const styles = getComputedStyle(document.documentElement);
      ctx.strokeStyle = styles.getPropertyValue("--border").trim() || "#ccc";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();
      analyser.getFloatTimeDomainData(data);
      ctx.strokeStyle = active ? styles.getPropertyValue("--accent").trim() || "#D97757" : styles.getPropertyValue("--muted").trim();
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < data.length; i++) {
        const x = (i / (data.length - 1)) * w;
        const y = h / 2 - Math.max(-1, Math.min(1, data[i]! * 2.5)) * (h / 2 - 4);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [analyser, active]);

  return (
    <canvas
      ref={canvasRef}
      className="h-28 w-full rounded-xl border border-border bg-bg"
      role="img"
      aria-label={label}
      data-testid="live-waveform"
    />
  );
}
