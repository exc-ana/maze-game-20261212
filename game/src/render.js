// Rendering for Prism Vault: the glass maze board, the filling map, the
// counted run (time, steps, score), and every screen the run passes through.
// Everything is drawn from game state; screenshots are real frames of this.

import { BOARD, CONTROLS, PALETTE, PANEL, RULES, VIEW } from "./config.js";
import { hash2 } from "./random.js";
import { shifterOpen } from "./world.js";
import { drawPanel } from "./render-panel.js";

const FONT = "'Segoe UI', system-ui, -apple-system, sans-serif";

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function text(ctx, value, x, y, size, color, align = "left", weight = 600) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(value, x, y);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackdrop(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, "#0a1130");
  grad.addColorStop(0.55, "#070b1d");
  grad.addColorStop(1, "#0d0a26");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  for (let i = 0; i < 90; i++) {
    const x = hash2(i, 3, 7) * VIEW.width;
    const y = hash2(i, 11, 7) * VIEW.height;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * 0.7 + i));
    ctx.fillStyle = `rgba(150,200,255,${0.10 * tw})`;
    ctx.fillRect(x, y, 2, 2);
  }
}

function drawTopBar(ctx, run) {
  text(ctx, "PRISM VAULT", 28, 34, 34, PALETTE.ink, "left", 800);
  text(ctx, "THE SHIFTING GLASS MAZE", 30, 64, 14, PALETTE.wallTop, "left", 700);
  const stats = [
    ["DEPTH", `${run.depthIndex + 1} / 5`],
    ["TIME", formatTime(run.time)],
    ["STEPS", String(run.steps)],
    ["SCORE", run.score.toLocaleString("en-US")],
  ];
  stats.forEach(([label, value], i) => {
    const x = 560 + i * 178;
    roundRect(ctx, x, 14, 164, 62, 10);
    ctx.fillStyle = PALETTE.panel;
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    text(ctx, label, x + 82, 32, 13, PALETTE.faint, "center", 700);
    text(ctx, value, x + 82, 57, 26, PALETTE.ink, "center", 800);
  });
}

function cellGeom(depth) {
  const cell = BOARD.size / depth.spec.cells;
  return { cell, px: (cx) => BOARD.x + cx * cell, py: (cy) => BOARD.y + cy * cell };
}

function drawFloor(ctx, run, time) {
  const { depth } = run;
  const { cell, px, py } = cellGeom(depth);
  roundRect(ctx, BOARD.x - 6, BOARD.y - 6, BOARD.size + 12, BOARD.size + 12, 14);
  ctx.fillStyle = "#05081a";
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  for (let y = 0; y < depth.spec.cells; y++) {
    for (let x = 0; x < depth.spec.cells; x++) {
      const seen = depth.revealed[y * depth.spec.cells + x];
      ctx.fillStyle = seen
        ? ((x + y) % 2 ? PALETTE.floorSeen : "#13224a")
        : ((x + y) % 2 ? PALETTE.floorA : PALETTE.floorB);
      ctx.fillRect(px(x), py(y), cell + 0.5, cell + 0.5);
      if (!seen) {
        ctx.fillStyle = "rgba(4,6,20,0.42)";
        ctx.fillRect(px(x), py(y), cell + 0.5, cell + 0.5);
      }
    }
  }
  // Breadcrumb trail: where this run has already walked.
  ctx.fillStyle = "rgba(255,209,102,0.5)";
  for (const crumb of depth.crumbs) {
    ctx.beginPath();
    ctx.arc(px(crumb.x), py(crumb.y), Math.max(2, cell * 0.07), 0, Math.PI * 2);
    ctx.fill();
  }
  // Chalk marks the player dropped at junctions.
  ctx.strokeStyle = PALETTE.chalk;
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  for (const mark of depth.chalk) {
    const cx = px(mark.x + 0.5), cy = py(mark.y + 0.5), r = cell * 0.22;
    ctx.beginPath();
    ctx.moveTo(cx - r, cy - r); ctx.lineTo(cx + r, cy + r);
    ctx.moveTo(cx + r, cy - r); ctx.lineTo(cx - r, cy + r);
    ctx.stroke();
  }
  void time;
}

