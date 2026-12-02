// The screenshot scenes behind ?shot=start|summer|harvest|dusk. Each one
// plays the real rules forward from a fresh garden — tilling, planting,
// watering, sleeping, harvesting, selling — steered by a simple autopilot
// that walks the gardener to each plot and uses the same tools a player
// would, so the frame is what a real game looks like, and the same seed
// always gives the same frame.
import { PLAYER, CROPS, CROP_ORDER, POND, STALL, GOAL_COINS, TOTAL_DAYS, seasonOf } from './config.js';
import { dist } from './random.js';
import { isWalkable } from './world.js';
import { runNight, waterPlot } from './crops.js';
import { selectTool, useAt } from './player.js';
import { buySeed } from './economy.js';

const STEP = 1 / 30;
const SCREEN_PLAY = 'play';
const SCREEN_WIN = 'win';

// Walk the gardener toward (x, y). The beds are long walls, so a greedy
// step gets stuck sliding along one; instead find a path on a coarse grid
// over the walkable paths (breadth-first, four neighbours) and follow its
// waypoints, each a short step the collision rules allow.
const GRID = 16;
const GRID_X0 = 216, GRID_Y0 = 84, GRID_X1 = 1068, GRID_Y1 = 700;
function gridWalkable(gx, gy) {
  return isWalkable(GRID_X0 + gx * GRID, GRID_Y0 + gy * GRID);
}
function nearestNode(x, y) {
  const gx = Math.round((x - GRID_X0) / GRID);
  const gy = Math.round((y - GRID_Y0) / GRID);
  const nx = Math.max(0, Math.min(Math.floor((GRID_X1 - GRID_X0) / GRID), gx));
  const ny = Math.max(0, Math.min(Math.floor((GRID_Y1 - GRID_Y0) / GRID), gy));
  return [nx, ny];
}
function findPath(sx, sy, tx, ty) {
  const [snx, sny] = nearestNode(sx, sy);
  const [tnx, tny] = nearestNode(tx, ty);
  const cols = Math.floor((GRID_X1 - GRID_X0) / GRID) + 1;
  const rows = Math.floor((GRID_Y1 - GRID_Y0) / GRID) + 1;
  const key = (x, y) => y * cols + x;
  const prev = new Map();
  const seen = new Set([key(snx, sny)]);
  const queue = [[snx, sny]];
  // The start may sit on a non-walkable point (the spawn is at the fence):
  // seed the search from the nearest walkable cell instead.
  if (!gridWalkable(snx, sny)) {
    let best = null, bestD = Infinity;
    for (let gy = 0; gy < rows; gy += 1) {
      for (let gx = 0; gx < cols; gx += 1) {
        if (!gridWalkable(gx, gy)) continue;
        const d = Math.hypot(gx - snx, gy - sny);
        if (d < bestD) { bestD = d; best = [gx, gy]; }
      }
    }
    if (!best) return [];
    queue[0] = best;
    seen.clear();
    seen.add(key(best[0], best[1]));
  }
  while (queue.length > 0) {
    const [cx, cy] = queue.shift();
    if (cx === tnx && cy === tny) {
      const path = [];
      let cur = [cx, cy];
      while (cur) {
        path.unshift([GRID_X0 + cur[0] * GRID, GRID_Y0 + cur[1] * GRID]);
        cur = prev.get(key(cur[0], cur[1]));
      }
      return path;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (seen.has(key(nx, ny)) || !gridWalkable(nx, ny)) continue;
      seen.add(key(nx, ny));
      prev.set(key(nx, ny), [cx, cy]);
      queue.push([nx, ny]);
    }
  }
  return [];
}
function walkTo(state, x, y) {
  const p = state.player;
  const path = findPath(p.x, p.y, x, y);
  const points = [...path, [x, y]];
  for (const [wx, wy] of points) {
    let guard = 0;
    while (dist(p.x, p.y, wx, wy) > 6 && guard++ < 2000) {
      const dx = wx - p.x, dy = wy - p.y;
      const len = Math.hypot(dx, dy) || 1;
      const step = Math.min(PLAYER.speed * STEP, len);
      const nx = p.x + (dx / len) * step;
      const ny = p.y + (dy / len) * step;
      if (isWalkable(nx, p.y)) p.x = nx;
      if (isWalkable(p.x, ny)) p.y = ny;
      p.facing = Math.atan2(dy, dx);
      p.bob += STEP * 9;
      if (!isWalkable(nx, p.y) && !isWalkable(p.x, ny)) break;
    }
  }
}

