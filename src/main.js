import { CONFIG, RARITY } from "./config.js";
import { loadAssets } from "./assets.js";
import { Stage } from "./stage.js";
import { Spawner } from "./spawner.js";
import { UI } from "./ui.js";
import { Panel } from "./panel.js";
import { applySettings, displayName } from "./store.js";

applySettings(); // 先套用上次保存的大小与掉落节奏

const STORAGE_KEY = "petdesk.discovered.v1";
const COUNT_KEY = "petdesk.count.v1";

const params = new URLSearchParams(location.search);
const IS_OVERLAY = params.get("surface") === "overlay";
const host = window.petdeskHost || null;

if (IS_OVERLAY) {
  document.body.classList.add("surface-overlay");
  // 透明窗口：html / body 都不能有底色，否则整层不透
  document.documentElement.style.background = "transparent";
  document.body.style.background = "transparent";
  CONFIG.dockHeight = 0;
} else {
  document.body.classList.add("surface-app");
}

const readStore = () => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  } catch (_) {
    return [];
  }
};

const saveStore = (discovered) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...discovered]));
  } catch (_) {}
};

const stage = new Stage(document.getElementById("stage"));
const pets = [];
const discovered = new Set(readStore());
let defs = [];
let panel = null;

const spawner = new Spawner(stage, pets, {
  getDefs: () => defs,
  getDiscovered: () => discovered,
});

const ui = new UI({ stage, pets, spawner, getDefs: () => defs });

function onDiscover(pet) {
  if (discovered.has(pet.def.id)) return;
  discovered.add(pet.def.id);
  saveStore(discovered);
  ui.toast(
    `获得 <b>${displayName(pet.def)}</b> · <span style="color:${RARITY[pet.def.rarity].color}">${RARITY[pet.def.rarity].label}</span>`
  );
}

let lastCount = -1;

function publishCount() {
  if (pets.length === lastCount) return;
  lastCount = pets.length;
  try {
    localStorage.setItem(COUNT_KEY, String(pets.length));
  } catch (_) {}
}

let last = performance.now();

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;

  for (const pet of pets) {
    const wasFalling = pet.state === "fall";
    pet.update(dt, stage, pets);
    if (wasFalling && pet.state === "land" && !pet.discovered) {
      pet.discovered = true;
      onDiscover(pet);
    }
  }

  stage.update(dt);
  stage.render(pets);
  publishCount();
  requestAnimationFrame(frame);
}

if (IS_OVERLAY && host) {
  host.onDeskAction((action) => {
    if (action === "drop") {
      ui.dropOne();
    } else if (action === "remove") {
      if (!pets.length) return;
      ui.removePet(pets[Math.floor(Math.random() * pets.length)]);
    } else if (action === "clear") {
      ui.clearAll();
    }
    publishCount();
  });
}

// 桌面层专用：整窗穿透，只有指到宠物（或右键菜单）时才接管鼠标
if (IS_OVERLAY && host) {
  let lastHit = false;
  let lastT = 0;
  window.addEventListener("mousemove", (e) => {
    const now = performance.now();
    if (now - lastT < 24) return;
    lastT = now;
    // 菜单展开时不能放穿透，否则点不到菜单项
    const hit = ui.isMenuOpen() || !!ui.pick(e.clientX, e.clientY);
    if (hit !== lastHit) {
      lastHit = hit;
      host.setInteractive(hit);
    }
  });
}

loadAssets()
  .then((list) => {
    defs = list;
    spawner.setDefs(list);

    if (IS_OVERLAY) {
      ui.bind();
      document.getElementById("loading").classList.add("hide");
      spawner.start();
      last = performance.now();
      requestAnimationFrame(frame);
    } else {
      // 设置台：不养宠物，不渲染画布
      document.getElementById("wallpaper").style.display = "none";
      document.getElementById("loading").classList.add("hide");
      panel = new Panel({
        getDefs: () => defs,
        toast: (msg) => ui.toast(msg),
      });
      const readCount = () => Number(localStorage.getItem(COUNT_KEY) || 0) || 0;
      panel.refreshCount(readCount());

      // 桌面层数量变化时同步过来
      window.addEventListener("storage", (e) => {
        if (e.key !== COUNT_KEY || !panel) return;
        panel.refreshCount(Number(e.newValue || 0) || 0);
      });
      // 打开设置台时主动问一次，避免错过窗口关闭期间的变化
      setInterval(() => panel.refreshCount(readCount()), 1500);
    }

    window.__petdesk = { stage, pets, spawner, ui, panel, discovered, defs: () => defs };
  })
  .catch((err) => {
    const p = document.querySelector("#loading p");
    if (p) p.textContent = "素材加载失败：" + err.message;
    console.error(err);
  });