function drawWalls(ctx, run) {
  const { depth } = run;
  const { cell, px, py } = cellGeom(depth);
  const n = depth.spec.cells;
  const segments = [];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const w = depth.maze.walls[y * n + x];
      if (w & 1) segments.push([px(x), py(y), px(x + 1), py(y)]);
      if (w & 8) segments.push([px(x), py(y), px(x), py(y + 1)]);
      if (y === n - 1 && (w & 4)) segments.push([px(x), py(y + 1), px(x + 1), py(y + 1)]);
      if (x === n - 1 && (w & 2)) segments.push([px(x + 1), py(y), px(x + 1), py(y + 1)]);
    }
  }
  const strokeAll = (style, width, dy = 0) => {
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (const [x1, y1, x2, y2] of segments) { ctx.moveTo(x1, y1 + dy); ctx.lineTo(x2, y2 + dy); }
    ctx.stroke();
  };
  strokeAll(PALETTE.wallDeep, Math.max(7, cell * 0.30), 3);
  strokeAll(PALETTE.wallFace, Math.max(6, cell * 0.26));
  strokeAll(PALETTE.wallTop, Math.max(2.4, cell * 0.10), -2);
}

function drawDoors(ctx, run) {
  const { depth } = run;
  const { cell, px, py } = cellGeom(depth);
  const door = (edge, color, open, label) => {
    const mx = px((edge.ax + edge.bx) / 2 + 0.5);
    const my = py((edge.ay + edge.by) / 2 + 0.5);
    const vertical = edge.ax === edge.bx;
    const len = cell * 0.92, thick = Math.max(7, cell * 0.24);
    ctx.save();
    ctx.translate(mx, my);
    if (!vertical) ctx.rotate(Math.PI / 2);
    ctx.globalAlpha = open ? 0.22 : 0.96;
    ctx.fillStyle = color;
    roundRect(ctx, -len / 2, -thick / 2, len, thick, thick / 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#0a0f24";
    for (let i = -1; i <= 1; i++) ctx.fillRect(i * len * 0.28 - 2, -thick / 2, 4, thick);
    ctx.restore();
    if (label) text(ctx, label, mx, my - cell * 0.42, 12, color, "center", 800);
  };
  for (const gate of depth.maze.gates.values()) {
    door(gate, gate.color.main, gate.open, "");
  }
  for (const shifter of depth.maze.shifters.values()) {
    const open = shifterOpen(shifter, run.time);
    door(shifter, open ? "#4dd8ff" : "#ff4dd2", open, "");
  }
}

function drawPickups(ctx, run, time) {
  const { depth } = run;
  const { cell, px, py } = cellGeom(depth);
  for (const shard of depth.shards) {
    if (shard.taken) continue;
    const cx = px(shard.x + 0.5), cy = py(shard.y + 0.5) + Math.sin(time * 3 + shard.x) * 2;
    const r = cell * 0.20;
    ctx.fillStyle = "#8be9ff";
    ctx.beginPath();
    ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.62, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.62, cy);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.beginPath();
    ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.62, cy); ctx.lineTo(cx, cy);
    ctx.closePath(); ctx.fill();
  }
  for (const key of depth.keys) {
    if (key.taken) continue;
    const cx = px(key.x + 0.5), cy = py(key.y + 0.5);
    const pulse = 1 + 0.12 * Math.sin(time * 4);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);
    ctx.shadowColor = key.color.main;
    ctx.shadowBlur = 16;
    ctx.strokeStyle = key.color.main;
    ctx.lineWidth = Math.max(3.5, cell * 0.11);
    ctx.beginPath();
    ctx.arc(-cell * 0.10, 0, cell * 0.17, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cell * 0.05, 0); ctx.lineTo(cell * 0.34, 0);
    ctx.moveTo(cell * 0.24, 0); ctx.lineTo(cell * 0.24, cell * 0.16);
    ctx.moveTo(cell * 0.34, 0); ctx.lineTo(cell * 0.34, cell * 0.20);
    ctx.stroke();
    ctx.restore();
    text(ctx, "KEY", cx, cy - cell * 0.44, 12, key.color.main, "center", 800);
  }
}

