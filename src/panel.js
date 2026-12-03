import { RARITY } from "./config.js";
import {
  getCustomLines,
  setCustomLines,
  customCount,
  getCustomName,
  setCustomName,
  displayName,
  getSettings,
  setSettings,
} from "./store.js";

// 设置台：程序窗口里的全部内容，不显示宠物
export class Panel {
  constructor({ getDefs, toast }) {
    this.getDefs = getDefs;
    this.toast = toast || (() => {});
    this.currentId = null;
    this.discovered = new Set();
    this.build();
  }

  build() {
    const el = document.createElement("div");
    el.className = "console";
    el.innerHTML = `
      <header class="console-head">
        <div class="console-title">万兽宠物<span>设置台</span></div>
        <div class="console-count" id="count">掉落数量 <b>0</b> 只</div>
      </header>

      <div class="console-body">
        <aside class="rail" id="rail"></aside>

        <section class="editor">
          <div class="editor-head">
            <div class="avatar-wrap lg"><img id="edAvatar" alt=""></div>
            <div class="editor-meta">
              <input id="edName" class="ed-name-input" maxlength="12" placeholder="角色名"
                     autocomplete="off" spellcheck="false" title="改完按回车或点保存">
            </div>
            <div class="ed-tip">桌面上右键宠物，可以换掉或删除</div>
          </div>

          <div class="ed-label">
            它说的话
            <span>每行一句 · 留空则使用默认台词</span>
          </div>
          <textarea id="edText" spellcheck="false" placeholder=""></textarea>

          <div class="ed-foot">
            <span class="ed-count" id="edCount">使用默认台词</span>
            <div class="ed-actions">
              <button class="btn ghost" id="edReset">恢复默认</button>
              <button class="btn btn-primary" id="edSave">保存</button>
            </div>
          </div>
        </section>
      </div>

      <footer class="console-foot">
        <div class="field">
          <span>宠物大小</span>
          <input type="range" id="setScale" min="60" max="140" step="5">
          <b id="setScaleVal">100%</b>
        </div>
        <div class="field">
          <span>掉落节奏</span>
          <div class="seg" id="setPace">
            <button data-pace="fast">快</button>
            <button data-pace="normal">标准</button>
            <button data-pace="slow">慢</button>
          </div>
        </div>
        <label class="field switch-field">
          <input type="checkbox" id="setAutoStart">
          <span>开机自启</span>
        </label>
        <div class="foot-actions">
          <button class="btn" id="btnDropOne">掉落一只</button>
          <button class="btn" id="btnRemoveOne">随机删除一只</button>
          <button class="btn" id="btnClearAll">全部清空</button>
        </div>
      </footer>`;
    document.body.appendChild(el);

    this.el = el;
    this.rail = el.querySelector("#rail");
    this.countEl = el.querySelector("#count");
    this.phraseEl = el.querySelector("#edCount");
    this.text = el.querySelector("#edText");
    this.nameEl = el.querySelector("#edName");
    this.avatar = el.querySelector("#edAvatar");
    this.scaleEl = el.querySelector("#setScale");
    this.scaleVal = el.querySelector("#setScaleVal");
    this.paceEl = el.querySelector("#setPace");
    this.autoEl = el.querySelector("#setAutoStart");

    el.querySelector("#edSave").addEventListener("click", () => this.save());
    el.querySelector("#edReset").addEventListener("click", () => this.resetOne());
    this.text.addEventListener("input", () => {
      this.updateCount();
      this.queueSave();
    });
    this.text.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        this.save();
      }
    });
    this.nameEl.addEventListener("input", () => this.queueSave());
    this.nameEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        this.save();
      }
    });

    this.scaleEl.addEventListener("input", () => {
      const v = Number(this.scaleEl.value);
      this.scaleVal.textContent = v + "%";
      setSettings({ scale: v });
    });

    this.paceEl.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-pace]");
      if (!btn) return;
      setSettings({ pace: btn.dataset.pace });
      this.syncPace();
    });

    this.autoEl.addEventListener("change", async () => {
      if (!window.petdeskHost) {
        this.autoEl.checked = false;
        this.toast("开机自启需要桌面版");
        return;
      }
      const r = await window.petdeskHost.setLaunchAtLogin(this.autoEl.checked);
      this.autoEl.checked = !!r.enabled;
      this.toast(
        !r.packaged
          ? "开发模式下不写注册表，打包后才生效"
          : r.actual
          ? "已开启开机自启"
          : "已关闭开机自启"
      );
    });

    const act = (name) => () => {
      if (!window.petdeskHost) {
        this.toast("这些操作需要在桌面版里用");
        return;
      }
      window.petdeskHost.deskAction(name);
    };
    el.querySelector("#btnDropOne").addEventListener("click", act("drop"));
    el.querySelector("#btnRemoveOne").addEventListener("click", act("remove"));
    el.querySelector("#btnClearAll").addEventListener("click", act("clear"));

    this.renderRail();
    this.syncSettings();
    this.refreshAutoStart();
  }

  renderRail() {
    const defs = this.getDefs();
    this.rail.innerHTML = "";
    for (const def of defs) {
      const meta = RARITY[def.rarity];
      const item = document.createElement("button");
      item.className = "rail-item" + (def.id === this.currentId ? " active" : "");
      item.dataset.id = def.id;
      item.innerHTML = `
        <span class="avatar-wrap"><img src="${def.img}" alt=""></span>
        <span class="rail-name">${displayName(def)}</span>
        <span class="rail-badge">${customCount(def.id) ? "已改" : ""}</span>`;
      item.addEventListener("click", () => this.select(def.id));
      this.rail.appendChild(item);
    }
    const defs2 = this.getDefs();
    if (!this.currentId && defs2.length) this.select(defs2[0].id);
  }

  select(id) {
    const def = this.getDefs().find((d) => d.id === id);
    if (!def) return;

    if (this.currentId && this.currentId !== id && this.dirty) {
      this.flush();
      this.renderRail();
    }
    this.currentId = id;

    for (const item of this.rail.querySelectorAll(".rail-item")) {
      item.classList.toggle("active", item.dataset.id === id);
    }

    this.avatar.src = def.img;
    this.nameEl.value = getCustomName(id);
    this.nameEl.placeholder = def.name;

    this.text.value = getCustomLines(id).join("\n");
    this.text.placeholder = def.persona.join("\n");
    this.updateCount();
  }

  updateCount() {
    const n = this.text.value.split("\n").filter((s) => s.trim()).length;
    if (this.phraseEl) {
      this.phraseEl.textContent = n ? `将说这 ${n} 句` : "使用默认台词";
    }
  }

  queueSave() {
    this.dirty = true;
    clearTimeout(this.autoTimer);
    this.autoTimer = setTimeout(() => this.flush(), 600);
  }

  // 只落盘，不动输入框（避免打字时光标跳位）
  flush() {
    if (!this.currentId) return;
    clearTimeout(this.autoTimer);
    setCustomName(this.currentId, this.nameEl.value);
    setCustomLines(this.currentId, this.text.value.split("\n"));
    this.dirty = false;
    this.refreshBadge(this.currentId);
    this.refreshRailName(this.currentId);
  }

  save() {
    this.flush();
    const lines = getCustomLines(this.currentId);
    this.text.value = lines.join("\n");
    this.updateCount();
    const def = this.getDefs().find((d) => d.id === this.currentId);
    this.toast(
      lines.length
        ? `已保存 · ${displayName(def)} · ${lines.length} 句`
        : "已恢复默认台词"
    );
  }

  resetOne() {
    clearTimeout(this.autoTimer);
    this.dirty = false;
    setCustomLines(this.currentId, []);
    this.text.value = "";
    this.updateCount();
    this.refreshBadge(this.currentId);
    this.toast("已恢复默认台词");
  }

  refreshRailName(id) {
    const def = this.getDefs().find((d) => d.id === id);
    const item = this.rail.querySelector(`.rail-item[data-id="${id}"] .rail-name`);
    if (item && def) item.textContent = displayName(def);
  }

  refreshBadge(id) {
    const item = this.rail.querySelector(`.rail-item[data-id="${id}"] .rail-badge`);
    if (item) item.textContent = customCount(id) ? "已改" : "";
  }

  refreshCount(n) {
    const num = Number(n) || 0;
    if (!this.countEl) return;
    this.countEl.innerHTML = `掉落数量 <b>${num}</b> 只`;
  }

  refreshAutoStart() {
    if (!this.autoEl) return;
    const host = window.petdeskHost;
    if (host && host.getLaunchAtLogin) {
      host.getLaunchAtLogin().then((r) => {
        this.autoEl.checked = !!r.enabled;
        this.autoEl.disabled = !r.packaged;
        this.autoEl.title = r.packaged ? "" : "打包后可用";
      });
    } else {
      this.autoEl.disabled = true;
      this.autoEl.title = "需要桌面版";
    }
  }

  syncSettings() {
    const s = getSettings();
    this.scaleEl.value = String(s.scale);
    this.scaleVal.textContent = s.scale + "%";
    this.syncPace();
  }

  syncPace() {
    const s = getSettings();
    for (const btn of this.paceEl.querySelectorAll("button")) {
      btn.classList.toggle("active", btn.dataset.pace === s.pace);
    }
  }
}
