# 万兽宠物 · 桌面宠物

十只毛绒小兽会不定时从屏幕上方掉到你的桌面上，可以拖、可以甩、点它会说话。

Electron + 原生 Canvas 2D，不带框架、不带构建工具，源码改完刷新就生效。

---

## 功能

- **桌面悬浮层**：透明无边框、始终置顶、整窗鼠标穿透（只有指到宠物才接管鼠标），切到任何应用都看得见
- **随机掉落**：打开先掉一只，之后陆续掉落，直到 10 只全部站在桌面上
- **拖拽与抛掷**：甩得越用力飞得越远，撞墙回弹、翻滚，落地压缩回弹后停下
- **说话**：第一次点它自我介绍「我是 XX」，之后从性格台词 / 薛之谦短句 / 日常问候里随机说，不连续重复
- **自定义**：每只都能改名、改台词，改完立刻作用到桌面上的那只
- **设置台**：宠物大小、掉落节奏、开机自启、掉落数量、掉落一只 / 随机删除一只 / 全部清空
- **托盘常驻**：关掉窗口不退出，点托盘图标重新打开设置台

---

## 运行环境

只需要 **Node.js 18 或更高版本**（[下载地址](https://nodejs.org/)，选 LTS 版本即可）。安装后终端里 `node -v` 能打印版本号就算成功。

第一次 `npm install` 会下载 Electron 运行时（约 100MB），慢的话可以换成国内镜像：

```bash
npm config set registry https://registry.npmmirror.com
npm config set electron_mirror https://npmmirror.com/mirrors/electron/
```

---

## Windows 怎么操作

### 运行（开发模式）

1. 把项目放到任意目录，比如 `D:\desktop-pet`
2. 在该目录按住 Shift + 右键 →「在此处打开 PowerShell 窗口」
3. 依次执行：

```powershell
npm install
npm start
```

也可以装完依赖后直接双击 `启动桌面版.bat`。

程序启动后：桌面底部会站着宠物，右下角任务栏有托盘图标；窗口是设置台，改名字、改台词都在里面。**关掉窗口程序不会退出**，宠物还在桌面上，要从托盘菜单选「退出」才真正关闭。

### 打包成 exe

```powershell
npm run dist
```

产物在 `pkg\` 目录：

- `WanShouPets-1.0.3-x64.exe` —— 安装版，双击安装，自动建桌面快捷方式
- `WanShouPets-1.0.3-x64.zip` —— 免安装版，解压后双击 `WanShouPets.exe`

没买代码签名证书，别人第一次运行会看到「Windows 已保护你的电脑」，点「更多信息」→「仍要运行」即可。

---

## Mac 怎么操作

### 运行（开发模式）

1. 打开「终端」，进入项目目录：

```bash
cd ~/Desktop/desktop-pet
```

2. 安装依赖并启动：

```bash
npm install
npm start
```

行为与 Windows 一致。首次启动时系统可能会问是否允许接收网络连接，允许即可（本地服务器用）。

### 打包成 dmg

```bash
npm run dist:mac
```

在 `pkg/` 下生成 `WanShouPets-1.0.3-mac-arm64.dmg`（苹果芯片）和 `-x64.dmg`（Intel 芯片）。不确定芯片型号：点左上角苹果菜单 →「关于本机」→ 看「芯片」一行。

**注意两点：**

1. macOS 打包必须在 Mac 上做（Windows 上 electron-builder 会直接拒绝）。没有 Mac 的话用 GitHub Actions 云端构建，详见 [苹果版打包说明.md](苹果版打包说明.md)。
2. 没有苹果开发者签名，别人第一次打开会提示「无法验证开发者」或「已损坏」。让他右键点 App →「打开」；如果提示已损坏，终端执行一次：

```bash
xattr -dr com.apple.quarantine /Applications/万兽宠物.app
```

---

## 文件地图

每个文件开头都写了用途、被谁调用、以及容易踩的坑，这里给个总览。

### 页面与样式

| 文件 | 作用 |
| --- | --- |
| `index.html` | 页面骨架：画布、台词气泡层、右键菜单、加载遮罩。设置台内容由 JS 生成，不写在这里 |
| `styles.css` | 全部样式，分四块：桌面悬浮层、菜单与气泡、设置台布局、通用控件 |
| `package.json` | 依赖、启动脚本、Windows / macOS 打包配置 |

### 渲染与逻辑（`src/`）

| 文件 | 作用 |
| --- | --- |
| `main.js` | 入口。判断当前是「桌面悬浮层」还是「设置台」，装配各模块并跑到主循环 |
| `config.js` | 所有可调参数：宠物尺寸、重力、掉落节奏、同屏上限。**想改手感先看这里** |
| `stage.js` | Canvas 舞台。高 DPI 适配、地面线、宠物影子、粒子与光环特效 |
| `pet.js` | 一只宠物的全部行为：状态机（下落/落地/待机/走动/拖拽/飞行）、动画、绘制 |
| `spawner.js` | 掉落调度。决定什么时候掉、掉哪只、掉在哪（采样 32 个点取最空的位置） |
| `ui.js` | 桌面交互：拖拽、松手抛掷、点击说话、右键菜单、气泡管理 |
| `panel.js` | 设置台界面：角色列表、改名、台词编辑、全局设置、三个桌面操作按钮 |
| `speech.js` | 台词池：性格台词 + 薛之谦短句 + 日常问候，负责不重复抽取 |
| `store.js` | 本地存储：台词 / 名字 / 设置的读写，以及**跨窗口实时同步**（最容易踩坑的地方） |
| `assets.js` | 按 `petdata.js` 里的路径加载 10 张角色图 |
| `petdata.js` | 10 只角色的基础数据：id、默认名字、稀有度、图片路径、默认性格台词 |

### 桌面外壳（`electron/`）

| 文件 | 作用 |
| --- | --- |
| `main.js` | 主进程。创建设置台窗口 + 桌面悬浮层、托盘菜单、开机自启、窗口间指令转发 |
| `preload.js` | 安全桥。只把必要的方法暴露给页面，页面拿不到 Node 能力 |

### 素材与配置

| 文件 | 作用 |
| --- | --- |
| `assets/pets/*.png` | 10 只角色素材，256×256 透明 PNG，脚底对齐在 y=248 |
| `assets/pets/meta.json` | 素材清单，供外部工具或二次开发读取 |
| `build/icon.ico` | Windows 图标（多尺寸） |
| `build/icon.icns` | macOS 图标（多尺寸） |
| `build/icon.png` | 图标源文件 1024×1024 |
| `.github/workflows/build-mac.yml` | 在 GitHub 的 macOS 机器上自动打苹果版 |
| `苹果版打包说明.md` | Mac 打包的两条路径与签名说明 |
| `启动桌面版.bat` | Windows 双击启动桌面版 |
| `启动预览.bat` | Windows 下只起网页版，快速调样式 |
| `.gitignore` / `.gitattributes` | 排除依赖与产物；统一换行符，避免跨系统改文件整篇 diff |

---

## 数据存在哪

| 系统 | 路径 |
| --- | --- |
| Windows | `%APPDATA%\wanshou-pets` |
| macOS | `~/Library/Application Support/wanshou-pets` |

里面存改名、自定义台词、大小与节奏设置、收集记录。删掉这个目录即恢复出厂状态。

---

## 换素材 / 加角色

1. 准备 256×256 的透明 PNG，角色脚底对齐到画布 y=248（留 8px 底部留白）
2. 放进 `assets/pets/`，文件名用英文小写
3. 在 `src/petdata.js` 里加一条记录：`id`、`name`、`rarity`、`img`、`persona`

不需要改渲染代码，尺寸和锚点会自动适配。
