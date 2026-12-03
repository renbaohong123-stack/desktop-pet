const {
  app,
  BrowserWindow,
  ipcMain,
  protocol,
  Tray,
  Menu,
  screen,
  nativeImage,
} = require("electron");
const path = require("path");
const fs = require("fs");

const ROOT = path.join(__dirname, "..");
const APP_ENTRY = "app://pets/index.html";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

let appWin = null; // 设置台
let overlay = null; // 桌面悬浮层（只一层）
let tray = null;

// 自定义协议：让 ES modules 在桌面端也能正常加载（file:// 会被 CORS 拦）
protocol.registerSchemesAsPrivileged([
  {
    scheme: "app",
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true },
  },
]);

function registerProtocol() {
  protocol.handle("app", (request) => {
    const url = new URL(request.url);
    let rel = decodeURIComponent(url.pathname);
    if (!rel || rel === "/") rel = "/index.html";
    const filePath = path.normalize(path.join(ROOT, rel));
    if (!filePath.startsWith(ROOT)) return new Response("forbidden", { status: 403 });
    try {
      const data = fs.readFileSync(filePath);
      const ext = path.extname(filePath).toLowerCase();
      return new Response(data, {
        headers: { "content-type": MIME[ext] || "application/octet-stream" },
      });
    } catch (_) {
      return new Response("not found", { status: 404 });
    }
  });
}

// ---------- 开机自启 ----------

function loginPath() {
  return path.join(app.getPath("userData"), "launch-at-login.json");
}

function readLogin() {
  try {
    return !!JSON.parse(fs.readFileSync(loginPath(), "utf8")).enabled;
  } catch (_) {
    return false;
  }
}

function writeLogin(enabled) {
  try {
    fs.mkdirSync(path.dirname(loginPath()), { recursive: true });
    fs.writeFileSync(loginPath(), JSON.stringify({ enabled }, null, 2));
  } catch (err) {
    console.error(err);
  }
}

function launchPath() {
  return process.env.PORTABLE_EXECUTABLE_FILE || process.execPath;
}

function applyLogin(enabled) {
  writeLogin(enabled);
  if (!app.isPackaged) return;
  try {
    app.setLoginItemSettings({ openAtLogin: enabled, path: launchPath(), args: [] });
  } catch (err) {
    console.error(err);
  }
}

// ---------- 窗口 ----------

function createAppWindow() {
  appWin = new BrowserWindow({
    width: 1120,
    height: 760,
    minWidth: 900,
    minHeight: 620,
    title: "万兽宠物",
    backgroundColor: "#fbf8ef",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  appWin.loadURL(`${APP_ENTRY}?surface=app`);
  appWin.on("close", (e) => {
    if (!app.isQuitting) {
      e.preventDefault();
      appWin.hide();
    }
  });
}

function createOverlay() {
  const area = screen.getPrimaryDisplay().workArea;
  overlay = new BrowserWindow({
    x: area.x,
    y: area.y,
    width: area.width,
    height: area.height,
    transparent: true,
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    hasShadow: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    focusable: false,
    show: false,
    // macOS 用 panel 类型才能浮在全屏应用之上
    type: process.platform === "darwin" ? "panel" : undefined,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });
  // 压在普通窗口之上，切到任何应用都能看见
  overlay.setAlwaysOnTop(true, "screen-saver");
  if (process.platform === "darwin") {
    // Mac 上还要显式声明「所有桌面空间都可见」，否则切到全屏应用会被盖住
    overlay.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  }
  // 默认整窗穿透；forward 保证页面仍能收到 mousemove 做命中检测
  overlay.setIgnoreMouseEvents(true, { forward: true });
  overlay.loadURL(`${APP_ENTRY}?surface=overlay`);
  overlay.once("ready-to-show", () => overlay.showInactive());
}

function showApp() {
  if (!appWin || appWin.isDestroyed()) return;
  appWin.show();
  appWin.focus();
}

function buildTray() {
  if (!tray) {
    const icon = nativeImage
      .createFromPath(path.join(ROOT, "assets/pets/huxiaod.png"))
      .resize({ width: 20, height: 20 });
    tray = new Tray(icon);
    tray.setToolTip("万兽宠物");
    tray.on("click", () => showApp());
  }
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: "打开设置台", click: () => showApp() },
      { type: "separator" },
      {
        label: "退出",
        click: () => {
          app.isQuitting = true;
          app.quit();
        },
      },
    ])
  );
}

// ---------- IPC ----------

// 只对发消息的那一层切换穿透
ipcMain.on("set-interactive", (e, hit) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  if (win && !win.isDestroyed()) win.setIgnoreMouseEvents(!hit, { forward: true });
});
// 设置台的按钮 → 转发给桌面层执行
ipcMain.on("desk-action", (_e, action) => {
  if (overlay && !overlay.isDestroyed()) {
    overlay.webContents.send("desk-action", action);
  }
});

ipcMain.on("open-app", () => showApp());
ipcMain.on("quit", () => {
  app.isQuitting = true;
  app.quit();
});

ipcMain.handle("get-launch-at-login", () => ({
  enabled: readLogin(),
  packaged: app.isPackaged,
  actual: app.isPackaged
    ? app.getLoginItemSettings({ path: launchPath() }).openAtLogin
    : false,
}));
ipcMain.handle("set-launch-at-login", (_e, enabled) => {
  applyLogin(!!enabled);
  return {
    enabled: !!enabled,
    packaged: app.isPackaged,
    actual: app.isPackaged
      ? app.getLoginItemSettings({ path: launchPath() }).openAtLogin
      : false,
  };
});

