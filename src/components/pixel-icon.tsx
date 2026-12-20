import { cn } from "@/lib/utils"

// Icons are drawn on an 8 x 8 grid, like a small pixel display. "#" is a lit cell.
const GLYPHS = {
  play: ["..#.....", "..##....", "..###...", "..####..", "..####..", "..###...", "..##....", "..#....."],
  pause: ["........", ".##..##.", ".##..##.", ".##..##.", ".##..##.", ".##..##.", ".##..##.", "........"],
  check: ["........", "......#.", ".....##.", "#...##..", "##.##...", ".###....", "..#.....", "........"],
  plus: ["...##...", "...##...", "...##...", "########", "########", "...##...", "...##...", "...##..."],
  back: ["#.....#.", "#....##.", "#...###.", "#..####.", "#..####.", "#...###.", "#....##.", "#.....#."],
  forward: [".#.....#", ".##....#", ".###...#", ".####..#", ".####..#", ".###...#", ".##....#", ".#.....#"],
} as const

export type PixelGlyph = keyof typeof GLYPHS

interface PixelIconProps {
  name: PixelGlyph
  /** Rendered size in pixels. Multiples of 8 stay crisp. */
  size?: number
  className?: string
}

export function PixelIcon({ name, size = 16, className }: PixelIconProps) {
  return (
    <svg
      viewBox="0 0 8 8"
      width={size}
      height={size}
      fill="currentColor"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      {GLYPHS[name].flatMap((row, y) =>
        [...row].map((cell, x) =>
          cell === "#" ? <rect key={`${x}-${y}`} x={x + 0.08} y={y + 0.08} width={0.84} height={0.84} /> : null,
        ),
      )}
    </svg>
  )
}
