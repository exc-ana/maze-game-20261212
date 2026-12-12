// The side panel of Prism Vault: the map that fills as you explore, the
// objective, keys and hearts, the shifter-door clock, and the legend that
// teaches the maze at a glance.

import { CONTROLS, PALETTE, PANEL, RULES } from "./config.js";
import { nextObjective, revealedShare, shifterPhaseLeft } from "./world.js";

const FONT = "'Segoe UI', system-ui, -apple-system, sans-serif";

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

export function drawMinimap(ctx, run, x, y, size) {
  const { depth } = run;
  const n = depth.spec.cells;
  const cell = size / n;
  roundRect(ctx, x - 6, y - 6, size + 12, size + 12, 12);
  ctx.fillStyle = "#05081a";
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  for (let cy = 0; cy < n; cy++) {
    for (let cx = 0; cx < n; cx++) {
      const seen = depth.revealed[cy * n + cx];
      ctx.fillStyle = seen ? "#1d3468" : "#0a1128";
      ctx.fillRect(x + cx * cell, y + cy * cell, cell + 0.5, cell + 0.5);
      if (!seen) continue;
      const w = depth.maze.walls[cy * n + cx];
      ctx.strokeStyle = PALETTE.wallTop;
      ctx.lineWidth = Math.max(1.4, cell * 0.16);
      ctx.beginPath();
      if (w & 1) { ctx.moveTo(x + cx * cell, y + cy * cell); ctx.lineTo(x + (cx + 1) * cell, y + cy * cell); }
      if (w & 8) { ctx.moveTo(x + cx * cell, y + cy * cell); ctx.lineTo(x + cx * cell, y + (cy + 1) * cell); }
      if (cy === n - 1 && (w & 4)) { ctx.moveTo(x + cx * cell, y + (cy + 1) * cell); ctx.lineTo(x + (cx + 1) * cell, y + (cy + 1) * cell); }
      if (cx === n - 1 && (w & 2)) { ctx.moveTo(x + (cx + 1) * cell, y + cy * cell); ctx.lineTo(x + (cx + 1) * cell, y + (cy + 1) * cell); }
      ctx.stroke();
    }
  }
  const dot = (cx, cy, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + cx * cell, y + cy * cell, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const key of depth.keys) {
    if (!key.taken && depth.revealed[key.y * n + key.x]) dot(key.x + 0.5, key.y + 0.5, key.color.main, cell * 0.34);
  }
  const exitSeen = depth.revealed[depth.exit.y * n + depth.exit.x];
  dot(depth.exit.x + 0.5, depth.exit.y + 0.5, exitSeen ? PALETTE.exit : "rgba(125,255,178,0.45)", cell * 0.40);
  text(ctx, "EXIT", x + (depth.exit.x + 0.5) * cell,
    Math.max(y + 9, y + depth.exit.y * cell - 8), 11, PALETTE.exit, "center", 800);
  for (const s of depth.sentinels) {
    if (depth.revealed[Math.floor(s.y) * n + Math.floor(s.x)]) dot(s.x, s.y, PALETTE.danger, cell * 0.30);
  }
  dot(run.player.x, run.player.y, "#ffffff", cell * 0.42);
  dot(run.player.x, run.player.y, PALETTE.gold, cell * 0.28);
}

