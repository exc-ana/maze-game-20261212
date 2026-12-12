// Prism Vault — the shifting glass maze. Entry point: canvas setup, the
// run loop, movement and collision, sentinel patrols, pickups, and the
// state changes between title, depths, and the claimed vault.

import { BOARD, RULES, SCORE, VIEW } from "./config.js";
import { ensureAudio, sfx, toggleMute } from "./audio.js";
import { createInput } from "./input.js";
import { bfs, routeTo, tileSolid } from "./maze.js";
import { drawGame } from "./render.js";
import { seedFromQuery } from "./random.js";
import { applyShot } from "./shots.js";
import {
  buildDepth, depthScore, edgePassable, newRun, nextObjective,
  resetPlayerToStart, revealAround, routeFor,
} from "./world.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const status = document.getElementById("status");
const params = new URLSearchParams(location.search);
const seed = seedFromQuery(location.search);
let run = newRun(seed);
resetPlayerToStart(run);
const shot = params.get("shot");
if (shot) {
  applyShot(run, shot);
  if (shot === "play") {
    const objective = nextObjective(run);
    run.hintPath = routeFor(run, objective.x, objective.y);
  }
}

function say(message, seconds = 2.6) {
  run.message = message;
  run.messageUntil = run.time + seconds;
  status.textContent = message;
}

function startRun() {
  run = newRun(seed);
  resetPlayerToStart(run);
  run.state = "playing";
  say("Depth I — find the prism key, then the EXIT portal", 3.4);
}

function descend() {
  if (run.depthIndex >= 4) {
    run.score += run.hearts * SCORE.heartKept;
    run.state = "won";
    sfx.win();
    return;
  }
  run.depthIndex += 1;
  run.depth = buildDepth(seed, run.depthIndex);
  run.keysHeld = new Set();
  run.depthTime = 0;
  run.hints = Math.min(RULES.hintCharges, run.hints + 1);
  resetPlayerToStart(run);
  run.state = "playing";
  say(`${run.depth.spec.name} — ${run.depth.keys.length} keys, ${run.depth.sentinels.length} sentinels`, 3.4);
}

const input = createInput(canvas, {
  onGesture: ensureAudio,
  onConfirm() {
    if (run.state === "title" || run.state === "won" || run.state === "lost") startRun();
    else if (run.state === "cleared") descend();
  },
  onPause() {
    if (run.state === "playing") run.state = "paused";
    else if (run.state === "paused") run.state = "playing";
  },
  onRestart() { if (!shot) startRun(); },
  onMute() { say(toggleMute() ? "Sound off" : "Sound on", 1.4); },
  onHint() {
    if (run.state !== "playing") return;
    if (run.hints <= 0) { say("No hint threads left — chalk and memory now"); sfx.locked(); return; }
    const objective = nextObjective(run);
    run.hintPath = routeFor(run, objective.x, objective.y);
    run.hints -= 1;
    run.hintUntil = run.time + RULES.hintSeconds;
    say(`Hint thread: the way to the ${objective.label.toLowerCase()}`);
    sfx.hint();
  },
  onChalk() { chalkAt(Math.floor(run.player.x), Math.floor(run.player.y)); },
  onChalkAt(point) {
    const cell = pointToCell(point);
    if (cell) chalkAt(cell.x, cell.y);
  },
  onWalkTo(point) {
    if (run.state !== "playing") return;
    const cell = pointToCell(point);
    if (!cell) return;
    run.walkPath = routeFor(run, cell.x, cell.y).slice(1);
    if (run.walkPath.length) say("Walking there — any key takes back control", 1.6);
  },
});

function pointToCell(point) {
  const n = run.depth.spec.cells;
  const x = Math.floor((point.x - BOARD.x) / BOARD.size * n);
  const y = Math.floor((point.y - BOARD.y) / BOARD.size * n);
  return x >= 0 && y >= 0 && x < n && y < n ? { x, y } : null;
}

function chalkAt(x, y) {
  if (run.state !== "playing") return;
  const i = run.depth.chalk.findIndex((m) => m.x === x && m.y === y);
  if (i >= 0) run.depth.chalk.splice(i, 1);
  else run.depth.chalk.push({ x, y });
  sfx.chalk();
}

function collides(x, y) {
  const r = 0.30;
  const doors = {
    gate: (gate) => run.keysHeld.has(gate.color.id),
    shifter: (shifter) => Math.floor(run.time / RULES.shifterPeriod) % 2 === shifter.phase,
  };
  for (let ty = Math.floor((y - r) * 2); ty <= Math.floor((y + r) * 2); ty++) {
    for (let tx = Math.floor((x - r) * 2); tx <= Math.floor((x + r) * 2); tx++) {
      if (!tileSolid(run.depth.maze, tx, ty, doors)) continue;
      const nearX = Math.max(tx / 2, Math.min(x, (tx + 1) / 2));
      const nearY = Math.max(ty / 2, Math.min(y, (ty + 1) / 2));
      if (Math.hypot(x - nearX, y - nearY) < r) return true;
    }
  }
  return false;
}

