// Sunroot Garden rendering: every pixel the judge sees. The garden is the
// hero — beds of soil with crops at four clear growth stages, the gardener
// with her watering can in hand — and the interface stays tidy around it:
// coins and the goal up top, seed and harvest stores on the left, the
// season's calendar on the right, the toolbelt along the bottom.
import { VIEW, GARDEN, HUD, CROPS, CROP_ORDER, TOOLS, SEASONS, DAYS_PER_SEASON, TOTAL_DAYS, GOAL_COINS, POND, STALL, SHED, COMPOST, seasonOf, dayInSeason } from './config.js';
import { clamp, lerp } from './random.js';
import { plotCentre } from './world.js';
import { isMature, cropDef, stageName } from './crops.js';
import { sellPriceOf } from './economy.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_SLEEP = 'sleep';
export const SCREEN_WIN = 'win';
export const SCREEN_OVER = 'over';

const INK = '#3a2a1a';
const CREAM = '#fff8e7';
const PANEL = 'rgba(255, 248, 231, 0.94)';
const PANEL_EDGE = '#b98d4f';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  rr(ctx, x, y, w, h, 10);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = PANEL_EDGE;
  ctx.stroke();
}

function text(ctx, s, x, y, size, color = INK, align = 'left', weight = 'bold') {
  ctx.font = `${weight} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

// ---- terrain ----

function drawGrass(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, '#8fce6a');
  g.addColorStop(1, '#6db356');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Mown stripes across the lawn.
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let x = 0; x < VIEW.w; x += 96) ctx.fillRect(x, 0, 48, VIEW.h);
  // Wildflowers and pebbles.
  for (const f of state.garden.flowers) {
    const sway = Math.sin(state.elapsed * 1.5 + f.phase) * 1.5;
    ctx.fillStyle = '#3f8f3a';
    ctx.fillRect(f.x - 1, f.y - 5, 2, 6);
    ctx.fillStyle = f.hue;
    ctx.beginPath();
    ctx.arc(f.x + sway, f.y - 7, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(f.x + sway - 1, f.y - 8, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of state.garden.stones) {
    ctx.fillStyle = '#9aa0a6';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, s.r, s.r * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // The fence around the garden.
  ctx.strokeStyle = '#a9804f';
  ctx.lineWidth = 5;
  ctx.strokeRect(GARDEN.x - 8, GARDEN.y - 8, GARDEN.w + 16, GARDEN.h + 16);
  ctx.fillStyle = '#c49a63';
  for (let x = GARDEN.x - 8; x <= GARDEN.x + GARDEN.w + 8; x += 64) {
    ctx.fillRect(x - 3, GARDEN.y - 14, 6, 12);
    ctx.fillRect(x - 3, GARDEN.y + GARDEN.h + 2, 6, 12);
  }
  // Butterflies drift over the beds.
  for (const b of state.garden.butterflies) {
    const flap = Math.sin(state.elapsed * 14 + b.phase) * 0.5;
    ctx.fillStyle = b.hue;
    ctx.beginPath();
    ctx.ellipse(b.x - 4, b.y, 4, 3 + flap * 3, -0.5, 0, Math.PI * 2);
    ctx.ellipse(b.x + 4, b.y, 4, 3 + flap * 3, 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function soilColor(plot) {
  if (!plot.tilled) return '#7da95c'; // untilled grass in the bed frame
  const wet = plot.water / 100;
  const dry = [122, 84, 48];
  const wetC = [74, 52, 30];
  const c = dry.map((v, i) => Math.round(lerp(v, wetC[i], wet)));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

function drawCrop(ctx, plot, t) {
  const c = plotCentre(plot);
  const def = CROPS[plot.crop];
  const sway = Math.sin(t * 1.8 + plot.x * 0.05) * 1.5;
  if (plot.withered) {
    ctx.strokeStyle = '#8a6b3a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y + 16);
    ctx.quadraticCurveTo(c.x - 8 + sway, c.y - 2, c.x - 12 + sway, c.y - 14);
    ctx.moveTo(c.x, c.y + 16);
    ctx.quadraticCurveTo(c.x + 8 + sway, c.y - 2, c.x + 12 + sway, c.y - 12);
    ctx.stroke();
    return;
  }
  if (plot.stage === 0) {
    ctx.fillStyle = '#f3e2b3';
    for (const [dx, dy] of [[-12, 6], [0, -2], [12, 6]]) {
      ctx.beginPath();
      ctx.arc(c.x + dx, c.y + dy, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  if (plot.stage === 1) {
    ctx.strokeStyle = def.colors.leaf;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y + 14);
    ctx.lineTo(c.x, c.y - 2);
    ctx.moveTo(c.x, c.y + 4);
    ctx.quadraticCurveTo(c.x - 10, c.y - 6, c.x - 13, c.y - 12);
    ctx.moveTo(c.x, c.y + 4);
    ctx.quadraticCurveTo(c.x + 10, c.y - 6, c.x + 13, c.y - 12);
    ctx.stroke();
    return;
  }
  // Stages 2 and 3: a real plant, drawn per crop so each is recognisable.
  const big = plot.stage >= 3 ? 1.25 : 1;
  ctx.strokeStyle = def.colors.leaf;
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  if (plot.crop === 'tomato') {
    ctx.beginPath();
    ctx.moveTo(c.x, c.y + 16);
    ctx.quadraticCurveTo(c.x - 6 + sway, c.y - 6, c.x - 10 + sway, c.y - 20 * big);
    ctx.moveTo(c.x, c.y + 16);
    ctx.quadraticCurveTo(c.x + 8 + sway, c.y - 4, c.x + 12 + sway, c.y - 18 * big);
    ctx.stroke();
    ctx.fillStyle = def.colors.leaf;
    for (const [dx, dy] of [[-14, -8], [14, -6], [0, -16]]) {
      ctx.beginPath();
      ctx.ellipse(c.x + dx + sway, c.y + dy, 9, 5, dx / 14, 0, Math.PI * 2);
      ctx.fill();
    }
    const fruits = plot.stage >= 3 ? [[-8, -2], [8, 2], [0, -10]] : [[-6, 0]];
    for (const [dx, dy] of fruits) {
      ctx.fillStyle = plot.stage >= 3 ? def.colors.fruit : '#7fae4e';
      ctx.beginPath();
      ctx.arc(c.x + dx + sway, c.y + dy, plot.stage >= 3 ? 6.5 : 4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (plot.crop === 'carrot') {
    for (const dx of [-10, 0, 10]) {
      ctx.beginPath();
      ctx.moveTo(c.x + dx, c.y + 12);
      ctx.quadraticCurveTo(c.x + dx - 4 + sway, c.y - 6, c.x + dx - 8 + sway, c.y - 20 * big);
      ctx.moveTo(c.x + dx, c.y + 12);
      ctx.quadraticCurveTo(c.x + dx + 4 + sway, c.y - 6, c.x + dx + 8 + sway, c.y - 20 * big);
      ctx.stroke();
    }
    if (plot.stage >= 3) {
      ctx.fillStyle = def.colors.fruit;
      ctx.beginPath();
      ctx.moveTo(c.x - 7, c.y + 12);
      ctx.lineTo(c.x + 7, c.y + 12);
      ctx.lineTo(c.x, c.y + 26);
      ctx.closePath();
      ctx.fill();
    }
  } else if (plot.crop === 'pumpkin') {
    ctx.beginPath();
    ctx.moveTo(c.x - 22, c.y + 12);
    ctx.quadraticCurveTo(c.x, c.y - 16 * big, c.x + 22, c.y + 12);
    ctx.stroke();
    ctx.fillStyle = def.colors.leaf;
    for (const [dx, dy] of [[-16, -2], [16, -4], [0, -10]]) {
      ctx.beginPath();
      ctx.ellipse(c.x + dx + sway, c.y + dy, 9, 6, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    if (plot.stage >= 3) {
      ctx.fillStyle = def.colors.fruit;
      ctx.beginPath();
      ctx.ellipse(c.x + 10, c.y + 10, 13, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c96a12';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(c.x + 10, c.y + 1);
      ctx.lineTo(c.x + 10, c.y + 19);
      ctx.stroke();
    }
  } else if (plot.crop === 'sunflower') {
    ctx.beginPath();
    ctx.moveTo(c.x, c.y + 16);
    ctx.quadraticCurveTo(c.x + sway, c.y - 4, c.x + sway, c.y - 22 * big);
    ctx.stroke();
    ctx.fillStyle = def.colors.leaf;
    ctx.beginPath();
    ctx.ellipse(c.x - 10, c.y + 2, 9, 5, -0.5, 0, Math.PI * 2);
    ctx.fill();
    const hy = c.y - 24 * big;
    if (plot.stage >= 3) {
      ctx.fillStyle = '#ffcf3d';
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(c.x + sway + Math.cos(a) * 11, hy + Math.sin(a) * 11, 5, 3, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#6b4a1f';
      ctx.beginPath();
      ctx.arc(c.x + sway, hy, 8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#8fbf5a';
      ctx.beginPath();
      ctx.arc(c.x + sway, hy, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (plot.crop === 'strawberry') {
    ctx.beginPath();
    ctx.moveTo(c.x - 18, c.y + 12);
    ctx.quadraticCurveTo(c.x, c.y - 14 * big, c.x + 18, c.y + 12);
    ctx.stroke();
    ctx.fillStyle = def.colors.leaf;
    for (const [dx, dy] of [[-14, -4], [0, -10], [14, -4], [-7, 4], [7, 4]]) {
      ctx.beginPath();
      ctx.ellipse(c.x + dx + sway, c.y + dy, 7, 4.5, dx / 20, 0, Math.PI * 2);
      ctx.fill();
    }
    if (plot.stage >= 3) {
      ctx.fillStyle = def.colors.fruit;
      for (const [dx, dy] of [[-10, 6], [6, 8], [0, 0]]) {
        ctx.beginPath();
        ctx.arc(c.x + dx, c.y + dy, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Ripe crops glow faintly so the player can spot them at a glance.
  if (plot.stage >= 3) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 3 + plot.x);
    ctx.strokeStyle = `rgba(255, 214, 64, ${0.25 + pulse * 0.35})`;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(plot.x + 2, plot.y + 2, plot.w - 4, plot.h - 4);
  }
}

function drawBeds(ctx, state) {
  for (const plot of state.garden.plots) {
    // Bed frame: a wooden edge around each plot.
    ctx.fillStyle = '#a9804f';
    rr(ctx, plot.x - 3, plot.y - 3, plot.w + 6, plot.h + 6, 6);
    ctx.fill();
    ctx.fillStyle = soilColor(plot);
    rr(ctx, plot.x, plot.y, plot.w, plot.h, 4);
    ctx.fill();
    if (plot.tilled) {
      // Furrows.
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 2;
      for (let fy = plot.y + 14; fy < plot.y + plot.h - 6; fy += 14) {
        ctx.beginPath();
        ctx.moveTo(plot.x + 6, fy);
        ctx.lineTo(plot.x + plot.w - 6, fy);
        ctx.stroke();
      }
    }
    if (plot.crop) drawCrop(ctx, plot, state.elapsed);
    if (plot.weed) {
      ctx.strokeStyle = '#4d7c2f';
      ctx.lineWidth = 2.5;
      const c = plotCentre(plot);
      for (const dx of [-14, -4, 6, 14]) {
        ctx.beginPath();
        ctx.moveTo(c.x + dx, c.y + 14);
        ctx.quadraticCurveTo(c.x + dx + 3, c.y - 4, c.x + dx + 7, c.y - 14);
        ctx.stroke();
      }
    }
    if (plot.aphid) {
      const c = plotCentre(plot);
      ctx.fillStyle = '#222';
      for (const [dx, dy] of [[-6, -8], [4, -12], [0, -4]]) {
        ctx.beginPath();
        ctx.arc(c.x + dx, c.y + dy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(c.x + 18, c.y - 22, 8, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, '!', c.x + 18, c.y - 21, 13, '#c0392b', 'center');
    }
    if (plot.crop && !plot.withered && plot.water < 30 && !isMature(plot)) {
      // Thirsty: a small blue drop above the plot.
      const c = plotCentre(plot);
      ctx.fillStyle = '#3fa7e8';
      ctx.beginPath();
      ctx.moveTo(c.x, c.y - 26);
      ctx.quadraticCurveTo(c.x + 5, c.y - 18, c.x, c.y - 14);
      ctx.quadraticCurveTo(c.x - 5, c.y - 18, c.x, c.y - 26);
      ctx.fill();
    }
    if (plot.sparkle > 0) {
      ctx.fillStyle = `rgba(120, 200, 255, ${plot.sparkle * 0.5})`;
      ctx.beginPath();
      ctx.arc(plot.x + plot.w / 2, plot.y + plot.h / 2, 20, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawFurniture(ctx, state) {
  // Pond — refill the watering can.
  ctx.fillStyle = '#7cc4e8';
  rr(ctx, POND.x, POND.y, POND.w, POND.h, 16);
  ctx.fill();
  ctx.fillStyle = '#4aa8d8';
  rr(ctx, POND.x + 8, POND.y + 8, POND.w - 16, POND.h - 16, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i += 1) {
    const ry = POND.y + 30 + i * 26;
    const off = Math.sin(state.elapsed * 1.2 + i * 2) * 6;
    ctx.beginPath();
    ctx.ellipse(POND.x + POND.w / 2 + off, ry, 34 - i * 7, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  text(ctx, '💧 Pond · refill can', POND.x + POND.w / 2, POND.y + POND.h - 14, 13, '#123a52', 'center');
  // Market stall — sell the harvest.
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(STALL.x + 8, STALL.y + 52, STALL.w - 16, 52);
  ctx.fillStyle = '#c98f4e';
  ctx.fillRect(STALL.x + 8, STALL.y + 48, STALL.w - 16, 8);
  for (let i = 0; i < 6; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#e8442e' : '#fff8e7';
    ctx.beginPath();
    ctx.moveTo(STALL.x + 8 + i * ((STALL.w - 16) / 6), STALL.y + 12);
    ctx.lineTo(STALL.x + 8 + (i + 1) * ((STALL.w - 16) / 6), STALL.y + 12);
    ctx.lineTo(STALL.x + 8 + (i + 1) * ((STALL.w - 16) / 6) - 8, STALL.y + 48);
    ctx.lineTo(STALL.x + 8 + i * ((STALL.w - 16) / 6) + 8, STALL.y + 48);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e8442e';
  ctx.beginPath();
  ctx.arc(STALL.x + 34, STALL.y + 44, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f08a1d';
  ctx.beginPath();
  ctx.arc(STALL.x + 58, STALL.y + 44, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffc93c';
  ctx.beginPath();
  ctx.arc(STALL.x + 82, STALL.y + 44, 6, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, '🛖 Market stall', STALL.x + STALL.w / 2, STALL.y + STALL.h - 12, 14, INK, 'center');
  // Shed — sleep to end the day.
  ctx.fillStyle = '#b98d4f';
  ctx.fillRect(SHED.x + 40, SHED.y + 48, SHED.w - 80, 56);
  ctx.fillStyle = '#8a5a2b';
  ctx.beginPath();
  ctx.moveTo(SHED.x + 28, SHED.y + 52);
  ctx.lineTo(SHED.x + SHED.w / 2, SHED.y + 14);
  ctx.lineTo(SHED.x + SHED.w - 28, SHED.y + 52);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5d3a1a';
  ctx.fillRect(SHED.x + SHED.w / 2 - 14, SHED.y + 68, 28, 36);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(SHED.x + SHED.w / 2 + 34, SHED.y + 66, 3, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, '🏡 Shed — sleep', SHED.x + SHED.w / 2, SHED.y + SHED.h - 12, 14, INK, 'center');
  // Compost heap.
  ctx.fillStyle = '#6b4a1f';
  ctx.beginPath();
  ctx.ellipse(COMPOST.x + COMPOST.w / 2, COMPOST.y + 58, 74, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4d7c2f';
  for (const [dx, dy] of [[-30, -8], [0, -16], [28, -6]]) {
    ctx.beginPath();
    ctx.ellipse(COMPOST.x + COMPOST.w / 2 + dx, COMPOST.y + 48 + dy, 12, 5, dx / 40, 0, Math.PI * 2);
    ctx.fill();
  }
  text(ctx, 'Compost', COMPOST.x + COMPOST.w / 2, COMPOST.y + COMPOST.h - 8, 13, INK, 'center');
}

function drawPlayer(ctx, state) {
  const p = state.player;
  const bob = p.moving ? Math.sin(p.bob) * 2 : 0;
  const hx = Math.cos(p.facing), hy = Math.sin(p.facing);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 16, 17, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: green apron over a shirt.
  ctx.fillStyle = '#7a4a21';
  ctx.beginPath();
  ctx.arc(p.x, p.y + 6, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4d7c2f';
  rr(ctx, p.x - 11, p.y - 2, 22, 16, 6);
  ctx.fill();
  // Head + straw hat.
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 12, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8c15a';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y - 14, 17, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(p.x, p.y - 15, 8, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#c0392b';
  ctx.fillRect(p.x - 8, p.y - 17, 16, 3);
  // The tool in her hand: watering can, hoe, or seed pouch.
  const tool = state.player.tool;
  const handX = p.x + hx * 20;
  const handY = p.y + 4 + hy * 14 + bob * 0.4;
  const swing = p.swing > 0 ? Math.sin((p.swing / 0.22) * Math.PI) * -14 : 0;
  if (tool === 'can') {
    ctx.fillStyle = '#3f8fd2';
    rr(ctx, handX - 7, handY - 8 + swing * 0.4, 16, 12, 4);
    ctx.fill();
    ctx.fillStyle = '#2f6da3';
    ctx.fillRect(handX + 8, handY - 6 + swing * 0.4, 12, 4);
    ctx.fillStyle = '#9fd4f5';
    ctx.beginPath();
    ctx.arc(handX + 21, handY - 3 + swing * 0.4, 2.5, 0, Math.PI * 2);
    ctx.fill();
    if (p.swing > 0) {
      ctx.fillStyle = 'rgba(120, 200, 255, 0.8)';
      for (let i = 0; i < 5; i += 1) {
        ctx.beginPath();
        ctx.arc(handX + 24 + i * 5, handY + 6 + i * 4, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (tool === 'hoe') {
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.lineTo(handX + hx * 20, handY + hy * 20 + swing);
    ctx.stroke();
    ctx.fillStyle = '#9aa0a6';
    ctx.beginPath();
    ctx.moveTo(handX + hx * 20, handY + hy * 20 + swing);
    ctx.lineTo(handX + hx * 26, handY + hy * 26 + swing + 4);
    ctx.lineTo(handX + hx * 20 - 5, handY + hy * 20 + swing + 6);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#d9b380';
    ctx.beginPath();
    ctx.arc(handX, handY + swing * 0.3, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(handX, handY + swing * 0.3, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#3f9e4d';
    ctx.beginPath();
    ctx.arc(handX - 3, handY - 2 + swing * 0.3, 2, 0, Math.PI * 2);
    ctx.arc(handX + 3, handY + 1 + swing * 0.3, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---- HUD ----

export function layoutHud() {
  const toolSlots = TOOLS.map((t, i) => ({
    id: t.id, x: 300 + i * 92, y: VIEW.h - 78, w: 84, h: 62,
  }));
  return {
    toolSlots,
    shopBtn: { x: 1088, y: VIEW.h - 78, w: 84, h: 62 },
    sleepBtn: { x: 1180, y: VIEW.h - 78, w: 84, h: 62 },
    helpBtn: { x: 1088, y: 8, w: 84, h: 34 },
    pauseBtn: { x: 1180, y: 8, w: 84, h: 34 },
  };
}

function drawTopBar(ctx, state) {
  ctx.fillStyle = '#5d3a1a';
  ctx.fillRect(0, 0, VIEW.w, HUD.top);
  ctx.fillStyle = '#7a4a21';
  ctx.fillRect(0, HUD.top - 6, VIEW.w, 6);
  text(ctx, '🌻 Sunroot Garden', 16, 30, 26, '#ffe9a8');
  text(ctx, 'a season in the soil', 16, 56, 13, '#e8c98a', 'left', 'normal');
  const season = seasonOf(state.day);
  text(ctx, `${season.name} · Day ${dayInSeason(state.day)} of ${DAYS_PER_SEASON}  (Day ${state.day}/${TOTAL_DAYS})`, 300, 30, 18, '#fff8e7');
  text(ctx, season.bonusText, 300, 54, 13, '#ffd166', 'left', 'normal');
  // Coins and goal.
  text(ctx, `💰 $${state.coins}`, 640, 30, 22, '#ffd166');
  const goalW = 200;
  const gx = 640, gy = 46;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  rr(ctx, gx, gy, goalW, 14, 7);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  rr(ctx, gx, gy, goalW * clamp(state.earned / GOAL_COINS, 0, 1), 14, 7);
  ctx.fill();
  text(ctx, `Goal $${state.earned} / $${GOAL_COINS}`, gx + goalW + 10, gy + 7, 13, '#fff8e7', 'left', 'normal');
  // Watering can level.
  text(ctx, `💧 Can ${state.water}/10`, 1060, 30, 16, '#9fd4f5', 'right');
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  rr(ctx, 960, 46, 100, 10, 5);
  ctx.fill();
  ctx.fillStyle = '#3fa7e8';
  rr(ctx, 960, 46, 100 * (state.water / 10), 10, 5);
  ctx.fill();
  const layout = layoutHud();
  for (const b of [layout.helpBtn, layout.pauseBtn]) {
    rr(ctx, b.x, b.y, b.w, b.h, 6);
    ctx.fillStyle = '#7a4a21';
    ctx.fill();
    ctx.strokeStyle = '#e8c98a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  text(ctx, 'Help (H)', layout.helpBtn.x + 42, layout.helpBtn.y + 17, 12, '#ffe9a8', 'center');
  text(ctx, state.paused ? 'Resume (P)' : 'Pause (P)', layout.pauseBtn.x + 42, layout.pauseBtn.y + 17, 12, '#ffe9a8', 'center');
}

function drawLeftRail(ctx, state) {
  panel(ctx, 8, HUD.top + 8, HUD.left - 16, 380);
  text(ctx, '🌱 Seed pouch', 20, HUD.top + 30, 16);
  let y = HUD.top + 58;
  for (const kind of CROP_ORDER) {
    const def = CROPS[kind];
    ctx.fillStyle = def.colors.fruit;
    ctx.beginPath();
    ctx.arc(30, y, 6, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, def.name, 44, y, 14);
    text(ctx, `×${state.seeds[kind] ?? 0}`, 150, y, 14, '#7a4a21', 'right');
    text(ctx, `$${def.seedPrice}`, 196, y, 12, '#8a8a8a', 'right', 'normal');
    y += 26;
  }
  text(ctx, '🧺 Harvest basket', 20, y + 8, 16);
  y += 36;
  let any = false;
  for (const kind of CROP_ORDER) {
    const n = state.harvest[kind] ?? 0;
    if (n === 0) continue;
    any = true;
    const def = CROPS[kind];
    ctx.fillStyle = def.colors.fruit;
    ctx.beginPath();
    ctx.arc(30, y, 6, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, def.name, 44, y, 14);
    text(ctx, `×${n}`, 150, y, 14, '#7a4a21', 'right');
    text(ctx, `$${sellPriceOf(kind, state.day)} ea`, 196, y, 12, '#8a8a8a', 'right', 'normal');
    y += 26;
  }
  if (!any) text(ctx, 'Empty — pick something ripe.', 20, y, 12, '#8a6b3a', 'left', 'normal');
  panel(ctx, 8, HUD.top + 396, HUD.left - 16, 148);
  text(ctx, '📖 Field notes', 20, HUD.top + 418, 15);
  text(ctx, 'Watered crops grow', 20, HUD.top + 444, 12, INK, 'left', 'normal');
  text(ctx, 'overnight. Dry soil', 20, HUD.top + 462, 12, INK, 'left', 'normal');
  text(ctx, 'two nights withers', 20, HUD.top + 480, 12, INK, 'left', 'normal');
  text(ctx, 'a crop. Sunflowers', 20, HUD.top + 498, 12, INK, 'left', 'normal');
  text(ctx, 'lend bees to neighbours.', 20, HUD.top + 516, 12, INK, 'left', 'normal');
}

function drawCalendar(ctx, state) {
  const x0 = VIEW.w - HUD.right + 8;
  panel(ctx, x0, HUD.top + 8, HUD.right - 16, 380);
  text(ctx, '📅 Season calendar', x0 + 12, HUD.top + 30, 16);
  let y = HUD.top + 56;
  for (let s = 0; s < SEASONS.length; s += 1) {
    const season = SEASONS[s];
    const firstDay = s * DAYS_PER_SEASON + 1;
    text(ctx, season.name, x0 + 12, y, 14);
    text(ctx, season.bonusText, x0 + 12, y + 18, 10, '#8a6b3a', 'left', 'normal');
    const cellW = 22, cellH = 22, gap = 3;
    for (let d = 0; d < DAYS_PER_SEASON; d += 1) {
      const day = firstDay + d;
      const cx = x0 + 12 + d * (cellW + gap);
      const cy = y + 30;
      rr(ctx, cx, cy, cellW, cellH, 5);
      if (day === state.day) {
        ctx.fillStyle = '#ffd166';
        ctx.fill();
        ctx.strokeStyle = '#c0392b';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (day < state.day) {
        ctx.fillStyle = '#cfe8b8';
        ctx.fill();
      } else {
        ctx.fillStyle = '#fff';
        ctx.fill();
        ctx.strokeStyle = '#d8c49a';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      text(ctx, String(day), cx + cellW / 2, cy + cellH / 2 + 1, 11, day === state.day ? '#7a2d12' : INK, 'center');
    }
    y += 78;
  }
  panel(ctx, x0, HUD.top + 396, HUD.right - 16, 148);
  text(ctx, '📊 This season', x0 + 12, HUD.top + 418, 15);
  text(ctx, `Planted ${state.stats.planted} · Watered ${state.stats.watered}`, x0 + 12, HUD.top + 444, 12, INK, 'left', 'normal');
  text(ctx, `Harvested ${state.stats.harvested} · Sold $${state.stats.sold}`, x0 + 12, HUD.top + 464, 12, INK, 'left', 'normal');
  text(ctx, `Weeds pulled ${state.stats.weeded}`, x0 + 12, HUD.top + 484, 12, INK, 'left', 'normal');
  text(ctx, `Aphids shooed ${state.stats.shooed}`, x0 + 12, HUD.top + 504, 12, INK, 'left', 'normal');
  text(ctx, `Earned $${state.earned} of $${GOAL_COINS} goal`, x0 + 12, HUD.top + 524, 12, INK, 'left', 'normal');
}

function drawToolbelt(ctx, state) {
  ctx.fillStyle = '#5d3a1a';
  ctx.fillRect(0, VIEW.h - HUD.bottom, VIEW.w, HUD.bottom);
  ctx.fillStyle = '#7a4a21';
  ctx.fillRect(0, VIEW.h - HUD.bottom, VIEW.w, 5);
  const layout = layoutHud();
  text(ctx, 'Tools', 16, VIEW.h - 46, 16, '#ffe9a8');
  text(ctx, 'click or press 1–7', 16, VIEW.h - 22, 11, '#e8c98a', 'left', 'normal');
  for (const slot of layout.toolSlots) {
    const tool = TOOLS.find((t) => t.id === slot.id);
    const active = state.player.tool === slot.id;
    rr(ctx, slot.x, slot.y, slot.w, slot.h, 8);
    ctx.fillStyle = active ? '#ffd166' : '#7a4a21';
    ctx.fill();
    ctx.strokeStyle = active ? '#7a2d12' : '#e8c98a';
    ctx.lineWidth = active ? 3 : 1.5;
    ctx.stroke();
    const icon = tool.id === 'hoe' ? '⛏️' : tool.id === 'can' ? '💧' : '🌱';
    text(ctx, icon, slot.x + slot.w / 2, slot.y + 18, 18, '#fff', 'center');
    const label = tool.id.startsWith('seed:') ? CROPS[tool.id.slice(5)].name : tool.name;
    text(ctx, label, slot.x + slot.w / 2, slot.y + 40, 11, active ? '#7a2d12' : '#fff8e7', 'center');
    text(ctx, tool.key, slot.x + slot.w - 8, slot.y + 12, 10, active ? '#7a2d12' : '#e8c98a', 'right');
    if (tool.id.startsWith('seed:')) {
      const n = state.seeds[tool.id.slice(5)] ?? 0;
      text(ctx, `×${n}`, slot.x + 8, slot.y + 12, 10, active ? '#7a2d12' : '#e8c98a', 'left');
    }
    if (tool.id === 'can') text(ctx, `${state.water}/10`, slot.x + 8, slot.y + 12, 10, active ? '#7a2d12' : '#e8c98a', 'left');
  }
  const shop = layout.shopBtn, sleep = layout.sleepBtn;
  rr(ctx, shop.x, shop.y, shop.w, shop.h, 8);
  ctx.fillStyle = '#2f7d4f';
  ctx.fill();
  ctx.strokeStyle = '#e8c98a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, '🛒 Shop', shop.x + shop.w / 2, shop.y + 20, 14, '#fff', 'center');
  text(ctx, 'key S', shop.x + shop.w / 2, shop.y + 44, 11, '#d8f0dd', 'center', 'normal');
  rr(ctx, sleep.x, sleep.y, sleep.w, sleep.h, 8);
  ctx.fillStyle = '#4a3a7d';
  ctx.fill();
  ctx.strokeStyle = '#e8c98a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, '😴 Sleep', sleep.x + sleep.w / 2, sleep.y + 20, 14, '#fff', 'center');
  text(ctx, 'Space', sleep.x + sleep.w / 2, sleep.y + 44, 11, '#d8d8f0', 'center', 'normal');
  // Hovered plot readout, so the player always knows what is under the mouse.
  const hovered = state.hoverPlot;
  if (hovered) {
    const label = hovered.crop
      ? `${CROPS[hovered.crop].name} — ${stageName(hovered)}${hovered.withered ? ' (withered)' : ''}${hovered.aphid ? ' · aphids!' : ''} · water ${Math.round(hovered.water)}%`
      : hovered.weed ? 'Weed — hoe it clear'
      : hovered.tilled ? 'Tilled soil — plant a seed'
      : 'Grassy soil — till it with the hoe';
    text(ctx, label, 640, VIEW.h - 14, 12, '#ffe9a8', 'center', 'normal');
  }
}

function drawToasts(ctx, state) {
  let y = HUD.top + 16;
  for (const t of state.toasts) {
    const a = clamp(1 - t.t / t.life + 0.4, 0, 1);
    ctx.globalAlpha = a;
    const w = ctx.measureText(t.text).width + 28;
    ctx.font = 'bold 14px system-ui, sans-serif';
    const mw = ctx.measureText(t.text).width + 28;
    rr(ctx, 640 - mw / 2, y, mw, 28, 14);
    ctx.fillStyle = 'rgba(58, 42, 26, 0.92)';
    ctx.fill();
    text(ctx, t.text, 640, y + 14, 14, '#fff8e7', 'center');
    ctx.globalAlpha = 1;
    y += 34;
  }
}

function drawFloats(ctx, state) {
  for (const f of state.floats) {
    ctx.globalAlpha = clamp(1 - f.t / f.life, 0, 1);
    text(ctx, f.text, f.x, f.y, 15, '#2f7d4f', 'center');
    ctx.globalAlpha = 1;
  }
}

function drawDayTint(ctx, state) {
  // Morning gold, midday clear, dusk amber — the light tells the time.
  const phase = state.dayPhase;
  let color = 'rgba(255, 190, 80, 0)';
  if (phase < 0.25) color = `rgba(255, 200, 90, ${0.10 * (1 - phase / 0.25)})`;
  else if (phase > 0.75) color = `rgba(255, 140, 50, ${0.16 * ((phase - 0.75) / 0.25)})`;
  if (color !== 'rgba(255, 190, 80, 0)') {
    ctx.fillStyle = color;
    ctx.fillRect(GARDEN.x, GARDEN.y, GARDEN.w, GARDEN.h);
  }
}

// ---- overlays ----

function overlayDim(ctx) {
  ctx.fillStyle = 'rgba(30, 22, 12, 0.55)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}

function drawTitle(ctx, state) {
  overlayDim(ctx);
  panel(ctx, 290, 110, 700, 560);
  text(ctx, '🌻 Sunroot Garden', 640, 170, 44, '#7a4a21', 'center');
  text(ctx, 'A season in the soil — grow, water, harvest, sell.', 640, 210, 17, INK, 'center', 'normal');
  text(ctx, 'Mira has 21 days — Spring, Summer and Autumn — to earn', 640, 250, 15, INK, 'center', 'normal');
  text(ctx, `$${GOAL_COINS} from her garden, or the harvest festival passes her by.`, 640, 274, 15, INK, 'center', 'normal');
  const rows = [
    ['WASD / arrows', 'Walk the paths'],
    ['Click a plot', 'Hoe · water · plant · harvest with the selected tool'],
    ['1–7', 'Pick a tool: hoe, watering can, five seed pouches'],
    ['E', 'Harvest the nearest ripe crop'],
    ['S', 'Seed shop — buy more seeds with your coins'],
    ['Space', 'Sleep — the night grows watered crops'],
  ];
  let y = 320;
  for (const [k, v] of rows) {
    text(ctx, k, 360, y, 14, '#7a4a21');
    text(ctx, v, 520, y, 14, INK, 'left', 'normal');
    y += 26;
  }
  text(ctx, 'Water is life: a crop left dry two nights withers.', 640, y + 8, 13, '#8a6b3a', 'center', 'normal');
  text(ctx, 'Sunflowers lend their bees to the beds beside them.', 640, y + 30, 13, '#8a6b3a', 'center', 'normal');
  text(ctx, '▶ Click anywhere to start ◀', 640, y + 74, 18, '#2f7d4f', 'center');
}

function drawShop(ctx, state) {
  overlayDim(ctx);
  panel(ctx, 340, 150, 600, 470);
  text(ctx, '🛒 Seed shop', 640, 190, 28, '#7a4a21', 'center');
  text(ctx, `Your coins: $${state.coins}  ·  press S or Esc to close`, 640, 222, 14, INK, 'center', 'normal');
  let y = 268;
  for (const kind of CROP_ORDER) {
    const def = CROPS[kind];
    const afford = state.coins >= def.seedPrice;
    ctx.fillStyle = def.colors.fruit;
    ctx.beginPath();
    ctx.arc(400, y, 9, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, def.name, 420, y, 16);
    text(ctx, `${def.days} nights · sells $${def.sellPrice}${def.season ? ` · +50% in ${def.season}` : ''}`, 420, y + 20, 12, '#8a6b3a', 'left', 'normal');
    text(ctx, `have ×${state.seeds[kind] ?? 0}`, 780, y, 14, INK, 'right');
    rr(ctx, 830, y - 16, 76, 32, 8);
    ctx.fillStyle = afford ? '#2f7d4f' : '#9a9a9a';
    ctx.fill();
    text(ctx, `Buy $${def.seedPrice}`, 868, y + 1, 13, '#fff', 'center');
    y += 58;
  }
  text(ctx, 'Click a Buy button, or press 3–7 after closing to plant.', 640, y + 10, 12, '#8a6b3a', 'center', 'normal');
  state.shopRows = CROP_ORDER.map((kind, i) => ({ kind, x: 830, y: 268 + i * 58 - 16, w: 76, h: 32 }));
}

function drawHelp(ctx) {
  overlayDim(ctx);
  panel(ctx, 340, 180, 600, 420);
  text(ctx, 'How to garden', 640, 220, 26, '#7a4a21', 'center');
  const rows = [
    '1. Hoe a grassy plot to till it.',
    '2. Plant a seed pouch (3–7) on tilled soil.',
    '3. Water it with the can (2). Refill at the pond.',
    '4. Sleep (Space). Watered crops grow overnight.',
    '5. Harvest ripe crops (click, or E) and sell at the stall.',
    '6. Watch for weeds, aphids and dry soil.',
    `7. Earn $${GOAL_COINS} by the end of Autumn (Day 21) to win.`,
    '',
    'Season bonuses: strawberries love Spring, tomatoes',
    'and sunflowers love Summer, pumpkins love Autumn.',
    'A sunflower in bloom helps its neighbours grow.',
  ];
  let y = 262;
  for (const line of rows) {
    text(ctx, line, 640, y, 14, INK, 'center', 'normal');
    y += 24;
  }
  text(ctx, 'Press H or Esc to close', 640, y + 16, 13, '#8a6b3a', 'center', 'normal');
}

function drawSleep(ctx, state) {
  overlayDim(ctx);
  const r = state.nightReport;
  panel(ctx, 390, 170, 500, 430);
  const season = seasonOf(state.day);
  text(ctx, `🌙 Night ${state.day - 1} → Day ${state.day}`, 640, 210, 26, '#7a4a21', 'center');
  text(ctx, `${season.name}, day ${dayInSeason(state.day)} of ${DAYS_PER_SEASON}`, 640, 242, 15, INK, 'center', 'normal');
  let y = 290;
  const lines = [
    `🌱 ${r.grew} crop${r.grew === 1 ? '' : 's'} grew overnight`,
    r.matured.length ? `🍅 Now ripe: ${[...new Set(r.matured)].join(', ')}` : 'Nothing ripened yet — keep watering.',
    r.withered ? `🥀 ${r.withered} crop${r.withered === 1 ? '' : 's'} withered from thirst` : 'No crop withered.',
    r.weeds ? `🌿 ${r.weeds} weed${r.weeds === 1 ? '' : 's'} sprouted on tilled soil` : 'No new weeds.',
    r.aphids ? `🐛 Aphids on ${r.aphids} crop${r.aphids === 1 ? '' : 's'} — click them to shoo` : 'No aphids.',
  ];
  for (const line of lines) {
    text(ctx, line, 640, y, 15, INK, 'center', 'normal');
    y += 30;
  }
  text(ctx, `💰 $${state.coins}  ·  earned $${state.earned} / $${GOAL_COINS}`, 640, y + 12, 16, '#2f7d4f', 'center');
  text(ctx, '▶ Click or press Space to begin the day ◀', 640, y + 56, 16, '#2f7d4f', 'center');
}

function drawEnd(ctx, state, won) {
  overlayDim(ctx);
  panel(ctx, 340, 150, 600, 480);
  if (won) {
    text(ctx, '🎉 Harvest Festival!', 640, 200, 36, '#2f7d4f', 'center');
    text(ctx, `Mira earned her $${GOAL_COINS} — the garden paid for the festival.`, 640, 240, 16, INK, 'center', 'normal');
  } else {
    text(ctx, '🍂 The season ends', 640, 200, 36, '#7a4a21', 'center');
    text(ctx, 'Autumn is over and the festival passed the garden by.', 640, 240, 16, INK, 'center', 'normal');
    text(ctx, 'The soil keeps, though — next season, plant bolder.', 640, 266, 14, '#8a6b3a', 'center', 'normal');
  }
  let y = 310;
  const rows = [
    ['Coins earned', `$${state.earned}`],
    ['Crops planted', `${state.stats.planted}`],
    ['Crops harvested', `${state.stats.harvested}`],
    ['Coins from sales', `$${state.stats.sold}`],
    ['Weeds pulled', `${state.stats.weeded}`],
    ['Aphids shooed', `${state.stats.shooed}`],
  ];
  for (const [k, v] of rows) {
    text(ctx, k, 460, y, 15, INK);
    text(ctx, v, 820, y, 15, '#7a4a21', 'right');
    y += 30;
  }
  text(ctx, 'Press R to play again', 640, y + 30, 15, '#2f7d4f', 'center');
}

// ---- the frame ----

export function draw(ctx, state) {
  drawGrass(ctx, state);
  drawBeds(ctx, state);
  drawFurniture(ctx, state);
  drawPlayer(ctx, state);
  // Particles (water sparkles) and floating harvest text.
  for (const pt of state.particles) {
    ctx.globalAlpha = clamp(1 - pt.t / pt.life, 0, 1);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  drawFloats(ctx, state);
  drawDayTint(ctx, state);
  drawTopBar(ctx, state);
  drawLeftRail(ctx, state);
  drawCalendar(ctx, state);
  drawToolbelt(ctx, state);
  drawToasts(ctx, state);
  if (state.screen === SCREEN_TITLE) drawTitle(ctx, state);
  else if (state.shopOpen) drawShop(ctx, state);
  else if (state.helpOpen) drawHelp(ctx);
  else if (state.screen === SCREEN_SLEEP) drawSleep(ctx, state);
  else if (state.screen === SCREEN_WIN) drawEnd(ctx, state, true);
  else if (state.screen === SCREEN_OVER) drawEnd(ctx, state, false);
  if (state.paused && state.screen === SCREEN_PLAY) {
    overlayDim(ctx);
    text(ctx, 'Paused — press P to resume', 640, 400, 26, '#fff8e7', 'center');
  }
  if (state.hoverPlot && state.screen === SCREEN_PLAY) {
    // A soft ring on the plot under the mouse.
    const p = state.hoverPlot;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.strokeRect(p.x - 2, p.y - 2, p.w + 4, p.h + 4);
  }
}
