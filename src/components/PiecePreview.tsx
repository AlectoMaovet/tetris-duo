import { matrixFor } from "../game/constants";
import type { Hand, PieceType } from "../game/types";

export function PiecePreview({ type, hand, small = false, monochrome = false }: { type: PieceType | null; hand: Hand; small?: boolean; monochrome?: boolean }) {
  if (!type) return <div className={`grid ${small ? "h-10" : "h-16"} place-items-center font-mono text-[9px] tracking-[2px] text-white/15`}>EMPTY</div>;
  const matrix = matrixFor(type, 0);
  const cells: { x: number; y: number }[] = [];
  matrix.forEach((row, y) => row.forEach((value, x) => { if (value) cells.push({ x, y }); }));
  const minX = Math.min(...cells.map((cell) => cell.x));
  const maxX = Math.max(...cells.map((cell) => cell.x));
  const minY = Math.min(...cells.map((cell) => cell.y));
  const maxY = Math.max(...cells.map((cell) => cell.y));
  const size = small ? 8 : 13;
  return (
    <div className={`grid ${small ? "h-10" : "h-16"} place-items-center`} aria-label={`${type} tetromino`}>
      <div
        className="grid gap-[2px]"
        style={{ gridTemplateColumns: `repeat(${maxX - minX + 1}, ${size}px)`, gridTemplateRows: `repeat(${maxY - minY + 1}, ${size}px)` }}
      >
        {Array.from({ length: (maxX - minX + 1) * (maxY - minY + 1) }, (_, index) => {
          const x = index % (maxX - minX + 1) + minX;
          const y = Math.floor(index / (maxX - minX + 1)) + minY;
          const filled = cells.some((cell) => cell.x === x && cell.y === y);
          return <span key={index} className="rounded-[2px]" style={{
            background: filled ? monochrome ? "linear-gradient(135deg,#d7dadd,#656b70)" : `linear-gradient(135deg,color-mix(in srgb,var(--${hand}) 75%,white),var(--${hand}))` : "transparent",
            boxShadow: filled ? `0 0 ${small ? 5 : 9}px ${monochrome ? "rgba(255,255,255,.12)" : `rgba(var(--${hand}-rgb),.25)`}` : undefined,
            border: filled ? "1px solid rgba(255,255,255,.22)" : undefined
          }} />;
        })}
      </div>
    </div>
  );
}
