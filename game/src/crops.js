// Crops: what a plot holds, how it grows overnight, and what can go wrong
// with it — dry soil, weeds, aphids, and withering. All of it runs on the
// real rules, whether the player or the screenshot autopilot drives it.
import { CROPS, NIGHT, CROP_ORDER } from './config.js';
import { plotCentre } from './world.js';

export function cropDef(plot) {
  return plot.crop ? CROPS[plot.crop] : null;
}

export function isMature(plot) {
  const def = cropDef(plot);
  return !!def && plot.stage >= def.days;
}

export function stageName(plot) {
  const def = cropDef(plot);
  if (!def) return 'empty';
  if (plot.withered) return 'withered';
  return def.stages[Math.min(plot.stage, def.stages.length - 1)];
}

// A sunflower in bloom lends its bees to the plots around it.
export function beeBoosted(garden, plot) {
  const c = plotCentre(plot);
  for (const other of garden.plots) {
    if (other === plot || other.crop !== 'sunflower' || !isMature(other)) continue;
    const o = plotCentre(other);
    if (Math.abs(o.x - c.x) <= 100 && Math.abs(o.y - c.y) <= 110) return true;
  }
  return false;
}

export function plantSeed(state, plot, kind) {
  if (!plot.tilled) return 'Till this soil with the hoe first.';
  if (plot.crop) return 'Something already grows here.';
  if (plot.weed) return 'Clear the weed with the hoe first.';
  if ((state.seeds[kind] ?? 0) <= 0) return `No ${CROPS[kind].name.toLowerCase()} seeds left — buy more at the stall (B).`;
  state.seeds[kind] -= 1;
  plot.crop = kind;
  plot.stage = 0;
  plot.water = Math.max(plot.water, 40);
  plot.dryNights = 0;
  state.stats.planted += 1;
  state.sfx.plant();
  return null;
}

export function waterPlot(state, plot) {
  if (!plot.tilled) return 'Nothing to water here — till it first.';
  if (!plot.crop) return 'No crop here to water.';
  if (plot.withered) return 'This crop has withered. Hoe it clear.';
  if (state.water <= 0) return 'The can is empty — refill at the pond.';
  if (plot.water >= 95) return 'This soil is already soaked.';
  state.water -= 1;
  plot.water = 100;
  plot.sparkle = 1;
  state.stats.watered += 1;
  state.sfx.water();
  return null;
}

export function harvestPlot(state, plot) {
  if (!plot.crop) return null;
  if (!isMature(plot)) return `${CROPS[plot.crop].name} is still ${stageName(plot)} — give it another night.`;
  const def = CROPS[plot.crop];
  const kind = plot.crop;
  state.harvest[kind] = (state.harvest[kind] ?? 0) + def.yield;
  state.stats.harvested += def.yield;
  state.floats.push({ x: plot.x + plot.w / 2, y: plot.y, text: `+${def.yield} ${def.name}`, t: 0, life: 1.4 });
  plot.crop = null;
  plot.stage = 0;
  plot.water = 50;
  plot.dryNights = 0;
  plot.aphid = false;
  state.sfx.harvest();
  return null;
}

export function hoePlot(state, plot) {
  if (plot.weed) {
    plot.weed = false;
    state.stats.weeded += 1;
    state.sfx.hoe();
    return null;
  }
  if (plot.withered) {
    plot.crop = null;
    plot.withered = false;
    plot.stage = 0;
    state.stats.cleared += 1;
    state.sfx.hoe();
    return null;
  }
  if (!plot.tilled) {
    plot.tilled = true;
    plot.water = 30;
    state.sfx.hoe();
    return null;
  }
  return 'Already tilled — plant a seed here.';
}

// One night passes: watered crops grow, dry ones suffer, weeds and aphids
// arrive. Returns a short report the sleep screen shows the player.
export function runNight(state) {
  const report = { grew: 0, withered: 0, weeds: 0, aphids: 0, matured: [] };
  for (const plot of state.garden.plots) {
    if (plot.withered) continue;
    if (plot.crop) {
      const def = CROPS[plot.crop];
      const matureBefore = isMature(plot);
      if (plot.aphid) {
        // Aphids eat the night: no growth, and they stay until shooed.
      } else if (plot.water >= 50) {
        const boost = beeBoosted(state.garden, plot) ? 2 : 1;
        plot.stage = Math.min(def.days, plot.stage + boost);
        plot.dryNights = 0;
        report.grew += 1;
        if (!matureBefore && isMature(plot)) report.matured.push(def.name);
      } else {
        plot.dryNights += 1;
        if (plot.dryNights >= NIGHT.dryWitherDays) {
          plot.withered = true;
          report.withered += 1;
        }
      }
      plot.water = Math.max(0, plot.water - 55);
      if (!isMature(plot) && !plot.aphid && state.garden.rng.chance(NIGHT.aphidChance)) {
        plot.aphid = true;
        report.aphids += 1;
      }
    } else if (plot.tilled && !plot.weed && state.garden.rng.chance(NIGHT.weedChance)) {
      plot.weed = true;
      report.weeds += 1;
    }
    plot.sparkle = 0;
  }
  return report;
}

export function shooAphids(state, plot) {
  if (!plot.aphid) return null;
  plot.aphid = false;
  state.stats.shooed += 1;
  state.sfx.shoo();
  return 'Aphids shooed — this crop can grow again.';
}

export function cropCounts(state) {
  const counts = {};
  for (const kind of CROP_ORDER) counts[kind] = 0;
  for (const plot of state.garden.plots) {
    if (plot.crop) counts[plot.crop] += 1;
  }
  return counts;
}