app.whenReady().then(() => {
  registerProtocol();
  applyLogin(readLogin());
  createAppWindow();
  createOverlay();
  buildTray();

  if (process.argv.includes("--shot")) {
    setTimeout(async () => {
      try {
        await new Promise((r) => setTimeout(r, 1500));
        const outDir = path.join(ROOT, "..", "tools");
        fs.mkdirSync(outDir, { recursive: true });
        const shots = [
          ["app", appWin],
          ["overlay", overlay],
        ];
        for (const [name, win] of shots) {
          if (!win || win.isDestroyed()) continue;
          const img = await win.webContents.capturePage();
          fs.writeFileSync(path.join(outDir, `desk-${name}.png`), img.toPNG());
        }
        if (process.argv.includes("--deletetest")) {
          const before = await overlay.webContents.executeJavaScript(
            "window.__petdesk.pets.length"
          );
          const r = await overlay.webContents.executeJavaScript(`(async()=>{
            const d = window.__petdesk;
            if (!d.pets.length) return JSON.stringify({skip:true});
            const p = d.pets[0];
            const c = document.getElementById('stage');
            c.dispatchEvent(new MouseEvent('contextmenu',{clientX:p.x,clientY:p.y-p.drawH*0.4,bubbles:true,cancelable:true,button:2}));
            await new Promise(r=>setTimeout(r,120));
            const item=[...document.querySelectorAll('.menu-item')].find(e=>e.textContent.includes('删除这只'));
            if (!item) return JSON.stringify({noItem:true});
            const t0 = performance.now();
            item.click();
            await new Promise(r=>setTimeout(r,50));
            return JSON.stringify({after:d.pets.length, ms:Math.round(performance.now()-t0), menuOpen:document.getElementById('menu').classList.contains('open')});
          })()`);
          console.log(`DELETE: before=${before} ${r}`);
        }

        if (process.argv.includes("--synctest")) {
          const scriptSet = [
            "(async()=>{ try {",
            "  const p = window.__petdesk && window.__petdesk.panel;",
            "  if (!p) return 'no panel';",
            "  const L = String.fromCharCode(10);",
            "  p.select('huxiaod');",
            "  p.nameEl.value = '测试小狐';",
            "  p.text.value = ['同步第一句','同步第二句'].join(L);",
            "  p.save();",
            "  const sc = document.getElementById('setScale');",
            "  sc.value = '130';",
            "  sc.dispatchEvent(new Event('input'));",
            "  await new Promise(r=>setTimeout(r,400));",
            "  return JSON.stringify({name:p.nameEl.value, lines:p.text.value.split(L).length});",
            "} catch(e) { return 'ERR ' + e.message; } })()",
          ].join("\n");

          const scriptGot = [
            "(async()=>{ try {",
            "  const d = window.__petdesk;",
            "  if (!d) return 'no petdesk';",
            "  for (let i=0;i<10;i++) d.spawner.spawn({force:true});",
            "  await new Promise(r=>setTimeout(r,1800));",
            "  const pet = d.pets.find(x=>x.def.id==='huxiaod');",
            "  if (!pet) return JSON.stringify({noPet:true});",
            "  pet.introduced = false;",
            "  const intro = pet.react(d.stage);",
            "  await new Promise(r=>setTimeout(r,100));",
            "  pet.introduced = true;",
            "  const line = pet.react(d.stage);",
            "  return JSON.stringify({intro:intro, says:line, drawH:Math.round(pet.drawH)});",
            "} catch(e) { return 'ERR ' + e.message; } })()",
          ].join("\n");

          const set = await appWin.webContents.executeJavaScript(scriptSet);
          const got = await overlay.webContents.executeJavaScript(scriptGot);
          console.log(`SYNC: set=${set} overlay=${got}`);
        }

        if (process.argv.includes("--btntest")) {
          const read = () =>
            overlay.webContents.executeJavaScript("window.__petdesk.pets.length");
          const head = () =>
            appWin.webContents.executeJavaScript(
              "document.getElementById('count').textContent"
            );
          const click = (id) =>
            appWin.webContents.executeJavaScript(
              `document.getElementById('${id}').click()`
            );

          const a0 = await read();
          await click("btnDropOne");
          await new Promise((r) => setTimeout(r, 1200));
          const a1 = await read();
          await click("btnRemoveOne");
          await new Promise((r) => setTimeout(r, 400));
          const a2 = await read();
          await click("btnClearAll");
          await new Promise((r) => setTimeout(r, 600));
          const a3 = await read();
          const h = await head();
          console.log(`BTN: ${a0} -> drop ${a1} -> remove ${a2} -> clear ${a3} | header="${h}"`);
        }

        const info = await appWin.webContents.executeJavaScript(
          "JSON.stringify({petsInWindow: window.__petdesk.pets.length, settings: localStorage.getItem('wanshou.settings.v1')})"
        );
        console.log(`SHOT_OK ${info}`);
      } catch (err) {
        console.error("SHOT_FAIL", err);
      }
      app.isQuitting = true;
      app.quit();
    }, 5000);
  }
});

app.on("before-quit", () => {
  app.isQuitting = true;
});

app.on("window-all-closed", () => {
  // 托盘常驻
});
