// Tidebreak Harbor — every tuning number, species and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, waterY: 348, pierTop: 318, pierEndX: 780 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** One day of fishing, dawn to dusk, in real seconds. */
export const DAY_SECONDS = 180;

/** The angler walks the pier. */
export const ANGLER = { speed: 300, minX: 110, maxX: 730, y: 318 };

/** Casting: hold to charge, release to throw. Power 0..1 maps to distance. */
export const CAST = { minDist: 130, maxDist: 560, chargeRate: 0.9, flySeconds: 0.55 };

/** The bite window: how long the angler has to strike after the "!" appears. */
export const BITE_WINDOW = 0.8;

/** Reeling: hold to wind in, watch the tension gauge. */
export const REEL = {
  windSpeed: 150,
  tensionRiseReeling: 0.55,
  tensionRiseSurge: 0.9,
  tensionFall: 0.5,
  slackEscapeSeconds: 1.6,
  catchDist: 26,
};

/** Fish species, common to legendary. value is coins per kilogram, roughly. */
export const SPECIES = [
  { id: 'bluegill', name: 'Bluegill', color: '#7fb069', belly: '#e9f5d6', minKg: 0.2, maxKg: 0.5, valuePerKg: 14, rarity: 30, depth: 0.35, speed: 55, fight: 0.5, jump: 0.05 },
  { id: 'perch', name: 'Yellow Perch', color: '#d9a441', belly: '#f7e8c3', minKg: 0.3, maxKg: 0.7, valuePerKg: 16, rarity: 24, depth: 0.5, speed: 70, fight: 0.7, jump: 0.08 },
  { id: 'catfish', name: 'Channel Catfish', color: '#6b7280', belly: '#d1d5db', minKg: 1.0, maxKg: 3.0, valuePerKg: 11, rarity: 14, depth: 0.8, speed: 45, fight: 0.9, jump: 0.03 },
  { id: 'bass', name: 'Largemouth Bass', color: '#4d7c0f', belly: '#d9f99d', minKg: 0.8, maxKg: 2.0, valuePerKg: 18, rarity: 13, depth: 0.45, speed: 95, fight: 1.1, jump: 0.22 },
  { id: 'trout', name: 'Rainbow Trout', color: '#c2703d', belly: '#fde68a', minKg: 0.5, maxKg: 1.5, valuePerKg: 30, rarity: 9, depth: 0.6, speed: 120, fight: 1.4, jump: 0.3 },
  { id: 'carp', name: 'Mirror Carp', color: '#b45309', belly: '#fef3c7', minKg: 2.0, maxKg: 5.0, valuePerKg: 13, rarity: 6, depth: 0.85, speed: 60, fight: 1.2, jump: 0.1 },
  { id: 'salmon', name: 'Harbor Salmon', color: '#e0655a', belly: '#fecaca', minKg: 1.5, maxKg: 4.0, valuePerKg: 24, rarity: 3, depth: 0.65, speed: 140, fight: 1.7, jump: 0.4 },
  { id: 'koi', name: 'Golden Koi', color: '#f5b301', belly: '#fff7cc', minKg: 0.5, maxKg: 1.0, valuePerKg: 160, rarity: 1, depth: 0.4, speed: 110, fight: 1.5, jump: 0.35 },
];

/** Gear sold in the shop (B between casts, or at sunset). Level 0 is what you start with. */
export const RODS = [
  { name: 'Bamboo Rod', price: 0, green: 0.34, wind: 1.0, desc: 'A trusty starter rod.' },
  { name: 'Fiberglass Rod', price: 60, green: 0.46, wind: 1.15, desc: 'Wider safe zone, faster reel.' },
  { name: 'Carbon Rod', price: 150, green: 0.58, wind: 1.35, desc: 'Pro gear. Forgiving and quick.' },
];
export const LINES = [
  { name: 'Standard Line', price: 0, snap: 1.0, desc: 'Snaps if tension maxes out.' },
  { name: 'Braided Line', price: 40, snap: 1.25, desc: 'Holds 25% past the red.' },
  { name: 'Steel Leader', price: 100, snap: 1.6, desc: 'Almost unbreakable.' },
];
export const BAITS = [
  { name: 'Bread Crumbs', price: 0, biteRate: 1.0, rareBoost: 1.0, desc: 'Slow bites, common fish.' },
  { name: 'Garden Worms', price: 25, biteRate: 1.6, rareBoost: 1.3, desc: 'Bites come sooner.' },
  { name: 'Glow Lures', price: 80, biteRate: 1.4, rareBoost: 2.2, desc: 'Rare fish can\'t resist.' },
];

/** How many fish swim under the pier at once. */
export const FISH_POOL = 14;

export const PALETTE = {
  skyDawn: ['#f7c873', '#f2a65a', '#e07856'],
  skyNoon: ['#7ec8e3', '#a8d8ea', '#d6eef7'],
  skyDusk: ['#e07856', '#b85c8a', '#5b4a8a'],
  waterDeep: '#14506e',
  waterShallow: '#2e7d9e',
  waterLine: '#9fd8e8',
  pierWood: '#8a5a33',
  pierDark: '#6b4423',
  pierLight: '#a9743f',
  sand: '#c9a86a',
  text: '#fdf6e3',
  darkText: '#22303a',
  muted: '#b8c4c9',
  panel: 'rgba(16, 32, 44, 0.88)',
  panelEdge: '#f5b301',
  gold: '#f5b301',
  green: '#7ee787',
  red: '#ff6b5e',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best day value is kept between visits (this browser only). */
export const BEST_KEY = 'tidebreak-harbor.best-day';