function drawExit(ctx, run, time) {
  const { depth } = run;
  const { cell, px, py } = cellGeom(depth);
  const cx = px(depth.exit.x + 0.5), cy = py(depth.exit.y + 0.5);
  const unlocked = depth.keys.every((k) => k.taken);
  const color = unlocked ? PALETTE.exit : PALETTE.gold;
  const beam = ctx.createLinearGradient(0, BOARD.y, 0, cy);
  beam.addColorStop(0, "rgba(125,255,178,0)");
  beam.addColorStop(1, unlocked ? "rgba(125,255,178,0.30)" : "rgba(255,209,102,0.22)");
  ctx.fillStyle = beam;
  ctx.fillRect(cx - cell * 0.30, BOARD.y, cell * 0.60, cy - BOARD.y);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.shadowColor = color;
  ctx.shadowBlur = 24;
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.95 - i * 0.28;
    ctx.lineWidth = Math.max(3, cell * 0.09);
    ctx.beginPath();
    ctx.ellipse(0, 0, cell * (0.20 + i * 0.11), cell * (0.30 + i * 0.13),
      Math.sin(time * 2 + i) * 0.25, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  const label = unlocked ? "EXIT · OPEN" : "EXIT · LOCKED";
  const ly = Math.max(BOARD.y + 14, cy - cell * 0.66);
  roundRect(ctx, cx - 58, ly - 12, 116, 24, 8);
  ctx.fillStyle = "rgba(5,8,26,0.88)";
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  text(ctx, label, cx, ly + 1, 14, color, "center", 800);
}

function drawSentinels(ctx, run, time) {
  const { cell, px, py } = cellGeom(run.depth);
  for (const s of run.depth.sentinels) {
    const cx = px(s.x), cy = py(s.y) + Math.sin(time * 5 + s.home.x) * 1.5;
    const r = cell * 0.30;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.shadowColor = PALETTE.danger;
    ctx.shadowBlur = s.mode === "chase" ? 20 : 8;
    ctx.fillStyle = "#2a0f22";
    ctx.strokeStyle = PALETTE.danger;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.9, r * 0.55);
    ctx.lineTo(r * 0.35, r);
    ctx.lineTo(-r * 0.35, r);
    ctx.lineTo(-r * 0.9, r * 0.55);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = s.mode === "chase" ? "#ffffff" : PALETTE.danger;
    ctx.beginPath();
    ctx.arc(s.facing * r * 0.22, -r * 0.08, r * 0.30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#16040d";
    ctx.beginPath();
    ctx.arc(s.facing * r * 0.34, -r * 0.08, r * 0.15, 0, Math.PI * 2);
    ctx.fill();
    if (s.mode === "chase") text(ctx, "!", 0, -r - 13, 22, PALETTE.danger, "center", 800);
    ctx.restore();
  }
}

function drawPlayer(ctx, run, time) {
  const { cell, px, py } = cellGeom(run.depth);
  const p = run.player;
  const cx = px(p.x), cy = py(p.y);
  const r = cell * 0.30;
  const flash = run.time < run.flashUntil && Math.floor(time * 14) % 2 === 0;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.shadowColor = PALETTE.gold;
  ctx.shadowBlur = 22;
  const body = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.15, 0, 0, r * 1.25);
  body.addColorStop(0, "#ffffff");
  body.addColorStop(0.45, flash ? PALETTE.danger : PALETTE.player);
  body.addColorStop(1, "#f59e4d");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  // Prism crest: three glass facets that catch the vault light.
  const facets = ["#ff5d8f", "#4dd8ff", "#b78bff"];
  facets.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    const a = -Math.PI / 2 + (i - 1) * 0.62;
    ctx.moveTo(Math.cos(a) * r * 0.35, Math.sin(a) * r * 0.35 - r * 0.35);
    ctx.lineTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 1.05 - r * 0.75);
    ctx.lineTo(Math.cos(a + 0.5) * r * 0.4, Math.sin(a + 0.5) * r * 0.4 - r * 0.3);
    ctx.closePath();
    ctx.fill();
  });
  ctx.fillStyle = "#17203f";
  ctx.beginPath();
  ctx.arc(p.facing * r * 0.34, -r * 0.05, r * 0.13, 0, Math.PI * 2);
  ctx.arc(p.facing * r * 0.05, -r * 0.05, r * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#17203f";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(p.facing * r * 0.2, r * 0.22, r * 0.26, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.restore();
  text(ctx, "YOU", cx, cy + r + 13, 12, PALETTE.gold, "center", 800);
}

