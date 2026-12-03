export const CONFIG = {
  maxPets: 10, // 10 只全部上场
  baseHeight: 172,
  baseHeightDefault: 172,
  gravity: 2600,
  dockHeight: 76,
  firstDelayMs: 280, // 打开就掉一只，稍微留一点入场时间
  dropIntervalMs: [7000, 16000], // 之后陆续掉落，直到 10 只齐
  fullRetryMs: 20000,
  walkSpeed: 58,
  spawnMargin: 90,
  minGap: 74,
  spawnY: -170,
};

// 掉落节奏档位（设置面板可切）
export const PACES = {
  fast: [3500, 8000],
  normal: [7000, 16000],
  slow: [15000, 40000],
};

export const RARITY = {
  common: { label: "常见", weight: 16, color: "#888780", sparkle: 0, ring: 0 },
  uncommon: { label: "少见", weight: 8, color: "#1d9e75", sparkle: 5, ring: 1 },
  rare: { label: "稀有", weight: 4, color: "#378add", sparkle: 9, ring: 1 },
  legendary: { label: "传说", weight: 2, color: "#ba7517", sparkle: 15, ring: 1 },
};
