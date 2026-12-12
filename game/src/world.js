// World state for one depth of Prism Vault: where the keys, shards, doors,
// sentinels and the exit sit, what the player has revealed, and how a run
// is counted (time, steps, score) from the first step to the portal.

import { DEPTHS, KEY_COLORS, RULES, SCORE } from "./config.js";
import { bfs, deadEnds, edgeKey, generateMaze, neighbours, routeTo } from "./maze.js";
import { makeRng } from "./random.js";

export function buildDepth(seed, depthIndex) {
  const spec = DEPTHS[depthIndex];
  const rng = makeRng(seed + depthIndex * 7919);
  const maze = generateMaze(rng, spec.cells, spec.braid);
  const start = { x: 0, y: spec.cells - 1 };
  const fromStart = bfs(maze, start.x, start.y);
  // The exit is the farthest cell from the start: the way out is worth finding.
  let exit = start, best = -1;
  for (let y = 0; y < spec.cells; y++) {
    for (let x = 0; x < spec.cells; x++) {
      const d = fromStart.dist[y * spec.cells + x];
      if (d > best) { best = d; exit = { x, y }; }
    }
  }
  const solution = routeTo(maze, fromStart, exit.x, exit.y);
  const onSolution = new Set(solution.map((c) => `${c.x},${c.y}`));
  // Keys hide in far dead ends, spread apart, never on the solution route.
  const ends = rng.shuffle(deadEnds(maze).filter((c) =>
    !(c.x === start.x && c.y === start.y) && !(c.x === exit.x && c.y === exit.y)));
  ends.sort((a, b) => fromStart.dist[b.y * spec.cells + b.x] - fromStart.dist[a.y * spec.cells + a.x]);
  const keys = [];
  for (const end of ends) {
    if (keys.length >= spec.keys) break;
    if (keys.some((k) => Math.abs(k.x - end.x) + Math.abs(k.y - end.y) < spec.cells / 2)) continue;
    keys.push({ x: end.x, y: end.y, color: KEY_COLORS[keys.length], taken: false });
  }
  while (keys.length < spec.keys) {
    const c = ends[keys.length % Math.max(1, ends.length)] ?? { x: spec.cells - 1, y: 0 };
    keys.push({ x: c.x, y: c.y, color: KEY_COLORS[keys.length], taken: false });
  }
  // Prism gates and shifter doors sit on loop edges: shortcuts with a price.
  const loops = rng.shuffle(maze.loopEdges);
  let cursor = 0;
  for (const key of keys) {
    const edge = loops[cursor++];
    if (edge) maze.gates.set(edgeKey(edge.ax, edge.ay, edge.bx, edge.by),
      { ...edge, color: key.color, open: false });
  }
  for (let i = 0; i < spec.shifters; i++) {
    const edge = loops[cursor++];
    if (edge) maze.shifters.set(edgeKey(edge.ax, edge.ay, edge.bx, edge.by),
      { ...edge, phase: i % 2 });
  }
  // Shards reward detours: off the solution route, in the quiet corners.
  const shardCells = rng.shuffle(
    [...Array(spec.cells * spec.cells).keys()]
      .map((i) => ({ x: i % spec.cells, y: Math.floor(i / spec.cells) }))
      .filter((c) => !onSolution.has(`${c.x},${c.y}`) &&
        fromStart.dist[c.y * spec.cells + c.x] > 4 &&
        !keys.some((k) => k.x === c.x && k.y === c.y)));
  const shards = shardCells.slice(0, spec.shards).map((c) => ({ ...c, taken: false }));
  // Sentinels patrol far from the start, along the corridors a runner uses.
  const patrolCells = rng.shuffle(solution.slice(Math.floor(solution.length / 3)));
  const sentinels = [];
  for (let i = 0; i < spec.sentinels; i++) {
    const home = patrolCells[(i * 7) % Math.max(1, patrolCells.length)] ?? exit;
    sentinels.push({
      x: home.x + 0.5, y: home.y + 0.5, home, path: [], step: 0,
      mode: "patrol", wait: rng.range(0, 1.5), facing: 1,
    });
  }
  return {
    spec, maze, start, exit, solution, keys, shards, sentinels,
    revealed: new Uint8Array(spec.cells * spec.cells),
    chalk: [], crumbs: [],
    par: Math.round(spec.cells * SCORE.parPerCell + best * 0.55),
    solutionLength: best,
  };
}

export function newRun(seed) {
  return {
    seed, depthIndex: 0, depth: buildDepth(seed, 0),
    player: { x: 0.5, y: 0, vx: 0, vy: 0, facing: 1, moving: false, dashing: false },
    hearts: RULES.hearts, hints: RULES.hintCharges,
    keysHeld: new Set(), score: 0, shardsTaken: 0, hits: 0,
    time: 0, depthTime: 0, steps: 0, lastCell: "",
    state: "title", message: "", messageUntil: 0,
    hintPath: [], hintUntil: 0, walkPath: [], flashUntil: 0,
  };
}

export function resetPlayerToStart(run) {
  run.player.x = run.depth.start.x + 0.5;
  run.player.y = run.depth.start.y + 0.5;
  run.player.vx = 0; run.player.vy = 0;
  run.walkPath = [];
  revealAround(run);
}

export function revealAround(run) {
  const { depth } = run;
  const px = Math.floor(run.player.x), py = Math.floor(run.player.y);
  const r = RULES.revealRadius;
  for (let y = py - r; y <= py + r; y++) {
    for (let x = px - r; x <= px + r; x++) {
      if (x < 0 || y < 0 || x >= depth.spec.cells || y >= depth.spec.cells) continue;
      if (Math.abs(x - px) + Math.abs(y - py) <= r + 1) {
        depth.revealed[y * depth.spec.cells + x] = 1;
      }
    }
  }
}

export function revealedShare(depth) {
  let seen = 0;
  for (const v of depth.revealed) seen += v;
  return seen / depth.revealed.length;
}

// Edge passability for routing: walls always block; a closed prism gate
// blocks until its key is held; a shifter blocks in its closed phase.
export function edgePassable(run, time) {
  const { maze } = run.depth;
  return (ax, ay, bx, by) => {
    const key = edgeKey(ax, ay, bx, by);
    const gate = maze.gates.get(key);
    if (gate && !gate.open && !run.keysHeld.has(gate.color.id)) return false;
    const shifter = maze.shifters.get(key);
    if (shifter && !shifterOpen(shifter, time)) return false;
    return true;
  };
}

export function shifterOpen(shifter, time) {
  const phase = Math.floor(time / RULES.shifterPeriod) % 2;
  return phase === shifter.phase;
}

export function shifterPhaseLeft(time) {
  return RULES.shifterPeriod - (time % RULES.shifterPeriod);
}

export function routeFor(run, tx, ty) {
  const px = Math.floor(run.player.x), py = Math.floor(run.player.y);
  const result = bfs(run.depth.maze, px, py, edgePassable(run, run.time));
  return routeTo(run.depth.maze, result, tx, ty);
}

export function nextObjective(run) {
  const key = run.depth.keys.find((k) => !k.taken);
  return key ? { x: key.x, y: key.y, label: key.color.label } : { ...run.depth.exit, label: "Exit portal" };
}

export function depthScore(run) {
  const underPar = Math.max(0, run.depth.par - Math.floor(run.depthTime));
  return SCORE.depthClear + underPar * SCORE.parSecond;
}

export function neighboursOf(run, x, y) {
  return neighbours(run.depth.maze, x, y, edgePassable(run, run.time));
}
