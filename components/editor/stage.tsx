"use client";

import { useEffect, useRef } from "react";
import { Canvas } from "fabric";

export const STAGE_WIDTH = 960;
export const STAGE_HEIGHT = 540;

const Stage = ({ canvas }: { canvas: Canvas | null }) => {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = container.current;
    if (!canvas || !element) return;

    const fit = () => {
      if (canvas.disposed) return;
      const scale = Math.min((element.clientWidth - 32) / canvas.width, (element.clientHeight - 32) / canvas.height);
      canvas.setDimensions({ width: canvas.width * scale, height: canvas.height * scale }, { cssOnly: true });
    };

    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    return () => observer.disconnect();
  });

  return (
    <div ref={container} className="bg-stage flex min-h-0 items-center justify-center overflow-hidden p-4">
      <div className="bg-white shadow-[0_0_0_1px_var(--color-line),0_24px_60px_rgba(0,0,0,0.45)]">
        <canvas id="canvas" />
      </div>
    </div>
  );
};

export default Stage;
