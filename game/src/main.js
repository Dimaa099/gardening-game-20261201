// Sunroot Garden — the game loop, the day clock, and the screens. Play it
// at http://localhost:8080. A day is untimed: the gardener works until she
// sleeps, and the night grows whatever she watered.
import { VIEW, START, TOTAL_DAYS, GOAL_COINS, TOOLS } from './config.js';
import { makeRng, clamp, dist } from './random.js';
import { generateGarden, plotAt } from './world.js';
import { runNight } from './crops.js';
import { createPlayer, updatePlayer, useAt, harvestNearest, selectTool } from './player.js';
import { sellAll, buySeed } from './economy.js';
import { Input } from './input.js';
import { Sfx } from './audio.js';
import { draw, layoutHud, SCREEN_TITLE, SCREEN_PLAY, SCREEN_SLEEP, SCREEN_WIN, SCREEN_OVER } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.w;
canvas.height = VIEW.h;
const ctx = canvas.getContext('2d');
const input = new Input(canvas);
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? 1) || 1;
const shot = params.get('shot');

export function createState(seedValue) {
  const garden = generateGarden(seedValue);
  const state = {
    seed: seedValue,
    screen: SCREEN_TITLE,
    garden,
    player: createPlayer(START.spawn),
    seeds: { ...START.seeds },
    harvest: { tomato: 0, carrot: 0, pumpkin: 0, sunflower: 0, strawberry: 0 },
    coins: START.coins,
    earned: 0,
    sold: 0,
    water: START.water,
    day: 1,
    dayPhase: 0.12,
    elapsed: 0,
    stats: { planted: 0, watered: 0, harvested: 0, sold: 0, weeded: 0, shooed: 0, cleared: 0 },
    toasts: [],
    particles: [],
    floats: [],
    nightReport: null,
    shopOpen: false,
    helpOpen: false,
    paused: false,
    requestSleep: false,
    hoverPlot: null,
    sfx: new Sfx(),
    rng: makeRng(seedValue * 7919 + 13),
  };
  state.sellAll = () => sellAll(state);
  return state;
}

let state = createState(seed);

function say(text) {
  state.toasts.push({ text, t: 0, life: 4 });
  if (state.toasts.length > 3) state.toasts.shift();
}

function doSleep() {
  if (state.screen !== SCREEN_PLAY) return;
  state.nightReport = runNight(state);
  state.day += 1;
  state.dayPhase = 0.12;
  state.shopOpen = false;
  state.helpOpen = false;
  if (state.day > TOTAL_DAYS) {
    state.screen = state.earned >= GOAL_COINS ? SCREEN_WIN : SCREEN_OVER;
    if (state.screen === SCREEN_WIN) state.sfx.win();
    else state.sfx.sleep();
    return;
  }
  state.screen = SCREEN_SLEEP;
  state.sfx.sleep();
}

function beginDay() {
  state.screen = SCREEN_PLAY;
  state.nightReport = null;
}

function resetGame() {
  state = createState(seed);
  state.screen = SCREEN_PLAY;
  state.sfx.unlock();
}

function handleHudClick() {
  if (!input.clicked) return false;
  const layout = layoutHud();
  const mx = input.clickX, my = input.clickY;
  for (const slot of layout.toolSlots) {
    if (mx >= slot.x && mx <= slot.x + slot.w && my >= slot.y && my <= slot.y + slot.h) {
      input.consumeClick();
      selectTool(state, slot.id);
      return true;
    }
  }
  if (mx >= layout.shopBtn.x && mx <= layout.shopBtn.x + layout.shopBtn.w && my >= layout.shopBtn.y && my <= layout.shopBtn.y + layout.shopBtn.h) {
    input.consumeClick();
    state.shopOpen = !state.shopOpen;
    state.helpOpen = false;
    state.sfx.tick();
    return true;
  }
  if (mx >= layout.sleepBtn.x && mx <= layout.sleepBtn.x + layout.sleepBtn.w && my >= layout.sleepBtn.y && my <= layout.sleepBtn.y + layout.sleepBtn.h) {
    input.consumeClick();
    doSleep();
    return true;
  }
  if (mx >= layout.helpBtn.x && mx <= layout.helpBtn.x + layout.helpBtn.w && my >= layout.helpBtn.y && my <= layout.helpBtn.y + layout.helpBtn.h) {
    input.consumeClick();
    state.helpOpen = !state.helpOpen;
    return true;
  }
  if (mx >= layout.pauseBtn.x && mx <= layout.pauseBtn.x + layout.pauseBtn.w && my >= layout.pauseBtn.y && my <= layout.pauseBtn.y + layout.pauseBtn.h) {
    input.consumeClick();
    state.paused = !state.paused;
    return true;
  }
  return false;
}

function handleShopClick() {
  if (!input.clicked || !state.shopOpen) return false;
  const mx = input.clickX, my = input.clickY;
  for (const row of state.shopRows ?? []) {
    if (mx >= row.x && mx <= row.x + row.w && my >= row.y && my <= row.y + row.h) {
      input.consumeClick();
      const msg = buySeed(state, row.kind);
      if (msg) { say(msg); state.sfx.error(); }
      return true;
    }
  }
  return false;
}