// Stand on the path below a plot (or left of a building) and use the tool.
function approachPlot(state, plot) {
  walkTo(state, plot.x + plot.w / 2, plot.y + plot.h + 30);
}
function approachRect(state, r) {
  walkTo(state, r.x - 30, r.y + r.h / 2);
}
function usePlot(state, plot) {
  approachPlot(state, plot);
  useAt(state, plot.x + plot.w / 2, plot.y + plot.h / 2);
}
function useTool(state, toolId) {
  selectTool(state, toolId);
}
function refill(state) {
  if (state.water >= 10) return;
  approachRect(state, POND);
  useAt(state, POND.x + POND.w / 2, POND.y + POND.h / 2);
}
function sell(state) {
  approachRect(state, STALL);
  useAt(state, STALL.x + STALL.w / 2, STALL.y + STALL.h / 2);
}
function tillAll(state) {
  useTool(state, 'hoe');
  for (const plot of state.garden.plots) {
    if (!plot.tilled) usePlot(state, plot);
  }
}
function waterAll(state) {
  // Water the growing beds without picking anything: ripe crops stay on
  // the vine for the screenshot, as a player watering would leave them.
  useTool(state, 'can');
  for (const plot of state.garden.plots) {
    if (plot.crop && !plot.withered && plot.stage < CROPS[plot.crop].days && plot.water < 95) {
      if (state.water <= 0) refill(state);
      approachPlot(state, plot);
      waterPlot(state, plot);
    }
  }
}
function harvestAll(state) {
  for (const plot of state.garden.plots) {
    if (plot.crop && plot.stage >= CROPS[plot.crop].days) usePlot(state, plot);
  }
}
function clearTrouble(state) {
  useTool(state, 'hoe');
  for (const plot of state.garden.plots) {
    if (plot.weed || plot.withered) usePlot(state, plot);
  }
  for (const plot of state.garden.plots) {
    if (plot.aphid) usePlot(state, plot);
  }
}
function plantRow(state, kinds) {
  // kinds: one crop per empty tilled plot, in bed order.
  let i = 0;
  for (const plot of state.garden.plots) {
    if (i >= kinds.length) break;
    if (plot.tilled && !plot.crop && !plot.weed) {
      useTool(state, `seed:${kinds[i]}`);
      usePlot(state, plot);
      i += 1;
    }
  }
  return i;
}
function restock(state) {
  const want = { tomato: 6, carrot: 4, pumpkin: 3, sunflower: 3, strawberry: 3 };
  for (const kind of CROP_ORDER) {
    while ((state.seeds[kind] ?? 0) < want[kind] && state.coins >= CROPS[kind].seedPrice) {
      buySeed(state, kind);
    }
  }
}
function advanceDay(state) {
  state.nightReport = runNight(state);
  state.day += 1;
  state.dayPhase = 0.12;
  state.elapsed += 40;
}

// One full day of gardening: harvest, sell, restock, clear trouble,
// replant the empty beds, water everything, sleep.
function fullDay(state) {
  clearTrouble(state);
  harvestAll(state);
  sell(state);
  restock(state);
  tillAll(state);
  const season = seasonOf(state.day);
  const plan = [];
  for (let i = 0; i < 24; i += 1) {
    plan.push(i % 5 === 0 ? 'pumpkin' : i % 5 === 1 ? 'carrot' : i % 5 === 2 ? 'strawberry' : i % 5 === 3 ? 'sunflower' : season.bonus);
  }
  plantRow(state, plan);
  waterAll(state);
  if (state.day < TOTAL_DAYS) advanceDay(state);
}

function say(state, text) {
  state.toasts.push({ text, t: 0, life: 99 });
}

/**
 * Set `state` to the named scene and return the screen to draw and the
 * light of the day (0 morning … 1 dusk).
 */
