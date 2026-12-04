// Every tuning number and colour in one place. The playfield is a fixed 1280x720
// logical area; the right 264 px is the mission sidebar, the rest is the star map.
// The renderer scales the field to the window, so no rule depends on screen size.

export const FIELD = { width: 1280, height: 720, sidebarX: 1016, sidebarWidth: 264 };

export const STEP = 1 / 60;

export const SUN = { x: 330, y: 360, radius: 46 };

/** Planets orbit the sun. angle0 is the starting angle (radians), speed the orbit rate. */
export const PLANETS = [
  { name: 'Virelia', kind: 'rocky', radius: 16, orbit: 112, angle0: 0.6, speed: 0.055, color: '#e07840', dark: '#8a3d1c', note: 'Rust-red desert world' },
  { name: 'Thalassa', kind: 'ocean', radius: 20, orbit: 182, angle0: 2.4, speed: 0.038, color: '#4fa8e0', dark: '#1d5a8a', note: 'Blue oceans — land here', landable: true },
  { name: 'Kestrel-9', kind: 'giant', radius: 30, orbit: 256, angle0: 4.2, speed: 0.026, color: '#b78ae0', dark: '#5f3a8a', note: 'Banded gas giant' },
  { name: 'Ferrum', kind: 'iron', radius: 14, orbit: 330, angle0: 5.5, speed: 0.019, color: '#b8bcc4', dark: '#5c6068', note: 'Cratered iron world' },
];

export const STATION = { name: 'Haven Station', x: 920, y: 132, radius: 26, dockRange: 78 };

export const ANOMALIES = [
  { name: 'Signal Alpha', x: 868, y: 566 },
  { name: 'Signal Beta', x: 132, y: 118 },
];

export const SHIP = {
  radius: 11,
  accel: 260,
  maxSpeed: 330,
  drag: 0.22,
  fuelMax: 100,
  thrustBurn: 5.5,
  laserCost: 4,
  laserRange: 230,
  laserCooldown: 0.35,
  hullMax: 100,
  invulnerable: 1.2,
};

export const MISSIONS = {
  surveyTarget: 3,
  crystalTarget: 10,
  scanSeconds: 1.2,
  landSeconds: 1.5,
  investigateSeconds: 0.8,
};

export const REWARDS = { survey: 120, anomaly: 80, crystal: 15, land: 300 };

export const ASTEROID = {
  count: 14,
  beltMin: 205,
  beltMax: 300,
  radiusMin: 9,
  radiusMax: 20,
  crystalChance: 0.65,
  respawnSeconds: 20,
  hitDamage: 10,
};

export const METEOR = {
  interval: 9,
  intervalJitter: 4,
  speedMin: 180,
  speedMax: 260,
  radiusMin: 7,
  radiusMax: 12,
  hitDamage: 18,
};

export const FUEL_CELL = { interval: 22, max: 2, amount: 35, radius: 9 };

export const PALETTE = {
  backdrop: '#05070f',
  sky: '#0a0e22',
  panel: '#10142a',
  panelEdge: '#2a3160',
  text: '#eef1ff',
  muted: '#9aa3c7',
  dim: '#6b7398',
  accent: '#ffd166',
  cyan: '#59e3ff',
  green: '#7be495',
  red: '#ff5d5d',
  orange: '#ff9a3d',
  fuel: '#ffb347',
  hull: '#7be495',
  ship: '#e8ecff',
  flame: '#ffb347',
  crystal: '#59e3ff',
  logLine: '#c8d0f0',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export const BEST_KEY = 'starfarer.best';
