// Maze generation and route-finding for Prism Vault.
// A recursive-backtracker maze, braided with loops so a wrong turn is a
// detour rather than a dead stop. Loop edges become the interesting doors:
// prism gates (opened by a matching key) and shifter doors (open and close
// on a timer). Because doors only ever sit on loop edges, the spanning-tree
// route to the exit always exists: the vault is solvable in every phase.

export const DIRS = [
  { dx: 0, dy: -1, bit: 1, opposite: 4, name: "north" },
  { dx: 1, dy: 0, bit: 2, opposite: 8, name: "east" },
  { dx: 0, dy: 1, bit: 4, opposite: 1, name: "south" },
  { dx: -1, dy: 0, bit: 8, opposite: 2, name: "west" },
];

export const cellIndex = (maze, x, y) => y * maze.cells + x;
export const inBounds = (maze, x, y) => x >= 0 && y >= 0 && x < maze.cells && y < maze.cells;
export const edgeKey = (ax, ay, bx, by) =>
  ax < bx || (ax === bx && ay < by) ? `${ax},${ay}|${bx},${by}` : `${bx},${by}|${ax},${ay}`;

export function generateMaze(rng, cells, braid) {
  const walls = new Uint8Array(cells * cells).fill(15);
  const visited = new Uint8Array(cells * cells);
  const stack = [[0, cells - 1]];
  visited[cellIndex({ cells }, 0, cells - 1)] = 1;
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = x + d.dx, ny = y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cells && ny < cells && !visited[ny * cells + nx];
    });
    if (!options.length) { stack.pop(); continue; }
    const dir = rng.pick(options);
    const nx = x + dir.dx, ny = y + dir.dy;
    walls[y * cells + x] &= ~dir.bit;
    walls[ny * cells + nx] &= ~dir.opposite;
    visited[ny * cells + nx] = 1;
    stack.push([nx, ny]);
  }
  // Braid: knock through extra walls to create loops; remember those edges.
  const loopEdges = [];
  const attempts = Math.floor(cells * cells * braid);
  for (let i = 0; i < attempts; i++) {
    const x = rng.int(0, cells - 1), y = rng.int(0, cells - 1);
    const dir = rng.pick(DIRS);
    const nx = x + dir.dx, ny = y + dir.dy;
    if (nx < 0 || ny < 0 || nx >= cells || ny >= cells) continue;
    if (!(walls[y * cells + x] & dir.bit)) continue;
    walls[y * cells + x] &= ~dir.bit;
    walls[ny * cells + nx] &= ~dir.opposite;
    loopEdges.push({ ax: x, ay: y, bx: nx, by: ny });
  }
  return { cells, walls, loopEdges, gates: new Map(), shifters: new Map() };
}

export function neighbours(maze, x, y, passable) {
  const out = [];
  for (const dir of DIRS) {
    if (maze.walls[y * maze.cells + x] & dir.bit) continue;
    const nx = x + dir.dx, ny = y + dir.dy;
    if (!inBounds(maze, nx, ny)) continue;
    if (passable && !passable(x, y, nx, ny)) continue;
    out.push({ x: nx, y: ny, dir });
  }
  return out;
}

// Breadth-first distances (and optionally the route) from one cell.
export function bfs(maze, sx, sy, passable) {
  const dist = new Int32Array(maze.cells * maze.cells).fill(-1);
  const prev = new Int32Array(maze.cells * maze.cells).fill(-1);
  const queue = [[sx, sy]];
  dist[sy * maze.cells + sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    for (const n of neighbours(maze, x, y, passable)) {
      const i = n.y * maze.cells + n.x;
      if (dist[i] !== -1) continue;
      dist[i] = dist[y * maze.cells + x] + 1;
      prev[i] = y * maze.cells + x;
      queue.push([n.x, n.y]);
    }
  }
  return { dist, prev };
}

export function routeTo(maze, bfsResult, tx, ty) {
  const path = [];
  let i = ty * maze.cells + tx;
  if (bfsResult.dist[i] < 0) return path;
  while (i !== -1) {
    path.push({ x: i % maze.cells, y: Math.floor(i / maze.cells) });
    i = bfsResult.prev[i];
  }
  return path.reverse();
}

export function deadEnds(maze) {
  const ends = [];
  for (let y = 0; y < maze.cells; y++) {
    for (let x = 0; x < maze.cells; x++) {
      const open = DIRS.filter((d) => !(maze.walls[y * maze.cells + x] & d.bit)).length;
      if (open === 1) ends.push({ x, y });
    }
  }
  return ends;
}

// The tile grid the player physically moves on: cell centres at odd tiles,
// wall segments and door tiles between them, pillars at even-even tiles.
export function tileSolid(maze, tx, ty, doorsOpen) {
  const size = maze.cells * 2 + 1;
  if (tx < 0 || ty < 0 || tx >= size || ty >= size) return true;
  const xOdd = tx % 2 === 1, yOdd = ty % 2 === 1;
  if (xOdd && yOdd) return false;                    // a cell centre
  if (!xOdd && !yOdd) return true;                   // a pillar
  // An edge tile between two cells (or a cell and the outside).
  const ax = Math.floor((tx - 1) / 2), ay = Math.floor((ty - 1) / 2);
  const bx = xOdd ? ax : ax + 1, by = yOdd ? ay : ay + 1;
  const cx = xOdd ? ax : ax, cy = yOdd ? ay + 1 : ay;
  const [p, q] = xOdd ? [{ x: cx, y: cy - 1 }, { x: cx, y: cy }] : [{ x: ax, y: ay }, { x: bx, y: by }];
  if (!inBounds(maze, p.x, p.y) || !inBounds(maze, q.x, q.y)) return true;
  const dir = DIRS.find((d) => p.x + d.dx === q.x && p.y + d.dy === q.y);
  if (maze.walls[p.y * maze.cells + p.x] & dir.bit) return true;
  const key = edgeKey(p.x, p.y, q.x, q.y);
  const gate = maze.gates.get(key);
  if (gate && !gate.open) return !(doorsOpen && doorsOpen.gate(gate));
  const shifter = maze.shifters.get(key);
  if (shifter) return !(doorsOpen && doorsOpen.shifter(shifter));
  return false;
}