export function stageShot(state, name) {
  state.elapsed = 12.5;
  // A staged scene is one still frame: clear anything the live loop would
  // have aged away — old toasts, floating harvest text, water sparkles —
  // so the frame shows one moment, not the whole week at once.
  state.toasts = [];
  state.floats = [];
  for (const plot of state.garden.plots) plot.sparkle = 0;
  if (name === 'summer') {
    // Days 1–9 played through, then a lush Summer morning.
    stageStart(state);
    for (let d = state.day; d < 10; d += 1) fullDay(state);
    useTool(state, 'can');
    const plot = state.garden.plots[13];
    approachPlot(state, plot);
    state.player.swing = 0.18;
    state.player.swingX = plot.x + plot.w / 2;
    state.player.swingY = plot.y + plot.h / 2;
    state.floats = [];
    for (const p of state.garden.plots) p.sparkle = 0;
    say(state, 'Day 10 — Summer: the beds are bursting. Keep watering!');
    return { screen: SCREEN_PLAY, phase: 0.5 };
  }
  if (name === 'harvest') {
    stageStart(state);
    for (let d = state.day; d < 17; d += 1) fullDay(state);
    // A big Autumn harvest morning: pick everything ripe, basket full,
    // refill the can, and stand by the stall to sell.
    harvestAll(state);
    refill(state);
    useTool(state, 'can');
    approachRect(state, STALL);
    state.player.facing = 0;
    state.floats = [];
    for (const plot of state.garden.plots) plot.sparkle = 0;
    say(state, 'Day 17 — Autumn: a full basket heads to the stall.');
    return { screen: SCREEN_PLAY, phase: 0.65 };
  }
  if (name === 'dusk') {
    stageStart(state);
    for (let d = state.day; d < TOTAL_DAYS; d += 1) fullDay(state);
    // The last day: harvest everything, sell it, and let the festival come.
    harvestAll(state);
    sell(state);
    useTool(state, 'can');
    const plot = state.garden.plots[1];
    approachPlot(state, plot);
    state.player.swing = 0.18;
    state.dayPhase = 0.92;
    state.screen = state.earned >= GOAL_COINS ? SCREEN_WIN : SCREEN_PLAY;
    state.floats = [];
    for (const p of state.garden.plots) p.sparkle = 0;
    return { screen: state.screen, phase: 0.92 };
  }
  stageStart(state);
  state.floats = [];
  for (const p of state.garden.plots) p.sparkle = 0;
  say(state, 'Day 3 — Spring: tomatoes are nearly ripe. Water everything!');
  return { screen: SCREEN_PLAY, phase: 0.2 };
}

// The opening days, shared by every later scene: till all four beds, plant
// a mixed first sowing, water, and sleep twice, so Day 3 shows crops at
// several stages of growth in every bed at once. The staged garden starts
// with a full seed pouch (24 seeds, one per plot) so no bed sits empty.
function stageStart(state) {
  tillAll(state);
  state.seeds = { tomato: 8, carrot: 5, pumpkin: 3, sunflower: 4, strawberry: 4 };
  useTool(state, 'seed:tomato');
  for (let i = 0; i < 6; i += 1) usePlot(state, state.garden.plots[i]);
  useTool(state, 'seed:carrot');
  for (let i = 6; i < 10; i += 1) usePlot(state, state.garden.plots[i]);
  useTool(state, 'seed:sunflower');
  for (let i = 10; i < 12; i += 1) usePlot(state, state.garden.plots[i]);
  waterAll(state);
  advanceDay(state);
  clearTrouble(state);
  useTool(state, 'seed:strawberry');
  for (let i = 12; i < 14; i += 1) usePlot(state, state.garden.plots[i]);
  useTool(state, 'seed:pumpkin');
  for (let i = 14; i < 16; i += 1) usePlot(state, state.garden.plots[i]);
  // The fourth bed, sown on Day 2: one of each crop, a night behind the rest.
  useTool(state, 'seed:sunflower');
  for (const i of [16, 21]) usePlot(state, state.garden.plots[i]);
  useTool(state, 'seed:strawberry');
  for (const i of [17, 22]) usePlot(state, state.garden.plots[i]);
  useTool(state, 'seed:tomato');
  for (const i of [18, 23]) usePlot(state, state.garden.plots[i]);
  useTool(state, 'seed:pumpkin');
  usePlot(state, state.garden.plots[19]);
  useTool(state, 'seed:carrot');
  usePlot(state, state.garden.plots[20]);
  waterAll(state);
  advanceDay(state);
  waterAll(state);
  useTool(state, 'can');
  const plot = state.garden.plots[2];
  approachPlot(state, plot);
  state.player.swing = 0.18;
  state.player.swingX = plot.x + plot.w / 2;
  state.player.swingY = plot.y + plot.h / 2;
}