function movePlayer(dt) {
  const axis = input.axis();
  let vx = 0, vy = 0;
  if (axis.active) {
    run.walkPath = [];
    const speed = input.dashing() ? RULES.dashSpeed : RULES.playerSpeed;
    vx = axis.x * speed;
    vy = axis.y * speed;
    run.player.dashing = input.dashing();
  } else if (run.walkPath.length) {
    const target = run.walkPath[0];
    const dx = target.x + 0.5 - run.player.x;
    const dy = target.y + 0.5 - run.player.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.08) run.walkPath.shift();
    else { vx = dx / dist * RULES.playerSpeed; vy = dy / dist * RULES.playerSpeed; }
    run.player.dashing = false;
  }
  run.player.moving = vx !== 0 || vy !== 0;
  if (vx) run.player.facing = Math.sign(vx);
  const nx = run.player.x + vx * dt;
  if (!collides(nx, run.player.y)) run.player.x = nx;
  const ny = run.player.y + vy * dt;
  if (!collides(run.player.x, ny)) run.player.y = ny;
  const cellKey = `${Math.floor(run.player.x)},${Math.floor(run.player.y)}`;
  if (cellKey !== run.lastCell) {
    if (run.lastCell) {
      run.steps += 1;
      run.depth.crumbs.push({ x: run.player.x, y: run.player.y });
      if (run.depth.crumbs.length > 260) run.depth.crumbs.shift();
      if (run.steps % 2 === 0) sfx.step();
    }
    run.lastCell = cellKey;
    revealAround(run);
  }
}

function openGatesNearPlayer() {
  for (const gate of run.depth.maze.gates.values()) {
    if (gate.open || !run.keysHeld.has(gate.color.id)) continue;
    const mx = (gate.ax + gate.bx) / 2 + 0.5;
    const my = (gate.ay + gate.by) / 2 + 0.5;
    if (Math.hypot(run.player.x - mx, run.player.y - my) < 0.62) {
      gate.open = true;
      say(`${gate.color.label} turns — the prism gate grinds open`);
      sfx.gate();
    }
  }
}

function collectPickups() {
  const px = Math.floor(run.player.x), py = Math.floor(run.player.y);
  for (const shard of run.depth.shards) {
    if (!shard.taken && shard.x === px && shard.y === py) {
      shard.taken = true;
      run.shardsTaken += 1;
      run.score += SCORE.shard;
      sfx.shard();
    }
  }
  for (const key of run.depth.keys) {
    if (!key.taken && key.x === px && key.y === py) {
      key.taken = true;
      run.keysHeld.add(key.color.id);
      run.score += SCORE.key;
      const left = run.depth.keys.filter((k) => !k.taken).length;
      say(left ? `${key.color.label} held! ${left} more, then the EXIT` : "All keys held — the EXIT portal is open!");
      sfx.key();
    }
  }
  const { exit } = run.depth;
  if (px === exit.x && py === exit.y) {
    if (run.depth.keys.every((k) => k.taken)) {
      run.score += depthScore(run);
      run.state = "cleared";
      sfx.clear();
    } else if (run.time > (run.lockedUntil ?? 0)) {
      run.lockedUntil = run.time + 2.4;
      say("The portal is sealed — it wants every prism key first");
      sfx.locked();
    }
  }
}

function updateSentinels(dt) {
  const px = Math.floor(run.player.x), py = Math.floor(run.player.y);
  for (const s of run.depth.sentinels) {
    const sx = Math.floor(s.x), sy = Math.floor(s.y);
    const seen = bfs(run.depth.maze, sx, sy, edgePassable(run, run.time));
    const distToPlayer = seen.dist[py * run.depth.spec.cells + px];
    s.mode = distToPlayer >= 0 && distToPlayer <= RULES.sentinelSight ? "chase" : "patrol";
    s.repath = (s.repath ?? 0) - dt;
    if (!s.path.length || s.repath <= 0) {
      s.repath = 0.6;
      if (s.mode === "chase") {
        s.path = routeTo(run.depth.maze, seen, px, py).slice(1);
      } else if (!s.path.length) {
        const options = run.depth.solution.filter((c) =>
          Math.abs(c.x - sx) + Math.abs(c.y - sy) > 3);
        const target = options[Math.floor(Math.random() * options.length)] ?? s.home;
        s.path = routeTo(run.depth.maze, seen, target.x, target.y).slice(1);
      }
    }
    const target = s.path[0];
    if (target) {
      const dx = target.x + 0.5 - s.x;
      const dy = target.y + 0.5 - s.y;
      const dist = Math.hypot(dx, dy);
      const speed = s.mode === "chase" ? RULES.sentinelChaseSpeed : RULES.sentinelSpeed;
      if (dist < 0.06) s.path.shift();
      else {
        s.x += dx / dist * speed * dt;
        s.y += dy / dist * speed * dt;
        if (dx) s.facing = Math.sign(dx);
      }
    }
    if (Math.hypot(s.x - run.player.x, s.y - run.player.y) < 0.55 &&
        run.time >= run.flashUntil && run.state === "playing") {
      run.hearts -= 1;
      run.hits += 1;
      run.time += RULES.hitTimePenalty;
      run.depthTime += RULES.hitTimePenalty;
      run.flashUntil = run.time + 2;
      sfx.hit();
      if (run.hearts <= 0) {
        run.state = "lost";
      } else {
        say(`Caught! A heart cracks, +${RULES.hitTimePenalty}s — back to the entrance`);
        resetPlayerToStart(run);
      }
    }
  }
}

let lastPhase = 0;
function update(dt) {
  if (run.state !== "playing") return;
  run.time += dt;
  run.depthTime += dt;
  const phase = Math.floor(run.time / RULES.shifterPeriod) % 2;
  if (phase !== lastPhase) { lastPhase = phase; sfx.shifter(); }
  movePlayer(dt);
  openGatesNearPlayer();
  collectPickups();
  if (run.state === "playing") updateSentinels(dt);
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(innerWidth * dpr);
  canvas.height = Math.floor(innerHeight * dpr);
}
window.addEventListener("resize", resize);
resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) update(dt);
  const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
  ctx.setTransform(scale, 0, 0, scale,
    (canvas.width - VIEW.width * scale) / 2, (canvas.height - VIEW.height * scale) / 2);
  drawGame(ctx, run, shot ? run.time : now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
