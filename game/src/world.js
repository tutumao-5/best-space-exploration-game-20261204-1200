// The game's rules and state, with no drawing and no browser in it: the ship, the
// orbiting planets, the asteroid belt, meteors, the station, the missions and the
// discovery log. step() advances one fixed step and returns what happened as bit
// flags, so the caller can react (sound, announcements) without the world knowing
// about screens or sound. Nothing here allocates after createWorld returns, except
// the short discovery log.

import {
  ANOMALIES, ASTEROID, FIELD, FUEL_CELL, METEOR, MISSIONS, PLANETS, REWARDS,
  SHIP, STATION, SUN,
} from './config.js';

export const EVENT_HIT = 1;
export const EVENT_PICKUP = 2;
export const EVENT_SCAN = 4;
export const EVENT_LAND = 8;
export const EVENT_DISCOVER = 16;
export const EVENT_OVER = 32;
export const EVENT_WIN = 64;
export const EVENT_FUEL = 128;
export const EVENT_LASER = 256;
export const EVENT_DOCK = 512;

function distance(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

export function createWorld(random) {
  const playWidth = FIELD.sidebarX;

  const ship = {
    x: 880, y: 470, vx: 0, vy: 0, angle: -Math.PI / 2,
    fuel: SHIP.fuelMax, hull: SHIP.hullMax, invulnerable: 0, laserCooldown: 0,
  };
  const planets = PLANETS.map((def) => ({ ...def, x: 0, y: 0, surveyed: false }));
  const asteroids = [];
  for (let i = 0; i < ASTEROID.count; i += 1) {
    const verts = [];
    const n = 7 + Math.floor(random() * 4);
    for (let v = 0; v < n; v += 1) verts.push(0.72 + random() * 0.5);
    asteroids.push({
      active: true, x: 0, y: 0, vx: 0, vy: 0, radius: 0, verts, spin: 0, angle: 0,
      hasCrystal: false, respawnTimer: 0,
    });
  }
  const crystals = [];
  for (let i = 0; i < 24; i += 1) crystals.push({ active: false, x: 0, y: 0, vx: 0, vy: 0 });
  const fuelCells = [];
  for (let i = 0; i < FUEL_CELL.max; i += 1) fuelCells.push({ active: false, x: 0, y: 0, bob: 0 });
  const meteors = [];
  for (let i = 0; i < 8; i += 1) meteors.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, radius: 0 });
  const anomalies = ANOMALIES.map((def) => ({ ...def, investigated: false }));

  const state = {
    ship, planets, asteroids, crystals, fuelCells, meteors, anomalies,
    elapsed: 0, credits: 0, crystalsCollected: 0, surveyedCount: 0,
    anomaliesFound: 0, landed: false, over: false, overReason: '',
    won: false, scanProgress: 0, scanTarget: -1, landProgress: 0,
    investigateProgress: 0, investigateTarget: -1, docked: false,
    strandedTimer: 0, meteorTimer: METEOR.interval, fuelCellTimer: 8,
    laserBeam: { x1: 0, y1: 0, x2: 0, y2: 0, timer: 0 },
    waypoint: null, log: [], best: 0, lastDockLog: -100,
  };

  function log(text) {
    state.log.push({ time: state.elapsed, text });
    if (state.log.length > 8) state.log.shift();
  }

  function placeAsteroid(item) {
    const angle = random() * Math.PI * 2;
    const radius = ASTEROID.beltMin + random() * (ASTEROID.beltMax - ASTEROID.beltMin);
    item.x = SUN.x + Math.cos(angle) * radius;
    item.y = SUN.y + Math.sin(angle) * radius;
    const orbitSpeed = 14 + random() * 10;
    item.vx = -Math.sin(angle) * orbitSpeed;
    item.vy = Math.cos(angle) * orbitSpeed;
    item.radius = ASTEROID.radiusMin + random() * (ASTEROID.radiusMax - ASTEROID.radiusMin);
    item.angle = random() * Math.PI * 2;
    item.spin = (random() - 0.5) * 0.6;
    item.hasCrystal = random() < ASTEROID.crystalChance;
    item.active = true;
    item.respawnTimer = 0;
  }

  function spawnCrystal(x, y) {
    for (const crystal of crystals) {
      if (crystal.active) continue;
      crystal.active = true;
      crystal.x = x;
      crystal.y = y;
      const angle = random() * Math.PI * 2;
      const speed = 18 + random() * 30;
      crystal.vx = Math.cos(angle) * speed;
      crystal.vy = Math.sin(angle) * speed;
      return;
    }
  }

  function spawnFuelCell() {
    for (const cell of fuelCells) {
      if (cell.active) continue;
      cell.active = true;
      cell.x = 80 + random() * (playWidth - 160);
      cell.y = 80 + random() * (FIELD.height - 160);
      cell.bob = random() * Math.PI * 2;
      return;
    }
  }

  function spawnMeteor() {
    for (const meteor of meteors) {
      if (meteor.active) continue;
      const edge = Math.floor(random() * 4);
      let x = 0;
      let y = 0;
      if (edge === 0) { x = -20; y = random() * FIELD.height; }
      else if (edge === 1) { x = playWidth + 20; y = random() * FIELD.height; }
      else if (edge === 2) { x = random() * playWidth; y = -20; }
      else { x = random() * playWidth; y = FIELD.height + 20; }
      const tx = random() * playWidth;
      const ty = random() * FIELD.height;
      const dx = tx - x;
      const dy = ty - y;
      const len = Math.sqrt(dx * dx + dy * dy) || 1;
      const speed = METEOR.speedMin + random() * (METEOR.speedMax - METEOR.speedMin);
      meteor.active = true;
      meteor.x = x;
      meteor.y = y;
      meteor.vx = (dx / len) * speed;
      meteor.vy = (dy / len) * speed;
      meteor.radius = METEOR.radiusMin + random() * (METEOR.radiusMax - METEOR.radiusMin);
      return;
    }
  }

  function planetPosition(planet) {
    const angle = planet.angle0 + planet.speed * state.elapsed;
    return { x: SUN.x + Math.cos(angle) * planet.orbit, y: SUN.y + Math.sin(angle) * planet.orbit };
  }

  function damage(amount, events) {
    if (ship.invulnerable > 0) return events;
    ship.hull = Math.max(0, ship.hull - amount);
    ship.invulnerable = SHIP.invulnerable;
    return events | EVENT_HIT;
  }

  function checkWin() {
    if (!state.won && state.surveyedCount >= MISSIONS.surveyTarget
      && state.crystalsCollected >= MISSIONS.crystalTarget && state.landed) {
      state.won = true;
      return EVENT_WIN;
    }
    return 0;
  }

  function reset() {
    ship.x = 880;
    ship.y = 470;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.fuel = SHIP.fuelMax;
    ship.hull = SHIP.hullMax;
    ship.invulnerable = 0;
    ship.laserCooldown = 0;
    for (const planet of planets) planet.surveyed = false;
    for (const item of asteroids) placeAsteroid(item);
    for (const crystal of crystals) crystal.active = false;
    for (const cell of fuelCells) cell.active = false;
    for (const meteor of meteors) meteor.active = false;
    for (const anomaly of anomalies) anomaly.investigated = false;
    state.elapsed = 0;
    state.credits = 0;
    state.crystalsCollected = 0;
    state.surveyedCount = 0;
    state.anomaliesFound = 0;
    state.landed = false;
    state.over = false;
    state.overReason = '';
    state.won = false;
    state.scanProgress = 0;
    state.scanTarget = -1;
    state.landProgress = 0;
    state.investigateProgress = 0;
    state.investigateTarget = -1;
    state.docked = false;
    state.strandedTimer = 0;
    state.meteorTimer = METEOR.interval;
    state.fuelCellTimer = 8;
    state.laserBeam.timer = 0;
    state.waypoint = null;
    state.lastDockLog = -100;
    state.log.length = 0;
    log('Departed Haven Station. Survey 3 planets, mine 10 crystals, land on Thalassa.');
  }

  /**
   * One fixed step. `input` is { tx, ty, fire, interact } (thrust vector -1..1, edge
   * fire, held interact). With `harmless` set (the title screen's backdrop) the ship
   * idles, nothing is damaged and nothing scores.
   */
  function step(dt, input, harmless) {
    let events = 0;
    state.elapsed += dt;
    for (const planet of planets) {
      const pos = planetPosition(planet);
      planet.x = pos.x;
      planet.y = pos.y;
    }
    if (state.laserBeam.timer > 0) state.laserBeam.timer -= dt;
    if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);
    if (ship.laserCooldown > 0) ship.laserCooldown -= dt;

    for (const item of asteroids) {
      if (!item.active) {
        item.respawnTimer -= dt;
        if (item.respawnTimer <= 0) placeAsteroid(item);
        continue;
      }
      item.x += item.vx * dt;
      item.y += item.vy * dt;
      item.angle += item.spin * dt;
    }
    for (const crystal of crystals) {
      if (!crystal.active) continue;
      crystal.x += crystal.vx * dt;
      crystal.y += crystal.vy * dt;
      crystal.vx *= (1 - 0.6 * dt);
      crystal.vy *= (1 - 0.6 * dt);
      // Crystals never leave the map: one that drifts past the edge would be
      // unreachable and the autopilot would pin the ship against the wall.
      if (crystal.x < 8) { crystal.x = 8; crystal.vx = Math.abs(crystal.vx) * 0.5; }
      if (crystal.x > playWidth - 8) { crystal.x = playWidth - 8; crystal.vx = -Math.abs(crystal.vx) * 0.5; }
      if (crystal.y < 8) { crystal.y = 8; crystal.vy = Math.abs(crystal.vy) * 0.5; }
      if (crystal.y > FIELD.height - 8) { crystal.y = FIELD.height - 8; crystal.vy = -Math.abs(crystal.vy) * 0.5; }
    }
    for (const cell of fuelCells) {
      if (cell.active) cell.bob += dt;
    }
    for (const meteor of meteors) {
      if (!meteor.active) continue;
      meteor.x += meteor.vx * dt;
      meteor.y += meteor.vy * dt;
      if (meteor.x < -40 || meteor.x > playWidth + 40 || meteor.y < -40 || meteor.y > FIELD.height + 40) {
        meteor.active = false;
      }
    }

    if (harmless) return events;

    // --- ship flight ---
    const thrusting = (input.tx !== 0 || input.ty !== 0) && ship.fuel > 0;
    if (thrusting) {
      const len = Math.sqrt(input.tx * input.tx + input.ty * input.ty) || 1;
      ship.vx += (input.tx / len) * SHIP.accel * dt;
      ship.vy += (input.ty / len) * SHIP.accel * dt;
      ship.angle = Math.atan2(input.ty, input.tx);
      ship.fuel = Math.max(0, ship.fuel - SHIP.thrustBurn * dt);
    }
    const drag = 1 - SHIP.drag * dt;
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    if (speed > 20 && !thrusting) ship.angle = Math.atan2(ship.vy, ship.vx);
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    if (ship.x < SHIP.radius) { ship.x = SHIP.radius; ship.vx = Math.abs(ship.vx) * 0.4; }
    if (ship.x > playWidth - SHIP.radius) { ship.x = playWidth - SHIP.radius; ship.vx = -Math.abs(ship.vx) * 0.4; }
    if (ship.y < SHIP.radius) { ship.y = SHIP.radius; ship.vy = Math.abs(ship.vy) * 0.4; }
    if (ship.y > FIELD.height - SHIP.radius) { ship.y = FIELD.height - SHIP.radius; ship.vy = -Math.abs(ship.vy) * 0.4; }

    // --- sun hazard ---
    const sunDist = distance(ship.x, ship.y, SUN.x, SUN.y);
    if (sunDist < SUN.radius + SHIP.radius + 4) {
      events = damage(5, events);
      const dx = (ship.x - SUN.x) / (sunDist || 1);
      const dy = (ship.y - SUN.y) / (sunDist || 1);
      ship.vx += dx * 260;
      ship.vy += dy * 260;
    }

    // --- laser ---
    if (input.fire && ship.laserCooldown <= 0 && ship.fuel >= SHIP.laserCost) {
      ship.laserCooldown = SHIP.laserCooldown;
      ship.fuel -= SHIP.laserCost;
      let target = null;
      let best = SHIP.laserRange;
      for (const item of asteroids) {
        if (!item.active) continue;
        const d = distance(ship.x, ship.y, item.x, item.y);
        if (d < best) { best = d; target = item; }
      }
      if (target) {
        state.laserBeam.x1 = ship.x;
        state.laserBeam.y1 = ship.y;
        state.laserBeam.x2 = target.x;
        state.laserBeam.y2 = target.y;
        state.laserBeam.timer = 0.18;
        const count = target.hasCrystal ? 3 : 2;
        for (let i = 0; i < count; i += 1) spawnCrystal(target.x, target.y);
        target.active = false;
        target.respawnTimer = ASTEROID.respawnSeconds;
        events |= EVENT_LASER;
      }
    }

    // --- survey / land / investigate (hold E near a target) ---
    state.scanTarget = -1;
    let nearestSurvey = null;
    let nearestSurveyDist = Infinity;
    for (let i = 0; i < planets.length; i += 1) {
      const planet = planets[i];
      if (planet.surveyed) continue;
      const d = distance(ship.x, ship.y, planet.x, planet.y) - planet.radius;
      if (d < nearestSurveyDist) { nearestSurveyDist = d; nearestSurvey = i; }
    }
    if (nearestSurvey !== null && nearestSurveyDist < 70) {
      state.scanTarget = nearestSurvey;
      if (input.interact) {
        state.scanProgress += dt / MISSIONS.scanSeconds;
        if (state.scanProgress >= 1) {
          const planet = planets[nearestSurvey];
          planet.surveyed = true;
          state.surveyedCount += 1;
          state.credits += REWARDS.survey;
          state.scanProgress = 0;
          log(`Surveyed ${planet.name}: ${planet.note}. +${REWARDS.survey} cr`);
          events |= EVENT_SCAN;
          events |= checkWin();
        }
      } else {
        state.scanProgress = Math.max(0, state.scanProgress - dt * 2);
      }
    } else {
      state.scanProgress = 0;
    }

    const thalassa = planets[1];
    const thalassaGap = distance(ship.x, ship.y, thalassa.x, thalassa.y) - thalassa.radius;
    if (!state.landed && thalassaGap < 42 && speed < 45) {
      if (input.interact) {
        state.landProgress += dt / MISSIONS.landSeconds;
        if (state.landProgress >= 1) {
          state.landed = true;
          state.credits += REWARDS.land;
          ship.vx = 0;
          ship.vy = 0;
          log(`Landed on Thalassa — oceans, breathable air. +${REWARDS.land} cr`);
          events |= EVENT_LAND;
          events |= checkWin();
        }
      } else {
        state.landProgress = Math.max(0, state.landProgress - dt * 2);
      }
    } else {
      state.landProgress = 0;
    }

    state.investigateTarget = -1;
    for (let i = 0; i < anomalies.length; i += 1) {
      const anomaly = anomalies[i];
      if (anomaly.investigated) continue;
      if (distance(ship.x, ship.y, anomaly.x, anomaly.y) < 60) {
        state.investigateTarget = i;
        if (input.interact) {
          state.investigateProgress += dt / MISSIONS.investigateSeconds;
          if (state.investigateProgress >= 1) {
            anomaly.investigated = true;
            state.anomaliesFound += 1;
            state.credits += REWARDS.anomaly;
            state.investigateProgress = 0;
            log(`${anomaly.name} decoded: alien beacon fragment. +${REWARDS.anomaly} cr`);
            events |= EVENT_DISCOVER;
          }
        } else {
          state.investigateProgress = Math.max(0, state.investigateProgress - dt * 2);
        }
        break;
      }
    }
    if (state.investigateTarget === -1) state.investigateProgress = 0;

    // --- docking: refuel and repair at Haven Station ---
    const stationDist = distance(ship.x, ship.y, STATION.x, STATION.y);
    const wasDocked = state.docked;
    state.docked = stationDist < STATION.dockRange && speed < 70;
    if (state.docked) {
      if (!wasDocked && state.elapsed - state.lastDockLog > 20) {
        state.lastDockLog = state.elapsed;
        log('Docked at Haven Station — refuelling.');
        events |= EVENT_DOCK;
      }
      ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + 25 * dt);
      ship.hull = Math.min(SHIP.hullMax, ship.hull + 6 * dt);
    }

    // --- collisions (a hit only counts — and only logs — past the shield timer) ---
    for (const item of asteroids) {
      if (!item.active) continue;
      if (ship.invulnerable === 0 && distance(ship.x, ship.y, item.x, item.y) < item.radius + SHIP.radius) {
        events = damage(ASTEROID.hitDamage, events);
        const dx = (ship.x - item.x) / (distance(ship.x, ship.y, item.x, item.y) || 1);
        const dy = (ship.y - item.y) / (distance(ship.x, ship.y, item.x, item.y) || 1);
        ship.vx += dx * 180;
        ship.vy += dy * 180;
        log('Hull scraped on an asteroid.');
      }
    }
    for (const meteor of meteors) {
      if (!meteor.active) continue;
      if (ship.invulnerable === 0 && distance(ship.x, ship.y, meteor.x, meteor.y) < meteor.radius + SHIP.radius) {
        meteor.active = false;
        events = damage(METEOR.hitDamage, events);
        log('Meteor strike! Hull damaged.');
      }
    }

    // --- pickups ---
    for (const crystal of crystals) {
      if (!crystal.active) continue;
      const d = distance(ship.x, ship.y, crystal.x, crystal.y);
      if (d < 70) {
        crystal.vx += ((ship.x - crystal.x) / (d || 1)) * 260 * dt;
        crystal.vy += ((ship.y - crystal.y) / (d || 1)) * 260 * dt;
      }
      if (d < SHIP.radius + 8) {
        crystal.active = false;
        state.crystalsCollected += 1;
        state.credits += REWARDS.crystal;
        events |= EVENT_PICKUP;
        if (state.crystalsCollected === 5) log('5 crystals banked — halfway to the quota.');
        if (state.crystalsCollected === MISSIONS.crystalTarget) {
          log(`Crystal quota reached (${MISSIONS.crystalTarget}).`);
          events |= checkWin();
        }
      }
    }
    for (const cell of fuelCells) {
      if (!cell.active) continue;
      if (distance(ship.x, ship.y, cell.x, cell.y) < SHIP.radius + FUEL_CELL.radius) {
        cell.active = false;
        ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + FUEL_CELL.amount);
        log(`Fuel cell collected (+${FUEL_CELL.amount} fuel).`);
        events |= EVENT_FUEL;
      }
    }

    // --- spawners ---
    state.meteorTimer -= dt;
    if (state.meteorTimer <= 0) {
      spawnMeteor();
      state.meteorTimer = METEOR.interval + random() * METEOR.intervalJitter;
    }
    state.fuelCellTimer -= dt;
    if (state.fuelCellTimer <= 0) {
      spawnFuelCell();
      state.fuelCellTimer = FUEL_CELL.interval;
    }

    // --- stranded / destroyed ---
    if (ship.fuel <= 0 && speed < 8 && !state.docked) {
      state.strandedTimer += dt;
      if (state.strandedTimer > 4 && !state.over) {
        state.over = true;
        state.overReason = 'stranded';
        log('Fuel exhausted — adrift in the dark.');
        return events | EVENT_OVER;
      }
    } else {
      state.strandedTimer = 0;
    }
    if (ship.hull <= 0 && !state.over) {
      state.over = true;
      state.overReason = 'destroyed';
      log('Hull breached — the Starfarer is lost.');
      return events | EVENT_OVER;
    }
    return events;
  }

  reset();
  return { state, reset, step, planetPosition };
}
