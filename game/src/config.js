// Sunroot Garden tuning: every number the game balances on lives here,
// so a reader can see the whole gardening economy at a glance.
export const VIEW = { w: 1280, h: 800 };

// The garden itself is one screen: no camera, the beds are the hero.
export const GARDEN = { x: 216, y: 84, w: 852, h: 616 };
export const HUD = { top: 76, left: 208, right: 204, bottom: 92 };

export const PLAYER = {
  speed: 250,
  radius: 15,
  reach: 108, // how far a tool or a click can work from the gardener
  swingTime: 0.22,
};

export const CAN = { capacity: 10 }; // waters per full watering can

export const GOAL_COINS = 400; // earn this much by the end of Autumn to win
export const DAYS_PER_SEASON = 7;
export const SEASONS = [
  { name: 'Spring', bonus: 'strawberry', bonusText: 'Strawberries +50%', tint: '#fff3c4' },
  { name: 'Summer', bonus: 'tomato', bonusText: 'Tomatoes +50% · Sunflowers +50%', tint: '#ffe9a8' },
  { name: 'Autumn', bonus: 'pumpkin', bonusText: 'Pumpkins +50%', tint: '#ffd9a0' },
];
export const TOTAL_DAYS = SEASONS.length * DAYS_PER_SEASON; // 21

// Crops: days = watered nights to mature; price = coins per fruit.
export const CROPS = {
  tomato: {
    name: 'Tomato', seedPrice: 2, sellPrice: 4, days: 2, yield: 1,
    season: 'Summer',
    stages: ['seed', 'sprout', 'vine', 'ripe tomato'],
    colors: { leaf: '#3f9e4d', fruit: '#e8442e' },
  },
  carrot: {
    name: 'Carrot', seedPrice: 3, sellPrice: 6, days: 3, yield: 1,
    season: null,
    stages: ['seed', 'sprout', 'tops', 'ripe carrot'],
    colors: { leaf: '#4caf50', fruit: '#ef7d1a' },
  },
  pumpkin: {
    name: 'Pumpkin', seedPrice: 5, sellPrice: 12, days: 4, yield: 1,
    season: 'Autumn',
    stages: ['seed', 'sprout', 'vine', 'ripe pumpkin'],
    colors: { leaf: '#2f8f3e', fruit: '#f08a1d' },
  },
  sunflower: {
    name: 'Sunflower', seedPrice: 2, sellPrice: 5, days: 2, yield: 1,
    season: 'Summer',
    stages: ['seed', 'sprout', 'bud', 'bloom'],
    colors: { leaf: '#3d9950', fruit: '#ffc93c' },
  },
  strawberry: {
    name: 'Strawberry', seedPrice: 4, sellPrice: 8, days: 3, yield: 1,
    season: 'Spring',
    stages: ['seed', 'sprout', 'runner', 'ripe berries'],
    colors: { leaf: '#2e8b47', fruit: '#e5314f' },
  },
};
export const CROP_ORDER = ['tomato', 'carrot', 'pumpkin', 'sunflower', 'strawberry'];

// Tools on the belt: hoe, watering can, then one seed pouch per crop.
export const TOOLS = [
  { id: 'hoe', key: '1', name: 'Hoe', verb: 'Till / clear' },
  { id: 'can', key: '2', name: 'Watering can', verb: 'Water' },
  { id: 'seed:tomato', key: '3', name: 'Tomato seeds', verb: 'Plant' },
  { id: 'seed:carrot', key: '4', name: 'Carrot seeds', verb: 'Plant' },
  { id: 'seed:pumpkin', key: '5', name: 'Pumpkin seeds', verb: 'Plant' },
  { id: 'seed:sunflower', key: '6', name: 'Sunflower seeds', verb: 'Plant' },
  { id: 'seed:strawberry', key: '7', name: 'Strawberry seeds', verb: 'Plant' },
];

// Nightly chances, rolled per plot with the seeded RNG.
export const NIGHT = {
  weedChance: 0.14, // an empty tilled plot sprouts a weed
  aphidChance: 0.09, // a growing crop gets aphids
  dryWitherDays: 2, // waterless nights before a crop withers
};

// Garden beds: 4 beds, 6 plots each. Plot size in pixels.
export const PLOT = { w: 76, h: 64, gap: 8 };
export const BEDS = [
  { x: 240, y: 116, cols: 6, rows: 1 },
  { x: 240, y: 268, cols: 6, rows: 1 },
  { x: 240, y: 420, cols: 6, rows: 1 },
  { x: 240, y: 572, cols: 6, rows: 1 },
];

// Fixed garden furniture, in garden coordinates.
export const POND = { x: 816, y: 116, w: 200, h: 118 }; // refill the can here
export const STALL = { x: 816, y: 268, w: 200, h: 118 }; // sell the harvest here
export const SHED = { x: 816, y: 420, w: 200, h: 118 }; // sleep here to end the day
export const COMPOST = { x: 816, y: 572, w: 200, h: 96 }; // withered crops go here

export const START = {
  coins: 12,
  seeds: { tomato: 6, carrot: 4, pumpkin: 2, sunflower: 2, strawberry: 2 },
  water: CAN.capacity,
  spawn: { x: 620, y: 688 },
};

export function seasonOf(day) {
  return SEASONS[Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON))];
}
export function dayInSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}
export function seasonDayCount(day) {
  return Math.floor((day - 1) / DAYS_PER_SEASON) * DAYS_PER_SEASON + 1;
}