export function drawPanel(ctx, run) {
  const { depth } = run;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 14);
  ctx.fillStyle = PALETTE.panel;
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  const x = PANEL.x + 24;
  text(ctx, depth.spec.name.toUpperCase(), x, PANEL.y + 30, 21, PALETTE.ink, "left", 800);
  const objective = nextObjective(run);
  const keysLeft = depth.keys.filter((k) => !k.taken).length;
  text(ctx, keysLeft
    ? `Objective: find ${keysLeft} prism key${keysLeft > 1 ? "s" : ""}, then reach the EXIT portal`
    : "Objective: the portal is open — run for the EXIT!",
    x, PANEL.y + 58, 16.5, PALETTE.gold, "left", 700);
  void objective;
  drawMinimap(ctx, run, x, PANEL.y + 84, 300);
  const share = Math.round(revealedShare(depth) * 100);
  text(ctx, `MAP REVEALED ${share}%`, x + 150, PANEL.y + 408, 15, PALETTE.wallTop, "center", 800);
  // Map progress bar: the map visibly fills as the run explores.
  roundRect(ctx, x, PANEL.y + 424, 300, 12, 6);
  ctx.fillStyle = "#0a1128";
  ctx.fill();
  roundRect(ctx, x, PANEL.y + 424, Math.max(12, 300 * share / 100), 12, 6);
  ctx.fillStyle = PALETTE.wallTop;
  ctx.fill();

  const rx = PANEL.x + 352;
  text(ctx, "KEYS", rx, PANEL.y + 96, 14, PALETTE.faint, "left", 800);
  depth.keys.forEach((key, i) => {
    const kx = rx + i * 64, ky = PANEL.y + 128;
    ctx.globalAlpha = key.taken ? 1 : 0.28;
    ctx.strokeStyle = key.color.main;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(kx + 14, ky, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(kx + 24, ky); ctx.lineTo(kx + 46, ky);
    ctx.moveTo(kx + 38, ky); ctx.lineTo(kx + 38, ky + 10);
    ctx.stroke();
    ctx.globalAlpha = 1;
    text(ctx, key.taken ? "HELD" : "LOST", kx + 24, ky + 30, 11, key.color.main, "center", 800);
  });
  text(ctx, "HEARTS", rx, PANEL.y + 196, 14, PALETTE.faint, "left", 800);
  for (let i = 0; i < RULES.hearts; i++) {
    text(ctx, i < run.hearts ? "♥" : "♡", rx + 18 + i * 40, PANEL.y + 228, 34,
      i < run.hearts ? PALETTE.danger : PALETTE.faint, "center", 800);
  }
  text(ctx, `HINT THREADS  ${"✦".repeat(run.hints)}${"·".repeat(RULES.hintCharges - run.hints)}`,
    rx, PANEL.y + 272, 16, PALETTE.gold, "left", 800);
  text(ctx, `SHARDS  ◆ ${run.shardsTaken}`, rx, PANEL.y + 302, 16, "#8be9ff", "left", 800);
  text(ctx, `PAR ${depth.par}s · DEPTH TIME ${Math.floor(run.depthTime)}s`,
    rx, PANEL.y + 332, 15, PALETTE.dim, "left", 700);
  // Shifter clock: doors swap phase when the bar empties.
  text(ctx, "SHIFTER DOORS SWAP IN", rx, PANEL.y + 366, 13, PALETTE.faint, "left", 800);
  const left = shifterPhaseLeft(run.time) / RULES.shifterPeriod;
  roundRect(ctx, rx, PANEL.y + 380, 200, 12, 6);
  ctx.fillStyle = "#0a1128";
  ctx.fill();
  roundRect(ctx, rx, PANEL.y + 380, Math.max(10, 200 * left), 12, 6);
  ctx.fillStyle = "#ff4dd2";
  ctx.fill();
  text(ctx, `${shifterPhaseLeft(run.time).toFixed(1)}s`, rx + 212, PANEL.y + 387, 15, "#ff4dd2", "left", 800);

  const ly = PANEL.y + 450;
  text(ctx, "LEGEND", x, ly, 14, PALETTE.faint, "left", 800);
  const legend = [
    ["#ff5d8f", "prism key + gate"],
    ["#4dd8ff", "shifter door (timed)"],
    [PALETTE.danger, "sentinel — wrong turn costs a heart"],
    ["#8be9ff", "shard +40"],
    [PALETTE.exit, "exit portal"],
  ];
  legend.forEach(([color, label], i) => {
    const lx = x + (i % 2) * 300, lyy = ly + 24 + Math.floor(i / 2) * 24;
    ctx.fillStyle = color;
    roundRect(ctx, lx, lyy - 7, 22, 14, 4);
    ctx.fill();
    text(ctx, label, lx + 32, lyy, 14.5, PALETTE.dim, "left", 600);
  });
  void CONTROLS;
  text(ctx, "WASD / Arrows move · Shift dash · Click walk there",
    PANEL.x + PANEL.width / 2, PANEL.y + 552, 15, PALETTE.dim, "center", 600);
  text(ctx, "Right-click / C chalk · H hint · P pause · R restart · M mute",
    PANEL.x + PANEL.width / 2, PANEL.y + 578, 15, PALETTE.dim, "center", 600);
}
