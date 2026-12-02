// The garden: beds and plots, furniture, and the decorations that make the
// place feel tended — flowers, stones, butterflies, and a fence.
import { BEDS, PLOT, POND, STALL, SHED, COMPOST, GARDEN } from './config.js';
import { makeRng } from './random.js';

export function makePlot(bedIndex, col, row, x, y) {
  return {
    id: `b${bedIndex}p${col}`,
    bed: bedIndex, col, row, x, y, w: PLOT.w, h: PLOT.h,
    tilled: false, crop: null, stage: 0, water: 0,
    dryNights: 0, weed: false, aphid: false, withered: false,
    sparkle: 0, // brief shine after watering, for the render
  };
}

export function generateGarden(seed) {
  const rng = makeRng(seed);
  const plots = [];
  BEDS.forEach((bed, bi) => {
    for (let r = 0; r < bed.rows; r += 1) {
      for (let c = 0; c < bed.cols; c += 1) {
        plots.push(makePlot(bi, c, r, bed.x + c * (PLOT.w + PLOT.gap), bed.y + r * (PLOT.h + PLOT.gap)));
      }
    }
  });
  // Decorations scattered on the grass, never on a bed or a path of play.
  const flowers = [];
  for (let i = 0; i < 26; i += 1) {
    flowers.push({
      x: rng.range(GARDEN.x + 8, GARDEN.x + GARDEN.w - 8),
      y: rng.range(GARDEN.y + 8, GARDEN.y + GARDEN.h - 8),
      hue: rng.pick(['#ff8fb3', '#ffd166', '#c084fc', '#ffffff', '#ff9e7d']),
      phase: rng.range(0, Math.PI * 2),
    });
  }
  const stones = [];
  for (let i = 0; i < 10; i += 1) {
    stones.push({ x: rng.range(230, 1040), y: rng.range(100, 690), r: rng.range(3, 7) });
  }
  const butterflies = [];
  for (let i = 0; i < 3; i += 1) {
    butterflies.push({
      x: rng.range(300, 1000), y: rng.range(140, 640),
      vx: rng.range(-14, 14), vy: rng.range(-10, 10),
      hue: rng.pick(['#ffd166', '#ff8fb3', '#a78bfa']), phase: rng.range(0, Math.PI * 2),
    });
  }
  const clouds = [];
  for (let i = 0; i < 5; i += 1) {
    clouds.push({ x: rng.range(0, 1280), y: rng.range(8, 60), s: rng.range(46, 110), v: rng.range(3, 8) });
  }
  return { plots, flowers, stones, butterflies, clouds, rng };
}

export function plotAt(garden, x, y) {
  for (const p of garden.plots) {
    if (x >= p.x - 4 && x <= p.x + p.w + 4 && y >= p.y - 4 && y <= p.y + p.h + 4) return p;
  }
  return null;
}

export function plotCentre(p) {
  return { x: p.x + p.w / 2, y: p.y + p.h / 2 };
}

export function inRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

export const FURNITURE = { POND, STALL, SHED, COMPOST };

export function isWalkable(x, y) {
  // The gardener walks the paths, never through a bed or a building.
  if (x < GARDEN.x + 6 || x > GARDEN.x + GARDEN.w - 6) return false;
  if (y < GARDEN.y + 6 || y > GARDEN.y + GARDEN.h - 6) return false;
  for (const bed of BEDS) {
    const bx = bed.x - 10, by = bed.y - 10;
    const bw = bed.cols * PLOT.w + (bed.cols - 1) * PLOT.gap + 20;
    const bh = bed.rows * PLOT.h + (bed.rows - 1) * PLOT.gap + 20;
    if (x > bx && x < bx + bw && y > by && y < by + bh) return false;
  }
  for (const r of [POND, STALL, SHED, COMPOST]) {
    if (x > r.x - 6 && x < r.x + r.w + 6 && y > r.y - 6 && y < r.y + r.h + 6) return false;
  }
  return true;
}
