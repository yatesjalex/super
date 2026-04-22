// Branded 4-color palette for offer tiles. Mirrors the design's "Logo palette
// is locked to Super: pink / purple / blue + deep-ink" rule so the page reads
// as one system instead of a rainbow. Picks a stable color per offer id.

export type TilePalette = { bg: string; fg: string };

const PALETTE: readonly TilePalette[] = [
  { bg: '#EC1E79', fg: '#FFFFFF' }, // pink
  { bg: '#7C3AED', fg: '#FFFFFF' }, // purple
  { bg: '#2563EB', fg: '#FFFFFF' }, // blue
  { bg: '#141416', fg: '#FFFFFF' }, // deep-ink
] as const;

export function tileColorForId(id: string): TilePalette {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  const idx = Math.abs(hash) % PALETTE.length;
  return PALETTE[idx]!;
}

export function tileLetterForTitle(title: string): string {
  const trimmed = title.trim();
  return trimmed.length > 0 ? trimmed[0]!.toUpperCase() : '?';
}