function drawPaths(ctx, run, time) {
  const { cell, px, py } = cellGeom(run.depth);
  if (run.walkPath.length > 1) {
    ctx.fillStyle = "rgba(234,246,255,0.75)";
    for (const step of run.walkPath.slice(1)) {
      ctx.beginPath();
      ctx.arc(px(step.x + 0.5), py(step.y + 0.5), Math.max(2.4, cell * 0.08), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (run.hintPath.length > 1 && run.time < run.hintUntil) {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = Math.max(3, cell * 0.10);
    ctx.setLineDash([cell * 0.32, cell * 0.22]);
    ctx.lineDashOffset = -time * 60;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(px(run.player.x), py(run.player.y));
    for (const step of run.hintPath.slice(1)) ctx.lineTo(px(step.x + 0.5), py(step.y + 0.5));
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function overlay(ctx, title, lines, accent = PALETTE.gold) {
  ctx.fillStyle = "rgba(4,6,20,0.72)";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 760, h = 150 + lines.length * 38;
  const x = (VIEW.width - w) / 2, y = (VIEW.height - h) / 2;
  roundRect(ctx, x, y, w, h, 20);
  ctx.fillStyle = "#0d1530f2";
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, title, VIEW.width / 2, y + 58, 44, accent, "center", 800);
  lines.forEach((line, i) => {
    text(ctx, line, VIEW.width / 2, y + 118 + i * 38, 21, PALETTE.ink, "center", 600);
  });
}

function drawBanner(ctx, run) {
  if (!run.banner) return;
  const w = 900, x = (VIEW.width - w) / 2;
  roundRect(ctx, x, 8, w, 76, 16);
  ctx.fillStyle = "rgba(7,11,29,0.88)";
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  text(ctx, run.banner, VIEW.width / 2, 46, 31, PALETTE.ink, "center", 800);
}

export function drawGame(ctx, run, time) {
  drawBackdrop(ctx, time);
  drawTopBar(ctx, run);
  drawFloor(ctx, run, time);
  drawPaths(ctx, run, time);
  drawPickups(ctx, run, time);
  drawDoors(ctx, run);
  drawWalls(ctx, run);
  drawExit(ctx, run, time);
  drawSentinels(ctx, run, time);
  drawPlayer(ctx, run, time);
  drawPanel(ctx, run);
  if (run.message && run.time < run.messageUntil) {
    const w = Math.max(420, run.message.length * 13);
    roundRect(ctx, BOARD.x + (BOARD.size - w) / 2, BOARD.y + BOARD.size - 58, w, 44, 12);
    ctx.fillStyle = "rgba(7,11,29,0.92)";
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.stroke();
    text(ctx, run.message, BOARD.x + BOARD.size / 2, BOARD.y + BOARD.size - 36, 20, PALETTE.gold, "center", 700);
  }
  drawBanner(ctx, run);
  if (run.state === "title") {
    overlay(ctx, "PRISM VAULT", [
      "Five shifting glass mazes. Prism keys open prism gates.",
      "Shifter doors swap on a timer. Sentinels patrol the corridors —",
      "a wrong turn costs a heart and 8 seconds.",
      "Fill the map, grab the shards, beat par, reach the EXIT portal.",
      "",
      "Press ENTER or click to enter Depth I",
    ]);
  } else if (run.state === "paused") {
    overlay(ctx, "PAUSED", ["The vault holds its breath.", "Press P to keep running."]);
  } else if (run.state === "cleared") {
    overlay(ctx, `DEPTH ${run.depthIndex + 1} CLEARED!`, [
      `Depth time ${formatTime(run.depthTime)} · par ${run.depth.par}s`,
      `Score ${run.score.toLocaleString("en-US")} · steps ${run.steps} · hearts ${"♥".repeat(run.hearts)}`,
      run.depthIndex >= 4 ? "Press ENTER to claim the vault" : "Press ENTER to descend",
    ], PALETTE.exit);
  } else if (run.state === "won") {
    overlay(ctx, "🏆 VAULT CLAIMED!", [
      `All 5 depths cleared in ${formatTime(run.time)}`,
      `Final score ${run.score.toLocaleString("en-US")} · ${run.steps} steps · ◆ ${run.shardsTaken} shards`,
      `Hearts kept ${run.hearts} · sentinel hits ${run.hits}`,
      "",
      "Press ENTER to run the vault again",
    ], PALETTE.exit);
  } else if (run.state === "lost") {
    overlay(ctx, "THE VAULT SEALS SHUT", [
      `Caught on Depth ${run.depthIndex + 1} after ${formatTime(run.time)}`,
      `Score ${run.score.toLocaleString("en-US")} · ${run.steps} steps · ◆ ${run.shardsTaken} shards`,
      "",
      "Press ENTER to try a fresh run",
    ], PALETTE.danger);
  }
}
