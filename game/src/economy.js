// Coins, the seed shop, and the market stall. Selling is the only way
// coins arrive; seeds are the only thing coins buy. The season bonus pays
// half again for the crop the season favours.
import { CROPS, CROP_ORDER, GOAL_COINS, seasonOf } from './config.js';

export function sellPriceOf(kind, day) {
  const def = CROPS[kind];
  const season = seasonOf(day);
  const bonus = season.bonus === kind ? 1.5 : 1;
  return def.sellPrice * bonus;
}

export function createEconomy() {
  return { coins: 0, earned: 0, sold: 0 };
}

export function buySeed(state, kind) {
  const def = CROPS[kind];
  if (state.coins < def.seedPrice) return `Not enough coins — ${def.name} seeds cost $${def.seedPrice}.`;
  state.coins -= def.seedPrice;
  state.seeds[kind] = (state.seeds[kind] ?? 0) + 1;
  state.sfx.coin();
  return null;
}

export function sellAll(state) {
  const kinds = CROP_ORDER.filter((k) => (state.harvest[k] ?? 0) > 0);
  if (kinds.length === 0) return 'Harvest basket is empty — pick something ripe first.';
  let total = 0;
  const parts = [];
  for (const kind of kinds) {
    const n = state.harvest[kind];
    const price = sellPriceOf(kind, state.day);
    const value = n * price;
    total += value;
    parts.push(`${n}× ${CROPS[kind].name} $${value}`);
    state.harvest[kind] = 0;
  }
  state.coins += total;
  state.earned += total;
  state.sold += total;
  state.stats.sold += total;
  state.sfx.sell();
  const goal = state.earned >= GOAL_COINS ? ' — goal reached!' : ` ($${state.earned} / $${GOAL_COINS} goal)`;
  return `Sold ${parts.join(', ')} for $${total}${goal}`;
}
