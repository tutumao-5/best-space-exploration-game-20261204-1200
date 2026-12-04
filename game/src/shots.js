// The screenshot scenes behind ?shot=start|play|survey|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (aim at the nearest objective, damp the approach, hold E when in range),
// so the frame is what a real game looks like and the same seed always gives the
// same frame.
import { FIELD, MISSIONS, SHIP, STATION } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 14;
const LIMIT_SECONDS = 1500;
const STEP = 1 / 60;
const MAX_SPEED = 200;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/** Thrust toward `target`, damping to `arriveSpeed` as it closes in. */
function steer(state, target, arriveSpeed) {
  const ship = state.ship;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy) || 1;
  const want = clamp(dist * 0.9, arriveSpeed, MAX_SPEED);
  const dvx = (dx / dist) * want - ship.vx;
  const dvy = (dy / dist) * want - ship.vy;
  const mag = Math.hypot(dvx, dvy);
  if (mag < 12) return { tx: 0, ty: 0 };
  const scale = Math.min(1, mag / SHIP.accel);
  return { tx: (dvx / mag) * scale, ty: (dvy / mag) * scale };
}

/** The autopilot's one-step input for the current world state. */
function autopilot(state) {
  const ship = state.ship;
  const input = { tx: 0, ty: 0, fire: false, interact: false };
  const speed = Math.hypot(ship.vx, ship.vy);

  // Refuel first when the tank is low, and fill it right up before leaving:
  // leaving the dock on a third of a tank strands the ship halfway to the belt.
  if (ship.fuel < 45 || (state.docked && ship.fuel < 90)) {
    const stationDist = Math.hypot(ship.x - STATION.x, ship.y - STATION.y);
    if (stationDist > STATION.dockRange * 0.7) {
      return { ...steer(state, STATION, 40), fire: false, interact: false };
    }
    return { ...steer(state, STATION, 12), fire: false, interact: false };
  }

  // 1. Survey the nearest unsurveyed planet.
  let survey = null;
  let surveyGap = Infinity;
  for (const planet of state.planets) {
    if (planet.surveyed) continue;
    const gap = Math.hypot(ship.x - planet.x, ship.y - planet.y) - planet.radius;
    if (gap < surveyGap) { surveyGap = gap; survey = planet; }
  }
  if (survey && state.surveyedCount < MISSIONS.surveyTarget) {
    if (surveyGap < 55) {
      // Hold station inside scan range and scan.
      const hold = steer(state, { x: survey.x, y: survey.y }, 0);
      return { ...hold, fire: false, interact: true };
    }
    const approach = { x: survey.x + (ship.x - survey.x) * 0.55, y: survey.y + (ship.y - survey.y) * 0.55 };
    return { ...steer(state, approach, 90), fire: false, interact: false };
  }

  // 2. Mine crystals: collect loose ones first, then laser the nearest asteroid.
  if (state.crystalsCollected < MISSIONS.crystalTarget) {
    let crystal = null;
    let crystalDist = Infinity;
    for (const item of state.crystals) {
      if (!item.active) continue;
      const d = Math.hypot(ship.x - item.x, ship.y - item.y);
      if (d < crystalDist) { crystalDist = d; crystal = item; }
    }
    if (crystal) return { ...steer(state, crystal, 60), fire: false, interact: false };
    let rock = null;
    let rockDist = Infinity;
    for (const item of state.asteroids) {
      if (!item.active) continue;
      const d = Math.hypot(ship.x - item.x, ship.y - item.y);
      if (d < rockDist) { rockDist = d; rock = item; }
    }
    if (rock) {
      if (rockDist < SHIP.laserRange - 10) return { tx: 0, ty: 0, fire: true, interact: false };
      return { ...steer(state, rock, 120), fire: false, interact: false };
    }
  }

  // 3. Land on Thalassa: slow approach, then hold E.
  const thalassa = state.planets[1];
  const gap = Math.hypot(ship.x - thalassa.x, ship.y - thalassa.y) - thalassa.radius;
  if (!state.landed) {
    if (gap < 40 && speed < 45) return { tx: 0, ty: 0, fire: false, interact: true };
    const approach = { x: thalassa.x + (ship.x - thalassa.x) * 0.5, y: thalassa.y + (ship.y - thalassa.y) * 0.5 };
    return { ...steer(state, approach, gap < 120 ? 28 : 110), fire: false, interact: false };
  }

  return input;
}

/**
 * Set `world` to the named scene (start, play, survey or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'survey' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { tx: 0, ty: 0, fire: false, interact: false }, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
      if (world.step(STEP, autopilot(world.state), false) & (EVENT_OVER | EVENT_WIN)) break;
    }
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.credits };
  }
  if (name === 'survey') {
    const startSurveyed = world.state.surveyedCount;
    for (let i = 0; i < LIMIT_SECONDS / STEP; i += 1) {
      const events = world.step(STEP, autopilot(world.state), false);
      if (events & EVENT_OVER) break;
      if (world.state.surveyedCount > startSurveyed) {
        // Let the log entry and the surveyed badge settle for a beat.
        for (let j = 0; j < 30; j += 1) world.step(STEP, { tx: 0, ty: 0, fire: false, interact: false }, false);
        break;
      }
    }
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.credits };
  }
  // end: fly the whole mission to completion.
  for (let i = 0; i < LIMIT_SECONDS / STEP; i += 1) {
    const events = world.step(STEP, autopilot(world.state), false);
    if (events & EVENT_WIN) break;
    if (events & EVENT_OVER) break;
  }
  const total = world.state.credits + Math.max(0, Math.round(900 - world.state.elapsed));
  if (world.state.won) return { screen: SCREEN_WIN, best: total };
  return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: total };
}
