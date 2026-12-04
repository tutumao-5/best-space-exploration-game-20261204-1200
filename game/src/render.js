// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the
// backdrop colour. Canvas shapes and text only — no images, no fonts to load.

import { FIELD, FONT, MISSIONS, PALETTE, SHIP, STATION, SUN } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const HUD_HEIGHT = 46;
const SIDEBAR_X = FIELD.sidebarX;

function mulberry32(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  // Fixed starfield and nebulae, seeded once so every run paints the same sky.
  const starRandom = mulberry32(20261204);
  const stars = [];
  for (let i = 0; i < 210; i += 1) {
    stars.push({
      x: starRandom() * SIDEBAR_X, y: starRandom() * FIELD.height,
      r: 0.5 + starRandom() * 1.4, twinkle: starRandom() * Math.PI * 2,
      warm: starRandom() < 0.25,
    });
  }
  const nebulae = [
    { x: 180, y: 130, r: 190, color: 'rgba(88, 60, 160, 0.16)' },
    { x: 860, y: 560, r: 220, color: 'rgba(30, 90, 140, 0.14)' },
    { x: 560, y: 90, r: 150, color: 'rgba(160, 60, 90, 0.10)' },
  ];

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  function wrapLines(value, maxWidth, size) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    const words = String(value).split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const next = line === '' ? word : `${line} ${word}`;
      if (context.measureText(next).width > maxWidth && line !== '') {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    if (line !== '') lines.push(line);
    return lines;
  }

  function bar(x, y, width, height, fraction, fill, label) {
    context.fillStyle = '#1c2242';
    context.fillRect(x, y, width, height);
    context.fillStyle = fill;
    context.fillRect(x, y, Math.max(0, Math.min(1, fraction)) * width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);
    if (label) text(label, x + width / 2, y + height / 2 + 1, 12, '#0a0e22', 'center', 'middle');
  }

  function drawSky(state) {
    context.fillStyle = PALETTE.sky;
    context.fillRect(0, 0, SIDEBAR_X, FIELD.height);
    for (const nebula of nebulae) {
      const gradient = context.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.r);
      gradient.addColorStop(0, nebula.color);
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = gradient;
      context.fillRect(nebula.x - nebula.r, nebula.y - nebula.r, nebula.r * 2, nebula.r * 2);
    }
    const t = state.elapsed;
    for (const star of stars) {
      const alpha = 0.45 + 0.4 * Math.sin(t * 1.4 + star.twinkle);
      context.globalAlpha = alpha;
      context.fillStyle = star.warm ? '#ffe9c4' : '#dfe8ff';
      context.beginPath();
      context.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawSun() {
    const gradient = context.createRadialGradient(SUN.x, SUN.y, 4, SUN.x, SUN.y, SUN.radius + 42);
    gradient.addColorStop(0, 'rgba(255, 214, 110, 0.55)');
    gradient.addColorStop(0.45, 'rgba(255, 150, 60, 0.18)');
    gradient.addColorStop(1, 'rgba(255, 150, 60, 0)');
    context.fillStyle = gradient;
    context.beginPath();
    context.arc(SUN.x, SUN.y, SUN.radius + 42, 0, Math.PI * 2);
    context.fill();
    const core = context.createRadialGradient(SUN.x - 10, SUN.y - 12, 4, SUN.x, SUN.y, SUN.radius);
    core.addColorStop(0, '#fff3c4');
    core.addColorStop(0.6, '#ffc85e');
    core.addColorStop(1, '#ff8c2e');
    context.fillStyle = core;
    context.beginPath();
    context.arc(SUN.x, SUN.y, SUN.radius, 0, Math.PI * 2);
    context.fill();
    text('SOL', SUN.x, SUN.y + SUN.radius + 20, 13, PALETTE.muted, 'center');
  }

  function drawOrbits(state) {
    context.strokeStyle = 'rgba(150, 165, 220, 0.16)';
    context.setLineDash([4, 7]);
    context.lineWidth = 1;
    for (const planet of state.planets) {
      context.beginPath();
      context.arc(SUN.x, SUN.y, planet.orbit, 0, Math.PI * 2);
      context.stroke();
    }
    context.setLineDash([]);
  }

  function drawPlanet(state, planet) {
    const gradient = context.createRadialGradient(
      planet.x - planet.radius * 0.35, planet.y - planet.radius * 0.4, 2,
      planet.x, planet.y, planet.radius,
    );
    gradient.addColorStop(0, planet.color);
    gradient.addColorStop(1, planet.dark);
    context.fillStyle = gradient;
    context.beginPath();
    context.arc(planet.x, planet.y, planet.radius, 0, Math.PI * 2);
    context.fill();
    if (planet.kind === 'giant') {
      context.strokeStyle = 'rgba(255,255,255,0.35)';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(planet.x, planet.y, planet.radius * 0.62, 0.15 * Math.PI, 0.85 * Math.PI);
      context.stroke();
      context.beginPath();
      context.arc(planet.x, planet.y, planet.radius * 0.3, 1.1 * Math.PI, 1.9 * Math.PI);
      context.stroke();
      context.lineWidth = 1;
    }
    if (planet.kind === 'iron') {
      context.fillStyle = 'rgba(0,0,0,0.25)';
      context.beginPath();
      context.arc(planet.x - 5, planet.y + 3, 3, 0, Math.PI * 2);
      context.arc(planet.x + 6, planet.y - 5, 2, 0, Math.PI * 2);
      context.fill();
    }
    if (planet.kind === 'ocean') {
      context.fillStyle = 'rgba(255,255,255,0.5)';
      context.beginPath();
      context.ellipse(planet.x - 4, planet.y - 6, 7, 3, -0.5, 0, Math.PI * 2);
      context.ellipse(planet.x + 6, planet.y + 5, 5, 2, 0.4, 0, Math.PI * 2);
      context.fill();
    }
    text(planet.name, planet.x, planet.y - planet.radius - 8, 14, PALETTE.text, 'center');
    if (planet.surveyed) {
      text('✓ SURVEYED', planet.x, planet.y + planet.radius + 16, 11, PALETTE.green, 'center');
    }
    const index = state.planets.indexOf(planet);
    if (state.scanTarget === index) {
      context.strokeStyle = PALETTE.cyan;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(planet.x, planet.y, planet.radius + 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * state.scanProgress);
      context.stroke();
      context.lineWidth = 1;
      text('SCANNING… hold E', planet.x, planet.y + planet.radius + 16, 12, PALETTE.cyan, 'center');
    } else if (!planet.surveyed && state.screen === SCREEN_PLAY) {
      context.strokeStyle = 'rgba(89, 227, 255, 0.35)';
      context.setLineDash([3, 5]);
      context.beginPath();
      context.arc(planet.x, planet.y, planet.radius + 12, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
    }
    if (planet.landable && !state.landed && state.screen === SCREEN_PLAY) {
      text('LAND [E] when slow', planet.x, planet.y + planet.radius + 30, 11, PALETTE.accent, 'center');
    }
    if (state.landProgress > 0 && planet.landable) {
      context.strokeStyle = PALETTE.green;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(planet.x, planet.y, planet.radius + 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * state.landProgress);
      context.stroke();
      context.lineWidth = 1;
      text('LANDING…', planet.x, planet.y - planet.radius - 22, 12, PALETTE.green, 'center');
    }
  }

  function drawStation(state) {
    const pulse = 0.5 + 0.5 * Math.sin(state.elapsed * 2);
    context.strokeStyle = '#8fa3e8';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(STATION.x, STATION.y, STATION.radius, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.arc(STATION.x, STATION.y, STATION.radius * 0.55, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.moveTo(STATION.x - STATION.radius, STATION.y);
    context.lineTo(STATION.x + STATION.radius, STATION.y);
    context.stroke();
    context.fillStyle = '#cdd6ff';
    context.beginPath();
    context.arc(STATION.x, STATION.y, 5, 0, Math.PI * 2);
    context.fill();
    context.lineWidth = 1;
    context.strokeStyle = state.docked ? PALETTE.green : `rgba(123, 228, 149, ${0.25 + 0.35 * pulse})`;
    context.setLineDash([4, 6]);
    context.beginPath();
    context.arc(STATION.x, STATION.y, STATION.dockRange, 0, Math.PI * 2);
    context.stroke();
    context.setLineDash([]);
    text('HAVEN STATION', STATION.x, STATION.y - STATION.radius - 8, 13, PALETTE.text, 'center');
    text(state.docked ? 'DOCKED — refuelling' : 'dock to refuel + repair', STATION.x, STATION.y + STATION.radius + 16, 11, state.docked ? PALETTE.green : PALETTE.muted, 'center');
  }

  function drawAsteroid(item) {
    context.save();
    context.translate(item.x, item.y);
    context.rotate(item.angle);
    context.beginPath();
    for (let i = 0; i < item.verts.length; i += 1) {
      const angle = (i / item.verts.length) * Math.PI * 2;
      const r = item.radius * item.verts[i];
      if (i === 0) context.moveTo(Math.cos(angle) * r, Math.sin(angle) * r);
      else context.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    }
    context.closePath();
    context.fillStyle = '#6d5b4a';
    context.fill();
    context.strokeStyle = '#9a8878';
    context.lineWidth = 1;
    context.stroke();
    if (item.hasCrystal) {
      context.fillStyle = PALETTE.cyan;
      context.beginPath();
      context.arc(0, 0, 3, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  function drawCrystal(state, crystal) {
    const pulse = 0.6 + 0.4 * Math.sin(state.elapsed * 5 + crystal.x);
    context.save();
    context.translate(crystal.x, crystal.y);
    context.rotate(Math.PI / 4);
    context.globalAlpha = pulse;
    context.fillStyle = PALETTE.cyan;
    context.fillRect(-5, -5, 10, 10);
    context.globalAlpha = 1;
    context.fillStyle = '#d8fbff';
    context.fillRect(-2.5, -2.5, 5, 5);
    context.restore();
  }

  function drawFuelCell(state, cell) {
    const y = cell.y + Math.sin(cell.bob) * 3;
    context.fillStyle = PALETTE.fuel;
    context.fillRect(cell.x - 7, y - 10, 14, 20);
    context.fillStyle = '#0a0e22';
    context.font = `bold 13px ${FONT}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('F', cell.x, y + 1);
    context.strokeStyle = PALETTE.fuel;
    context.lineWidth = 1;
    context.strokeRect(cell.x - 9.5, y - 12.5, 19, 25);
  }

  function drawMeteor(meteor) {
    const len = 26;
    const dx = meteor.vx;
    const dy = meteor.vy;
    const speed = Math.sqrt(dx * dx + dy * dy) || 1;
    const ux = dx / speed;
    const uy = dy / speed;
    const gradient = context.createLinearGradient(
      meteor.x - ux * len, meteor.y - uy * len, meteor.x, meteor.y,
    );
    gradient.addColorStop(0, 'rgba(255, 120, 60, 0)');
    gradient.addColorStop(1, 'rgba(255, 160, 80, 0.9)');
    context.strokeStyle = gradient;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(meteor.x - ux * len, meteor.y - uy * len);
    context.lineTo(meteor.x, meteor.y);
    context.stroke();
    context.fillStyle = '#ffb37a';
    context.beginPath();
    context.arc(meteor.x, meteor.y, meteor.radius, 0, Math.PI * 2);
    context.fill();
  }

  function drawAnomaly(state, anomaly, index) {
    const pulse = 0.5 + 0.5 * Math.sin(state.elapsed * 3 + index * 2);
    if (anomaly.investigated) return;
    context.save();
    context.translate(anomaly.x, anomaly.y);
    context.rotate(Math.PI / 4);
    context.strokeStyle = `rgba(255, 209, 102, ${0.5 + 0.5 * pulse})`;
    context.lineWidth = 2;
    const size = 11 + pulse * 3;
    context.strokeRect(-size / 2, -size / 2, size, size);
    context.restore();
    text(anomaly.name, anomaly.x, anomaly.y - 20, 12, PALETTE.accent, 'center');
    if (state.investigateTarget === index) {
      text(`DECODING… ${Math.round(state.investigateProgress * 100)}%`, anomaly.x, anomaly.y + 24, 12, PALETTE.accent, 'center');
    } else {
      text('fly close + hold E', anomaly.x, anomaly.y + 24, 11, PALETTE.muted, 'center');
    }
  }

  function drawShip(state, thrusting) {
    const ship = state.ship;
    const blink = ship.invulnerable > 0 && Math.floor(ship.invulnerable * 10) % 2 === 0;
    if (state.laserBeam.timer > 0) {
      context.strokeStyle = 'rgba(89, 227, 255, 0.9)';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(state.laserBeam.x1, state.laserBeam.y1);
      context.lineTo(state.laserBeam.x2, state.laserBeam.y2);
      context.stroke();
      context.lineWidth = 1;
    }
    if (state.waypoint) {
      context.strokeStyle = 'rgba(255, 209, 102, 0.55)';
      context.setLineDash([5, 6]);
      context.beginPath();
      context.moveTo(ship.x, ship.y);
      context.lineTo(state.waypoint.x, state.waypoint.y);
      context.stroke();
      context.setLineDash([]);
      context.strokeStyle = PALETTE.accent;
      context.beginPath();
      context.arc(state.waypoint.x, state.waypoint.y, 8, 0, Math.PI * 2);
      context.stroke();
      const dist = Math.round(Math.hypot(state.waypoint.x - ship.x, state.waypoint.y - ship.y));
      text(`${dist} km`, state.waypoint.x + 12, state.waypoint.y - 8, 12, PALETTE.accent, 'left');
    }
    context.save();
    context.translate(ship.x, ship.y);
    context.rotate(ship.angle);
    if (thrusting && !blink) {
      const flicker = 12 + 8 * (0.5 + 0.5 * Math.sin(state.elapsed * 37));
      const flame = context.createLinearGradient(-SHIP.radius, 0, -SHIP.radius - flicker - 8, 0);
      flame.addColorStop(0, 'rgba(255, 200, 90, 0.95)');
      flame.addColorStop(1, 'rgba(255, 120, 40, 0)');
      context.fillStyle = flame;
      context.beginPath();
      context.moveTo(-SHIP.radius + 2, -5);
      context.lineTo(-SHIP.radius - flicker - 6, 0);
      context.lineTo(-SHIP.radius + 2, 5);
      context.closePath();
      context.fill();
    }
    if (!blink) {
      context.fillStyle = PALETTE.ship;
      context.beginPath();
      context.moveTo(SHIP.radius + 6, 0);
      context.lineTo(-SHIP.radius, -9);
      context.lineTo(-SHIP.radius + 4, 0);
      context.lineTo(-SHIP.radius, 9);
      context.closePath();
      context.fill();
      context.fillStyle = '#59e3ff';
      context.beginPath();
      context.arc(2, 0, 3.5, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
    if (ship.invulnerable > 0) {
      context.strokeStyle = 'rgba(89, 227, 255, 0.5)';
      context.beginPath();
      context.arc(ship.x, ship.y, SHIP.radius + 9, 0, Math.PI * 2);
      context.stroke();
    }
    const speed = Math.round(Math.hypot(ship.vx, ship.vy));
    text(`SPD ${speed}`, ship.x, ship.y + SHIP.radius + 16, 11, PALETTE.muted, 'center');
    if (ship.fuel <= 0) text('OUT OF FUEL', ship.x, ship.y - SHIP.radius - 12, 12, PALETTE.red, 'center');
  }

  function drawHud(state, best) {
    context.fillStyle = 'rgba(10, 14, 34, 0.92)';
    context.fillRect(0, 0, SIDEBAR_X, HUD_HEIGHT);
    context.strokeStyle = PALETTE.panelEdge;
    context.beginPath();
    context.moveTo(0, HUD_HEIGHT + 0.5);
    context.lineTo(SIDEBAR_X, HUD_HEIGHT + 0.5);
    context.stroke();
    text('FUEL', 16, 17, 13, PALETTE.muted, 'left');
    bar(62, 10, 120, 16, state.ship.fuel / SHIP.fuelMax, PALETTE.fuel, `${Math.round(state.ship.fuel)}`);
    text('HULL', 198, 17, 13, PALETTE.muted, 'left');
    bar(244, 10, 120, 16, state.ship.hull / SHIP.hullMax, state.ship.hull < 30 ? PALETTE.red : PALETTE.hull, `${Math.round(state.ship.hull)}`);
    text(`◆ CRYSTALS ${state.crystalsCollected}/${MISSIONS.crystalTarget}`, 396, 24, 17, PALETTE.cyan, 'left');
    text(`◈ ${state.credits} cr`, 580, 24, 17, PALETTE.accent, 'left');
    text(`TIME ${formatTime(state.elapsed)}`, 740, 24, 15, PALETTE.text, 'left');
    text(`BEST ${best}`, 880, 24, 15, PALETTE.text, 'left');
  }

  function missionLine(done, label, progress) {
    return { done, label, progress };
  }

  function drawSidebar(state, screen, best) {
    context.fillStyle = PALETTE.panel;
    context.fillRect(SIDEBAR_X, 0, FIELD.sidebarWidth, FIELD.height);
    context.strokeStyle = PALETTE.panelEdge;
    context.beginPath();
    context.moveTo(SIDEBAR_X + 0.5, 0);
    context.lineTo(SIDEBAR_X + 0.5, FIELD.height);
    context.stroke();

    let y = 26;
    text('★ STARFARER', SIDEBAR_X + 18, y, 21, PALETTE.text, 'left');
    y += 8;
    text('deep-space survey run', SIDEBAR_X + 18, y + 14, 13, PALETTE.muted, 'left');
    y += 34;
    context.strokeStyle = PALETTE.panelEdge;
    context.beginPath();
    context.moveTo(SIDEBAR_X + 18, y);
    context.lineTo(FIELD.width - 18, y);
    context.stroke();
    y += 26;

    text('MISSIONS', SIDEBAR_X + 18, y, 15, PALETTE.accent, 'left');
    y += 24;
    const missions = [
      missionLine(state.surveyedCount >= MISSIONS.surveyTarget,
        `Survey planets  ${state.surveyedCount}/${MISSIONS.surveyTarget}`),
      missionLine(state.crystalsCollected >= MISSIONS.crystalTarget,
        `Mine crystals  ${state.crystalsCollected}/${MISSIONS.crystalTarget}`),
      missionLine(state.landed, 'Land on Thalassa'),
      missionLine(state.anomaliesFound >= 2,
        `Decode signals  ${state.anomaliesFound}/2  (bonus)`),
    ];
    for (const mission of missions) {
      const mark = mission.done ? '✓' : '○';
      text(mark, SIDEBAR_X + 18, y, 17, mission.done ? PALETTE.green : PALETTE.muted, 'left');
      text(mission.label, SIDEBAR_X + 44, y, 15, mission.done ? PALETTE.green : PALETTE.text, 'left');
      y += 26;
    }
    y += 8;
    context.strokeStyle = PALETTE.panelEdge;
    context.beginPath();
    context.moveTo(SIDEBAR_X + 18, y);
    context.lineTo(FIELD.width - 18, y);
    context.stroke();
    y += 26;

    text('DISCOVERY LOG', SIDEBAR_X + 18, y, 15, PALETTE.accent, 'left');
    y += 22;
    const entries = state.log.length === 0
      ? [{ time: 0, text: 'No discoveries yet — fly out and explore.' }]
      : state.log.slice(-6);
    for (const entry of entries) {
      const lines = wrapLines(entry.text, FIELD.sidebarWidth - 52, 14);
      text(formatTime(entry.time), SIDEBAR_X + 18, y, 12, PALETTE.dim, 'left');
      y += 16;
      for (const line of lines) {
        text(line, SIDEBAR_X + 18, y, 14, PALETTE.logLine, 'left');
        y += 17;
      }
      y += 6;
    }

    const hintY = FIELD.height - 116;
    context.strokeStyle = PALETTE.panelEdge;
    context.beginPath();
    context.moveTo(SIDEBAR_X + 18, hintY);
    context.lineTo(FIELD.width - 18, hintY);
    context.stroke();
    const hints = [
      'WASD / ←↑→↓  thrust',
      'SPACE  mining laser',
      'E (hold)  scan / land',
      'Click  set waypoint',
      'P pause · M mute',
    ];
    let hy = hintY + 20;
    for (const hint of hints) {
      text(hint, SIDEBAR_X + 18, hy, 13, PALETTE.muted, 'left');
      hy += 17;
    }
  }

  function drawPanel(title, lines, prompt, promptColor) {
    const width = 640;
    const lineHeight = 26;
    const height = 150 + lines.length * lineHeight;
    const x = (SIDEBAR_X - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(5, 7, 15, 0.55)';
    context.fillRect(0, HUD_HEIGHT, SIDEBAR_X, FIELD.height - HUD_HEIGHT);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);
    context.textBaseline = 'alphabetic';
    text(title, SIDEBAR_X / 2, y + 62, 44, PALETTE.text, 'center');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], SIDEBAR_X / 2, y + 104 + i * lineHeight, 17, PALETTE.muted, 'center');
    }
    text(prompt, SIDEBAR_X / 2, y + height - 30, 20, promptColor || PALETTE.accent, 'center');
  }

  /** Paint one frame: the map, then the HUD and sidebar, then a panel for the screen. */
  function draw(state, screen, best, thrusting) {
    state.screen = screen;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(state);
    drawOrbits(state);
    drawSun();
    for (let i = 0; i < state.anomalies.length; i += 1) drawAnomaly(state, state.anomalies[i], i);
    drawStation(state);
    for (const item of state.asteroids) if (item.active) drawAsteroid(item);
    for (const crystal of state.crystals) if (crystal.active) drawCrystal(state, crystal);
    for (const cell of state.fuelCells) if (cell.active) drawFuelCell(state, cell);
    for (const meteor of state.meteors) if (meteor.active) drawMeteor(meteor);
    for (const planet of state.planets) drawPlanet(state, planet);
    drawShip(state, thrusting);
    drawHud(state, best);
    drawSidebar(state, screen, best);
    if (screen === SCREEN_TITLE) {
      drawPanel('★ STARFARER ★', [
        'Survey 3 planets · mine 10 crystals · land on Thalassa.',
        'Thrust with WASD or arrows. SPACE fires the mining laser.',
        'Hold E near a planet to scan it, near Thalassa to land.',
        'Dock at Haven Station to refuel and repair. Mind the meteors.',
      ], 'Press Space or click to launch');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The belt will wait for you.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      const reason = state.overReason === 'stranded'
        ? 'Out of fuel — adrift in the dark.'
        : 'Hull breached — the Starfarer is lost.';
      drawPanel('Mission failed', [
        reason,
        `Surveyed ${state.surveyedCount}/3 planets · ${state.crystalsCollected}/10 crystals`,
        `Credits earned: ${state.credits}  ·  Best score: ${best}`,
      ], 'Press Space or click to try again');
    } else if (screen === SCREEN_WIN) {
      const timeBonus = Math.max(0, Math.round(900 - state.elapsed));
      const total = state.credits + timeBonus;
      drawPanel('★ MISSION COMPLETE ★', [
        `All 3 planets surveyed · ${state.crystalsCollected} crystals · landed on Thalassa.`,
        `Signals decoded: ${state.anomaliesFound}/2`,
        `Credits ${state.credits}  +  time bonus ${timeBonus}  =  ${total}`,
        `Best score: ${Math.max(best, total)}`,
      ], 'Press Space or click to fly again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
