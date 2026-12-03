import { CONFIG } from "./config.js";

export class UI {
  constructor({ stage, pets, spawner, getDefs }) {
    this.stage = stage;
    this.pets = pets;
    this.spawner = spawner;
    this.getDefs = getDefs;
    this.canvas = document.getElementById("stage");
    this.menuEl = document.getElementById("menu");
    this.bubblesEl = document.getElementById("bubbles");
    this.toastEl = document.getElementById("toast");
    this.drag = null;
    this.toastTimer = null;
    this.bubbleMap = new Map();
  }

  bind() {
    this.canvas.addEventListener("pointerdown", (e) => this.onDown(e));
    this.canvas.addEventListener("pointermove", (e) => this.onMove(e));
    this.canvas.addEventListener("pointerup", (e) => this.onUp(e));
    this.canvas.addEventListener("pointercancel", (e) => this.onUp(e));
    this.canvas.addEventListener("contextmenu", (e) => this.onContext(e));

    window.addEventListener(
      "pointerdown",
      (e) => {
        if (this.menuEl.contains(e.target)) return;
        this.hideMenu();
      },
      true
    );
    window.addEventListener("blur", () => this.hideMenu());
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") this.hideMenu();
    });
  }

  isMenuOpen() {
    return this.menuEl.classList.contains("open");
  }

  // ---------- 拾取 ----------

  pick(x, y) {
    for (let i = this.pets.length - 1; i >= 0; i--) {
      if (this.pets[i].hitTest(x, y)) return this.pets[i];
    }
    return null;
  }

  // ---------- 指针 ----------

  onDown(e) {
    if (e.button !== 0) return;
    this.hideMenu();
    const pet = this.pick(e.clientX, e.clientY);
    if (!pet) return;

    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch (_) {}

    this.drag = {
      pet,
      offX: pet.x - e.clientX,
      offY: pet.y - e.clientY,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      lastT: performance.now(),
      vx: 0,
      vy: 0,
      moved: false,
    };
    pet.state = "drag";
    pet.dragging = true;
    pet.hopY = 0;
    pet.rot = 0;
    pet.sx = 1;
    pet.sy = 1;
    this.clearBubbleFor(pet);
    this.canvas.style.cursor = "grabbing";
  }

  onMove(e) {
    if (!this.drag) {
      this.canvas.style.cursor = this.pick(e.clientX, e.clientY) ? "grab" : "default";
      return;
    }
    const d = this.drag;
    const pet = d.pet;
    const now = performance.now();
    const dt = Math.max(8, now - d.lastT) / 1000;
    const instVx = (e.clientX - d.lastX) / dt;
    const instVy = (e.clientY - d.lastY) / dt;
    // 平滑一下，避免单帧抖动把甩出去的力度估飞
    d.vx = d.vx * 0.55 + instVx * 0.45;
    d.vy = d.vy * 0.55 + instVy * 0.45;
    d.lastX = e.clientX;
    d.lastY = e.clientY;
    d.lastT = now;

    if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 5) d.moved = true;

    const hw = pet.drawW * 0.18;
    pet.x = Math.min(this.stage.w - hw, Math.max(hw, e.clientX + d.offX));
    pet.y = Math.min(
      this.stage.groundY,
      Math.max(pet.drawH * 0.55, e.clientY + d.offY)
    );
    pet.rot = Math.max(-0.3, Math.min(0.3, instVx * 0.00035));
  }

  onUp() {
    const d = this.drag;
    this.drag = null;
    this.canvas.style.cursor = "default";
    if (!d) return;

    const pet = d.pet;
    pet.dragging = false;
    pet.rot = 0;

    if (d.moved) {
      pet.homeX = pet.x;
      pet.sx = 1;
      pet.sy = 1;

      // 松手即停手 140ms 以上就当作没甩
      const idle = (performance.now() - d.lastT) / 1000;
      const decay = Math.max(0, 1 - idle / 0.14);
      const speed = Math.hypot(d.vx, d.vy) * decay;

      if (speed > 260) {
        pet.throwOut(d.vx * decay, d.vy * decay);
      } else if (pet.y < this.stage.groundY - 2) {
        pet.state = "fall";
        pet.t = 0;
        pet.vy = 0;
        pet.vx = 0;
        pet.spin = (Math.random() < 0.5 ? -1 : 1) * (1.0 + Math.random() * 1.2);
      } else {
        pet.state = "land";
        pet.t = 0;
      }
    } else {
      // 点在半空中的宠物：不能让它悬停，继续下落
      if (pet.y < this.stage.groundY - 2) {
        pet.state = "fall";
        pet.t = 0;
        pet.vy = 0;
        pet.spin = (Math.random() < 0.5 ? -1 : 1) * (1.0 + Math.random() * 1.2);
        return;
      }
      pet.state = "idle";
      pet.sx = 1;
      pet.sy = 1;
      const line = pet.react(this.stage);
      if (line) this.say(pet, line);
    }
  }

  // ---------- 右键菜单 ----------

  onContext(e) {
    e.preventDefault();
    this.hideMenu();
    const pet = this.pick(e.clientX, e.clientY);
    const items = pet ? this.petMenu(pet) : this.emptyMenu();
    this.showMenu(e.clientX, e.clientY, items);
  }

  petMenu(pet) {
    return [
      {
        label: "打个招呼",
        hint: "单击",
        onClick: () => {
          pet.state = "idle";
          const line = pet.react(this.stage);
          if (line) this.say(pet, line);
        },
      },
      { label: "换掉这只", onClick: () => this.replace(pet) },
      { label: "删除这只", hint: "不补位", onClick: () => this.removePet(pet) },
      { sep: true },
      { label: "再掉一只", onClick: () => this.dropOne() },
      { label: "清空桌面", onClick: () => this.clearAll() },
      { sep: true },
      {
        label: "打开设置台",
        onClick: () => window.petdeskHost && window.petdeskHost.openApp(),
      },
    ];
  }

  emptyMenu() {
    return [
      { label: "再掉一只", onClick: () => this.dropOne() },
      { label: "清空桌面", onClick: () => this.clearAll() },
      { sep: true },
      {
        label: "打开设置台",
        onClick: () => window.petdeskHost && window.petdeskHost.openApp(),
      },
    ];
  }

  dropOne() {
    if (this.pets.length >= CONFIG.maxPets) {
      this.toast("10 只都在桌面上了");
      return;
    }
    this.spawner.spawn({ force: true });
  }

  clearAll() {
    this.clearBubbles();
    this.spawner.clear();
    this.spawner.kick(1500);
  }

  // 删掉这只，不补位
  removePet(pet) {
    const i = this.pets.indexOf(pet);
    if (i >= 0) this.pets.splice(i, 1);
    this.clearBubbleFor(pet);
  }

  replace(pet) {
    const i = this.pets.indexOf(pet);
    if (i >= 0) this.pets.splice(i, 1);
    this.clearBubbleFor(pet);
    this.spawner.spawn({ exclude: pet.def.id });
  }

  showMenu(x, y, items) {
    this.menuEl.innerHTML = "";
    for (const it of items) {
      if (it.sep) {
        const s = document.createElement("div");
        s.className = "menu-sep";
        this.menuEl.appendChild(s);
        continue;
      }
      const el = document.createElement("div");
      el.className = "menu-item";
      const label = document.createElement("span");
      label.textContent = it.label;
      el.appendChild(label);
      if (it.hint) {
        const h = document.createElement("span");
        h.className = "hint";
        h.textContent = it.hint;
        el.appendChild(h);
      }
      el.addEventListener("click", () => {
        this.hideMenu();
        it.onClick();
      });
      this.menuEl.appendChild(el);
    }

    this.menuEl.classList.add("open");
    // 用布局尺寸而不是 getBoundingClientRect：弹出动画带 scale，会量出偏小的值
    const mw = this.menuEl.offsetWidth;
    const mh = this.menuEl.offsetHeight;
    const left = Math.max(10, Math.min(x, window.innerWidth - mw - 10));
    const top = Math.max(10, Math.min(y, window.innerHeight - mh - 10));
    this.menuEl.style.left = left + "px";
    this.menuEl.style.top = top + "px";
  }

  hideMenu() {
    this.menuEl.classList.remove("open");
  }

  // ---------- 台词气泡 ----------

  say(pet, text) {
    this.clearBubbleFor(pet);

    const el = document.createElement("div");
    el.className = "bubble";
    el.textContent = text;
    el.style.left = pet.x + "px";
    el.style.top = Math.max(46, pet.top - 6) + "px";
    this.bubblesEl.appendChild(el);

    const r = el.getBoundingClientRect();
    let shift = 0;
    if (r.left < 10) shift = 10 - r.left;
    if (r.right > window.innerWidth - 10) shift = window.innerWidth - 10 - r.right;
    if (shift) el.style.left = pet.x + shift + "px";

    const timer = setTimeout(() => {
      el.style.transition = "opacity .32s ease";
      el.style.opacity = "0";
      setTimeout(() => el.remove(), 340);
      this.bubbleMap.delete(pet);
    }, 2900);

    this.bubbleMap.set(pet, { el, timer });
  }

  clearBubbleFor(pet) {
    const rec = this.bubbleMap.get(pet);
    if (rec) {
      clearTimeout(rec.timer);
      rec.el.remove();
      this.bubbleMap.delete(pet);
    }
  }

  clearBubbles() {
    for (const { el, timer } of this.bubbleMap.values()) {
      clearTimeout(timer);
      el.remove();
    }
    this.bubbleMap.clear();
  }

  toast(html) {
    const el = this.toastEl;
    el.innerHTML = html;
    el.classList.add("show");
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
  }
}
