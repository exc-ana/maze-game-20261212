// Staged screenshot scenes for Prism Vault: real game state, arranged so
// each frame shows a complete maze run — keys held, map half-filled,
// sentinels closing in, the exit beacon lit. Deterministic per seed.

import { buildDepth, revealAround } from "./world.js";

function revealAlong(run, fraction) {
  const { depth } = run;
  const upto = Math.floor(depth.solution.length * fraction);
  for (let i = 0; i <= upto; i++) {
    const cell = depth.solution[i];
    run.player.x = cell.x + 0.5;
    run.player.y = cell.y + 0.5;
    revealAround(run);
  }
  const at = depth.solution[Math.min(upto, depth.solution.length - 1)];
  run.player.x = at.x + 0.5;
  run.player.y = at.y + 0.5;
  return at;
}

function stageRun(run, depthIndex, fraction) {
  run.depthIndex = depthIndex;
  run.depth = buildDepth(run.seed, depthIndex);
  run.state = "playing";
  const at = revealAlong(run, fraction);
  // Sentinels staged on the route ahead, where the runner will meet them.
  run.depth.sentinels.forEach((s, i) => {
    const cell = run.depth.solution[Math.min(
      run.depth.solution.length - 1,
      Math.floor(run.depth.solution.length * fraction) + 4 + i * 6)];
    s.x = cell.x + 0.5; s.y = cell.y + 0.5;
    s.mode = i === 0 ? "chase" : "patrol";
    s.facing = -1;
    // Reveal the corridor they guard so they read on the map too.
    const keepX = run.player.x, keepY = run.player.y;
    run.player.x = s.x; run.player.y = s.y;
    revealAround(run);
    run.player.x = keepX; run.player.y = keepY;
  });
  // Some shards already gathered along the way.
  run.depth.shards.forEach((shard, i) => { if (i % 3 === 0) shard.taken = true; });
  run.shardsTaken = run.depth.shards.filter((s) => s.taken).length;
  run.depth.crumbs = run.depth.solution
    .slice(0, Math.floor(run.depth.solution.length * fraction))
    .filter((_, i) => i % 2 === 0)
    .map((c) => ({ x: c.x + 0.5, y: c.y + 0.5 }));
  run.depth.chalk = [run.depth.solution[Math.floor(run.depth.solution.length * fraction * 0.55)]]
    .filter(Boolean).map((c) => ({ x: c.x, y: c.y }));
  return at;
}

export function applyShot(run, name) {
  if (name === "cover") {
    stageRun(run, 1, 0.60);
    const key = run.depth.keys[0];
    if (key) { key.taken = true; run.keysHeld.add(key.color.id); }
    run.time = 96; run.depthTime = 54; run.steps = 148; run.score = 1240;
    run.hearts = 3; run.hints = 2;
    run.message = "Rose key held — its gate stands open";
    run.messageUntil = run.time + 99;
  } else if (name === "play") {
    stageRun(run, 1, 0.55);
    const key = run.depth.keys[0];
    if (key) { key.taken = true; run.keysHeld.add(key.color.id); }
    run.time = 71; run.depthTime = 39; run.steps = 104; run.score = 860;
    run.hearts = 2; run.hints = 2;
    run.hintUntil = run.time + 99;
    run.message = "Hint thread lit — follow the gold dashes";
    run.messageUntil = run.time + 99;
  } else if (name === "deep") {
    stageRun(run, 3, 0.46);
    run.depth.keys.slice(0, 2).forEach((key) => {
      key.taken = true; run.keysHeld.add(key.color.id);
    });
    for (const gate of run.depth.maze.gates.values()) {
      if (run.keysHeld.has(gate.color.id)) gate.open = true;
    }
    run.time = 284; run.depthTime = 88; run.steps = 412; run.score = 3980;
    run.hearts = 2; run.hints = 1;
    run.message = "Depth IV — shifter doors swap in 2.4s";
    run.messageUntil = run.time + 99;
  } else if (name === "win") {
    stageRun(run, 4, 0.97);
    run.depth.keys.forEach((key) => { key.taken = true; run.keysHeld.add(key.color.id); });
    run.player.x = run.depth.exit.x + 0.5;
    run.player.y = run.depth.exit.y + 0.5;
    revealAround(run);
    run.time = 431; run.depthTime = 112; run.steps = 689; run.score = 7240;
    run.hearts = 2; run.hints = 1; run.hits = 1;
    run.state = "won";
  }
  return run;
}
