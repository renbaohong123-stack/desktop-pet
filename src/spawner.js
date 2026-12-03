import { CONFIG } from "./config.js";
import { Pet } from "./pet.js";

export class Spawner {
  constructor(stage, pets, hooks) {
    this.stage = stage;
    this.pets = pets;
    this.hooks = hooks; // { getDefs, getDiscovered, onSpawn, onFull }
    this.defs = [];
    this.timer = null;
    this.paused = false;
    this.running = false;
  }

  setDefs(defs) {
    this.defs = defs;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.schedule(CONFIG.firstDelayMs);
  }

  stop() {
    this.running = false;
    clearTimeout(this.timer);
    this.timer = null;
  }

  schedule(delay) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.tick(), delay);
  }

  tick() {
    if (this.paused) return;
    if (this.pets.length >= CONFIG.maxPets) return;
    this.spawn();
    if (this.pets.length < CONFIG.maxPets) this.schedule(this.nextDelay());
  }

  nextDelay() {
    const [a, b] = CONFIG.dropIntervalMs;
    return a + Math.random() * (b - a);
  }

  // 清空之后重新开始投放
  kick(delay = 1200) {
    this.schedule(delay);
  }

  weightedPick(pool) {
    const weightOf = (d) =>
      ({ common: 16, uncommon: 8, rare: 4, legendary: 2 })[d.rarity] || 1;
    const total = pool.reduce((s, d) => s + weightOf(d), 0);
    let r = Math.random() * total;
    for (const d of pool) {
      r -= weightOf(d);
      if (r <= 0) return d;
    }
    return pool[pool.length - 1];
  }

  pickDef() {
    if (!this.defs.length) return null;
    const discovered = this.hooks.getDiscovered();
    const onScreen = new Set(this.pets.map((p) => p.def.id));

    // 优先级：没收集过且不在屏幕上 > 没收集过 > 不在屏幕上 > 全放开
    let pool = this.defs.filter((d) => !discovered.has(d.id) && !onScreen.has(d.id));
    if (!pool.length) pool = this.defs.filter((d) => !discovered.has(d.id));
    if (!pool.length) pool = this.defs.filter((d) => !onScreen.has(d.id));
    if (!pool.length) pool = this.defs;

    return this.weightedPick(pool);
  }

  // 换宠专用：绝不返回被换掉的那一只
  pickReplacement(excludeId) {
    const others = this.defs.filter((d) => d.id !== excludeId);
    if (!others.length) return this.defs[0] || null;
    const onScreen = new Set(this.pets.map((p) => p.def.id));
    const off = others.filter((d) => !onScreen.has(d.id));
    // 优先换成场上没有的；10 只都在场时才退而求其次
    return this.weightedPick(off.length ? off : others);
  }

  pickX() {
    const m = CONFIG.spawnMargin;
    const span = Math.max(60, this.stage.w - m * 2);
    if (!this.pets.length) return m + Math.random() * span;

    // 候选采样取「离所有已有宠物最远」的位置，10 只才能铺开而不是扎堆
    let bestX = m + Math.random() * span;
    let bestGap = -1;
    for (let i = 0; i < 32; i++) {
      const x = m + Math.random() * span;
      let gap = Infinity;
      for (const p of this.pets) gap = Math.min(gap, Math.abs(p.x - x));
      if (gap > bestGap) {
        bestGap = gap;
        bestX = x;
      }
    }
    return bestX;
  }

  spawn({ force = false, exclude = null } = {}) {
    const def = exclude ? this.pickReplacement(exclude) : this.pickDef();
    if (!def) return null;

    if (this.pets.length >= CONFIG.maxPets) {
      if (!force) return null;
      this.pets.shift();
    }

    const pet = new Pet(def, this.pickX(), CONFIG.spawnY - Math.random() * 80);
    pet.spin = (Math.random() < 0.5 ? -1 : 1) * (1.4 + Math.random() * 1.6);
    this.pets.push(pet);

    this.stage.burst(pet.x, 14, {
      count: 3,
      color: "#d8d2c0",
      speed: 40,
      size: 1.8,
      life: 0.4,
    });
    if (this.hooks.onSpawn) this.hooks.onSpawn(pet);

    // 满员就掐断还在排队的投放定时器，否则手动删掉一只后会被「补」回来
    if (this.pets.length >= CONFIG.maxPets) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    return pet;
  }

  clear() {
    this.pets.length = 0;
  }
}
