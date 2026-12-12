// Prism Vault tuning: canvas geometry, the five depths, palette, and scoring.
// One place to read what the game is: a timed, counted run through five
// shifting glass mazes, each deeper, wider, and better guarded than the last.

export const VIEW = { width: 1280, height: 720 };
export const BOARD = { x: 28, y: 92, size: 600 };
export const PANEL = { x: 656, y: 92, width: 596, height: 600 };

export const DEPTHS = [
  { name: "Depth I — The Antechamber", cells: 13, keys: 1, sentinels: 1, shards: 8, shifters: 2, braid: 0.10 },
  { name: "Depth II — The Refraction Hall", cells: 15, keys: 2, sentinels: 2, shards: 10, shifters: 3, braid: 0.12 },
  { name: "Depth III — The Sunken Gallery", cells: 17, keys: 2, sentinels: 3, shards: 12, shifters: 4, braid: 0.14 },
  { name: "Depth IV — The Warden's Lattice", cells: 19, keys: 3, sentinels: 4, shards: 14, shifters: 5, braid: 0.15 },
  { name: "Depth V — The Heart of the Vault", cells: 21, keys: 3, sentinels: 5, shards: 16, shifters: 6, braid: 0.16 },
];

export const KEY_COLORS = [
  { id: "rose", main: "#ff5d8f", dark: "#8f2447", label: "Rose key" },
  { id: "amber", main: "#ffb84d", dark: "#8f5a14", label: "Amber key" },
  { id: "violet", main: "#b78bff", dark: "#573a8f", label: "Violet key" },
];

export const PALETTE = {
  ink: "#eaf6ff",
  dim: "#93a7c9",
  faint: "#5d7196",
  panel: "#0d1530",
  panelEdge: "#2b3d6e",
  floorA: "#101b3d",
  floorB: "#0c1531",
  floorSeen: "#16264f",
  wallTop: "#3fd2c7",
  wallFace: "#175d6b",
  wallDeep: "#0d3542",
  gold: "#ffd166",
  exit: "#7dffb2",
  danger: "#ff5d6c",
  player: "#fff3c4",
  chalk: "#f4f7ff",
};

export const RULES = {
  playerSpeed: 4.6,        // cells per second
  dashSpeed: 7.4,
  sentinelSpeed: 2.35,
  sentinelChaseSpeed: 3.05,
  sentinelSight: 5,        // cells, along open corridors
  revealRadius: 3,         // cells of map revealed around the player
  shifterPeriod: 6,        // seconds per open/closed phase
  hintCharges: 3,
  hintSeconds: 3.2,
  hearts: 3,
  hitTimePenalty: 8,       // seconds added when a sentinel catches you
};

export const SCORE = {
  shard: 40,
  key: 250,
  depthClear: 600,
  heartKept: 300,
  parSecond: 6,            // points per second under par, per depth
  parPerCell: 1.9,         // par seconds per cell of maze width
};

export const CONTROLS = [
  ["WASD / Arrows", "move"],
  ["Shift", "dash"],
  ["Mouse click", "walk there"],
  ["Right-click / C", "chalk mark"],
  ["H", "hint thread"],
  ["P pause · R restart · M mute", ""],
];
