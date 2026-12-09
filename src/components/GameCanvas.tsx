import { useEffect, useRef } from "react";
import type { DuoEngine } from "../game/engine";
import { GameRenderer } from "../game/renderer";

export function GameCanvas({ engine }: { engine: DuoEngine }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!canvasRef.current) return;
    const renderer = new GameRenderer(canvasRef.current, engine);
    let animation = 0;
    const draw = (now: number) => {
      renderer.draw(now);
      animation = requestAnimationFrame(draw);
    };
    animation = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animation);
  }, [engine]);
  return <canvas ref={canvasRef} className="block h-auto w-full" aria-label="TETRIS DUO shared 20-row playfield" />;
}
