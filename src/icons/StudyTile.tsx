// Coloured app tiles for games, badges, XP, levels, streaks and MIΛ. Uses the same brand geometry as the line icons.
import { useId } from "react";
import { TILE_DATA, TILE_HUES } from "./iconData";

export type TileName = "target24" | "mental-math" | "sequence-runner" | "grid-match" | "the-rescue" | "word-snap" | "context-clues" | "spelling-bee" | "time-anchor" | "who-am-i" | "memory-match" | "science-sorter" | "charades" | "taboo" | "badge-bronze" | "badge-silver" | "badge-gold" | "badge-elite" | "xp" | "level" | "streak" | "mia";

export function StudyTile({ name, size = 48, className, title }: { name: TileName | string; size?: number; className?: string; title?: string }) {
  const id = useId();
  const tile = TILE_DATA[name];
  if (!tile) return null;
  const [from, to] = TILE_HUES[tile.hue];
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 48 48" className={className ? `ss-tile ${className}` : "ss-tile"} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true} focusable="false">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="11" fill={`url(#${id})`} />
      <rect x=".5" y=".5" width="47" height="47" rx="10.5" fill="none" stroke="#fff" strokeOpacity=".22" />
      <g transform="translate(9 9) scale(1.25)" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        {tile.w ? <path d={tile.w} fill="#fff" fillOpacity=".24" stroke="none" transform="translate(1 1)" /> : null}
        <path d={tile.l} />
      </g>
    </svg>
  );
}
export default StudyTile;
