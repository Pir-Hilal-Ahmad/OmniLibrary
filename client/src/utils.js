// Curated spine/cover colours: all dark enough for white text, all from one family.
const COLORS = ['#0E6E7E', '#9C3D2E', '#2F4B7C', '#5B3A66', '#2F6B4F', '#A06A0B', '#6E2A38', '#34495E', '#1F5C73', '#7A4A1E'];

export function hash(str = '') {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 2654435761) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519) >>> 0;
  return (h ^ (h >>> 13)) >>> 0;
}

export const spineColor = (title) => COLORS[hash(title) % COLORS.length];
