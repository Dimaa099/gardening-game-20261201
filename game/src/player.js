// The gardener: Mira, straw hat and watering can in hand. She walks the
// paths, never through a bed, and her tool works on whatever she clicks
// within reach — a plot, the pond, the stall, or the shed.
import { PLAYER, TOOLS, CROPS, CAN, POND, STALL, SHED, COMPOST } from './config.js';
import { plotAt, plotCentre, inRect, isWalkable } from './world.js';
import { plantSeed, waterPlot, harvestPlot, hoePlot, shooAphids, isMature } from './crops.js';
import { clamp, dist } from './random.js';

export function createPlayer(spawn) {
  return {
    x: spawn.x, y: spawn.y, facing: -Math.PI / 2, moving: false,
    tool: 'can', swing: 0, swingX: 0, swingY: 0, bob: 0,
  };
}

export function updatePlayer(state, dt, input) {
  const p = state.player;
  let dx = 0, dy = 0;
  if (input.down('KeyW') || input.down('ArrowUp')) dy -= 1;
  if (input.down('KeyS') || input.down('ArrowDown')) dy += 1;
  if (input.down('KeyA') || input.down('ArrowLeft')) dx -= 1;
  if (input.down('KeyD') || input.down('ArrowRight')) dx += 1;
  p.moving = dx !== 0 || dy !== 0;
  if (p.moving) {
    const len = Math.hypot(dx, dy);
    dx /= len; dy /= len;
    p.facing = Math.atan2(dy, dx);
    p.bob += dt * 9;
    const nx = p.x + dx * PLAYER.speed * dt;
    const ny = p.y + dy * PLAYER.speed * dt;
    if (isWalkable(nx, p.y)) p.x = nx;
    if (isWalkable(p.x, ny)) p.y = ny;
    p.x = clamp(p.x, 224, 1060);
    p.y = clamp(p.y, 92, 692);
  }
  p.swing = Math.max(0, p.swing - dt);
}

export function selectTool(state, id) {
  if (!TOOLS.some((t) => t.id === id)) return;
  state.player.tool = id;
  state.sfx.tick();
}

export function toolName(state) {
  const tool = TOOLS.find((t) => t.id === state.player.tool);
  if (!tool) return 'Hands';
  if (tool.id.startsWith('seed:')) return `${CROPS[tool.id.slice(5)].name} seeds`;
  return tool.name;
}

// What a click at (x, y) does. Returns a message for the toast line, or
// null when the click did something quiet. Furniture first, then plots.
export function useAt(state, x, y) {
  const p = state.player;
  const d = dist(p.x, p.y, x, y);
  if (d > PLAYER.reach + 60) return 'Too far — walk closer to it.';
  p.swing = PLAYER.swingTime;
  p.swingX = x; p.swingY = y;
  p.facing = Math.atan2(y - p.y, x - p.x);

  if (inRect(x, y, POND)) {
    if (state.water >= CAN.capacity) return 'The can is already full.';
    state.water = CAN.capacity;
    state.sfx.refill();
    return 'Can refilled at the pond.';
  }
  if (inRect(x, y, STALL)) {
    return state.sellAll();
  }
  if (inRect(x, y, SHED)) {
    state.requestSleep = true;
    return null;
  }
  if (inRect(x, y, COMPOST)) {
    return 'Compost heap — withered crops hoed clear end up here.';
  }
  const plot = plotAt(state.garden, x, y);
  if (!plot) return null;
  if (plot.aphid) return shooAphids(state, plot);
  if (plot.crop && isMature(plot)) return harvestPlot(state, plot);
  const tool = state.player.tool;
  if (tool === 'hoe') return hoePlot(state, plot);
  if (tool === 'can') return waterPlot(state, plot);
  if (tool.startsWith('seed:')) return plantSeed(state, plot, tool.slice(5));
  return null;
}

// Keyboard harvest: the nearest mature crop in reach, if any.
export function harvestNearest(state) {
  const p = state.player;
  let best = null, bestD = Infinity;
  for (const plot of state.garden.plots) {
    if (!plot.crop || !isMature(plot)) continue;
    const c = plotCentre(plot);
    const d = dist(p.x, p.y, c.x, c.y);
    if (d < bestD) { bestD = d; best = plot; }
  }
  if (!best || bestD > PLAYER.reach + 50) return 'No ripe crop in reach.';
  p.swing = PLAYER.swingTime;
  const c = plotCentre(best);
  p.swingX = c.x; p.swingY = c.y;
  return harvestPlot(state, best);
}