function handleClick() {
  if (!input.clicked) return;
  if (state.screen === SCREEN_TITLE) {
    input.consumeClick();
    state.screen = SCREEN_PLAY;
    state.sfx.unlock();
    say('Welcome to Sunroot Garden — hoe a plot, plant, water, sleep.');
    return;
  }
  if (state.screen === SCREEN_SLEEP) {
    input.consumeClick();
    beginDay();
    return;
  }
  if (state.screen === SCREEN_WIN || state.screen === SCREEN_OVER) {
    input.consumeClick();
    return; // R restarts from the end screens
  }
  // A click on the shop or help panel must not reach the garden behind it.
  if (state.shopOpen) {
    if (handleShopClick()) return;
    if (handleHudClick()) return;
    input.consumeClick();
    return;
  }
  if (state.helpOpen) {
    if (handleHudClick()) return;
    input.consumeClick();
    return;
  }
  // While paused, only the Pause button itself answers a click.
  if (state.paused) {
    const layout = layoutHud();
    const mx = input.clickX, my = input.clickY;
    const pb = layout.pauseBtn;
    input.consumeClick();
    if (mx >= pb.x && mx <= pb.x + pb.w && my >= pb.y && my <= pb.y + pb.h) {
      state.paused = false;
    }
    return;
  }
  if (handleShopClick()) return;
  if (handleHudClick()) return;
  // Garden click: the tool works where she points.
  const x = input.clickX, y = input.clickY;
  const plotBefore = plotAt(state.garden, x, y);
  const waterBefore = state.water;
  const msg = useAt(state, x, y);
  input.consumeClick();
  if (msg) { say(msg); if (msg.startsWith('Too far') || msg.startsWith('No ') || msg.startsWith('Not enough')) state.sfx.error(); }
  if (plotBefore && state.player.tool === 'can' && state.water < waterBefore) {
    for (let i = 0; i < 6; i += 1) {
      state.particles.push({
        x: plotBefore.x + plotBefore.w / 2 + (state.rng.next() - 0.5) * 50,
        y: plotBefore.y + 10 + state.rng.next() * 20,
        vx: (state.rng.next() - 0.5) * 20, vy: 40 + state.rng.next() * 40,
        r: 2 + state.rng.next() * 2, color: '#7cc4e8', t: 0, life: 0.7,
      });
    }
  }
  if (state.requestSleep) {
    state.requestSleep = false;
    doSleep();
  }
}

input.onKey = (code) => {
  if (code === 'Escape') {
    if (state.shopOpen) state.shopOpen = false;
    else if (state.helpOpen) state.helpOpen = false;
    return;
  }
  if (state.screen === SCREEN_TITLE) {
    if (code === 'Space' || code === 'Enter') {
      state.screen = SCREEN_PLAY;
      state.sfx.unlock();
    }
    return;
  }
  if (state.screen === SCREEN_SLEEP) {
    if (code === 'Space' || code === 'Enter') beginDay();
    return;
  }
  if (state.screen === SCREEN_WIN || state.screen === SCREEN_OVER) {
    if (code === 'KeyR') resetGame();
    return;
  }
  if (code === 'KeyP') { state.paused = !state.paused; return; }
  if (state.paused) return;
  // While the shop or help panel is open, only its own keys answer —
  // Space must not sleep the day and E must not harvest behind the panel.
  if (state.shopOpen || state.helpOpen) {
    if (code === 'KeyB') { state.shopOpen = false; state.helpOpen = false; state.sfx.tick(); }
    else if (code === 'KeyH') { state.shopOpen = false; state.helpOpen = !state.helpOpen; }
    return;
  }
  if (code === 'KeyB') { state.shopOpen = !state.shopOpen; state.helpOpen = false; state.sfx.tick(); return; }
  if (code === 'KeyH') { state.helpOpen = !state.helpOpen; return; }
  if (code === 'Space') { doSleep(); return; }
  if (code === 'KeyE') {
    const msg = harvestNearest(state);
    if (msg) { say(msg); state.sfx.error(); }
    return;
  }
  const tool = TOOLS.find((t) => t.key === code.slice(-1) && code.startsWith('Digit'));
  if (tool) selectTool(state, tool.id);
};

function update(dt) {
  state.elapsed += dt;
  for (const t of state.toasts) t.t += dt;
  state.toasts = state.toasts.filter((t) => t.t < t.life);
  for (const pt of state.particles) {
    pt.t += dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
  }
  state.particles = state.particles.filter((pt) => pt.t < pt.life);
  for (const fl of state.floats) fl.t += dt;
  state.floats = state.floats.filter((fl) => fl.t < fl.life);
  for (const plot of state.garden.plots) plot.sparkle = Math.max(0, plot.sparkle - dt * 1.5);
  for (const b of state.garden.butterflies) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < 240 || b.x > 1040) b.vx *= -1;
    if (b.y < 110 || b.y > 660) b.vy *= -1;
  }
  if (state.screen === SCREEN_PLAY && !state.paused && !state.shopOpen && !state.helpOpen) {
    updatePlayer(state, dt, input);
    state.dayPhase = clamp(state.dayPhase + dt / 300, 0, 1);
  }
  state.hoverPlot = state.screen === SCREEN_PLAY
    ? plotAt(state.garden, input.mouseX, input.mouseY)
    : null;
}

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  handleClick();
  update(dt);
  draw(ctx, state);
  input.endFrame();
  requestAnimationFrame(frame);
}

// A staged screenshot scene plays the real rules forward from a fresh
// garden, so the frame is what a short game really looks like — and the
// same seed always gives the same frame.
if (shot) {
  const staged = stageShot(state, shot);
  state.screen = staged.screen;
  state.dayPhase = staged.phase;
  draw(ctx, state);
} else {
  requestAnimationFrame(frame);
}

// Test hook: the play-test driver reads state through this handle.
window.__game = {
  get state() { return state; },
  doSleep, resetGame, say,
};
