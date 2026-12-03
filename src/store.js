import { CONFIG, PACES } from "./config.js";

const CUSTOM_KEY = "wanshou.custom.v1";
const SETTINGS_KEY = "wanshou.settings.v1";

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (_) {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (_) {}
}

// ---------- 每只角色的自定义台词 ----------

let customCache = readJSON(CUSTOM_KEY, {});

export function getCustomLines(id) {
  const arr = customCache[id];
  return Array.isArray(arr) ? arr : [];
}

export function setCustomLines(id, lines) {
  const clean = lines
    .map((s) => String(s).trim())
    .filter(Boolean)
    .slice(0, 40);
  if (clean.length) customCache[id] = clean;
  else delete customCache[id];
  writeJSON(CUSTOM_KEY, customCache);
  return clean;
}

export function customCount(id) {
  return getCustomLines(id).length;
}

// ---------- 每只角色的自定义名字 ----------

const NAME_KEY = "wanshou.names.v1";
let nameCache = readJSON(NAME_KEY, {});

export function getCustomName(id) {
  return nameCache[id] || "";
}

export function setCustomName(id, name) {
  const n = String(name || "").trim().slice(0, 12);
  if (n) nameCache[id] = n;
  else delete nameCache[id];
  writeJSON(NAME_KEY, nameCache);
  return n;
}

// 取最终显示名：改过就用改过的，没改就用默认
export function displayName(def) {
  return def ? nameCache[def.id] || def.name : "";
}

// ---------- 通用设置 ----------

const DEFAULTS = { scale: 100, pace: "normal" };
let settings = { ...DEFAULTS, ...readJSON(SETTINGS_KEY, {}) };

export function getSettings() {
  return { ...settings };
}

export function setSettings(patch) {
  settings = { ...settings, ...patch };
  writeJSON(SETTINGS_KEY, settings);
  applySettings();
  return { ...settings };
}

export function applySettings() {
  CONFIG.baseHeight = CONFIG.baseHeightDefault * (settings.scale / 100);
  CONFIG.dropIntervalMs = PACES[settings.pace] || PACES.normal;
}

// 设置台与桌面层是两个窗口，localStorage 是共享的，
// 但各自的模块内存缓存不会自动更新 —— 必须监听 storage 事件重建缓存。
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === CUSTOM_KEY) {
      customCache = readJSON(CUSTOM_KEY, {});
    } else if (e.key === NAME_KEY) {
      nameCache = readJSON(NAME_KEY, {});
    } else if (e.key === SETTINGS_KEY) {
      settings = { ...DEFAULTS, ...readJSON(SETTINGS_KEY, {}) };
      applySettings();
    }
  });
}
