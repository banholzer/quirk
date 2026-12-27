// The drawings: player tiles, tally marks and icons, all as inline SVG.

// Colour and shape per player. Neighbours differ clearly in both.
export const TILES = [
  { color: 'red', shape: 'sun' },
  { color: 'blue', shape: 'circle' },
  { color: 'yellow', shape: 'square' },
  { color: 'green', shape: 'clover' },
  { color: 'violet', shape: 'diamond' },
  { color: 'orange', shape: 'star' },
];

const star = (points, outer, inner) => {
  const step = Math.PI / points;
  return Array.from({ length: points * 2 }, (_, i) => {
    const r = i % 2 ? inner : outer;
    return `${(20 + r * Math.sin(i * step)).toFixed(1)},${(20 - r * Math.cos(i * step)).toFixed(1)}`;
  }).join(' ');
};

const SHAPES = {
  circle: '<circle cx="20" cy="20" r="11.5"/>',
  square: '<rect x="9.5" y="9.5" width="21" height="21" rx="1.5"/>',
  diamond: '<path d="M20 6.5 33.5 20 20 33.5 6.5 20Z"/>',
  sun: `<polygon points="${star(8, 14, 7.5)}"/>`,
  star: '<path d="M8 8Q20 15 32 8 25 20 32 32 20 25 8 32 15 20 8 8Z"/>',
  clover: '<path d="M20 20C13 14 14 6.5 20 6.500S27 14 20 20C26 13 33.5 14 33.5 20S26 27 20 20C27 26 26 33.5 20 33.500S13 26 20 20C14 27 6.5 26 6.5 20S14 13 20 20Z"/>',
};

export const shape = (tile) =>
  `<svg class="shape" viewBox="0 0 40 40" aria-hidden="true" style="color:var(--${TILES[tile].color})"><g fill="currentColor">${SHAPES[TILES[tile].shape]}</g></svg>`;

export const stone = (tile) => `<span class="stone">${shape(tile)}</span>`;

// Marks are a little uneven, like drawn by hand, but always in the same way.
const wobble = (seed) => ((Math.abs(Math.sin(seed * 12.9898) * 43758.5453) % 1) - 0.5) * 2.4;

function mark(index) {
  const position = index % 5;
  if (position === 4) return `M1.5 ${(21 + wobble(index)).toFixed(1)} 28.5 ${(9 + wobble(index + 50)).toFixed(1)}`;
  const x = 5 + position * 6.7;
  return `M${(x + wobble(index)).toFixed(1)} 3.5 ${(x + wobble(index + 90)).toFixed(1)} 26.5`;
}

// Tally marks in bundles of five. Marks from `from` on are drawn in.
export function tally(count, from = count) {
  const bundles = [];
  for (let start = 0; start < count; start += 5) {
    const marks = [];
    for (let i = start; i < Math.min(start + 5, count); i++) {
      marks.push(`<path d="${mark(i)}" pathLength="1"${i >= from ? ` class="new" style="animation-delay:${(i - from) * 45}ms"` : ''}/>`);
    }
    bundles.push(`<svg viewBox="0 0 30 30">${marks.join('')}</svg>`);
  }
  return `<span class="tally" aria-hidden="true">${bundles.join('')}</span>`;
}

const icon = (paths) =>
  `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

const SPEAKER = '<path d="M4 9.500v5h3.500L12 18.500v-13L7.5 9.500Z" fill="currentColor"/>';
export const ICONS = {
  speech: icon('<path d="M4 5h16v11h-9l-4.5 4V16H4Z"/><path d="M8.5 9.200h7M8.5 12.200h4.5"/>'),
  sound: icon(`${SPEAKER}<path d="M15.5 9.500a3.5 3.5 0 0 1 0 5M18 7a7 7 0 0 1 0 10"/>`),
  off: icon(`${SPEAKER}<path d="m16 9.5 5 5m0-5-5 5"/>`),
  undo: icon('<path d="M8.5 5 4 9.5 8.5 14"/><path d="M4.5 9.500H14a5 5 0 0 1 0 10H9.5"/>'),
};
