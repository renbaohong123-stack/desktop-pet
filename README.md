# 万兽宠物 · 桌面宠物

十只毛绒小兽会不定时从屏幕上方掉到你的桌面上，可以拖、可以甩、点它会说话。

基于 Electron + 原生 Canvas 2D，无框架、无构建步骤。

## 功能

- **桌面悬浮层**：透明无边框、始终置顶、整窗鼠标穿透（只有指到宠物才接管鼠标），切到任何应用都看得见
- **随机掉落**：打开先掉一只，之后陆续掉落，直到 10 只全部站在桌面上
- **拖拽与抛掷**：甩得越用力飞得越远，撞墙回弹、翻滚，落地压缩回弹后停下
- **说话**：第一次点击自我介绍「我是 XX」，之后从性格台词 / 薛之谦短句 / 日常问候里随机说，不连续重复
- **自定义**：每只角色都能改名、改台词，改完立刻作用到桌面上的那只
- **设置台**：宠物大小、掉落节奏、开机自启、掉落数量、掉落一只 / 随机删除一只 / 全部清空
- **托盘常驻**：关掉窗口不退出，托盘图标可重新打开设置台

## 目录结构

```
index.html            入口
styles.css            全部样式
src/
  main.js             启动、窗口分工（surface=app / overlay）
  config.js           尺寸、重力、掉落节奏等参数
  stage.js            Canvas 舞台、粒子、阴影
  pet.js              宠物实体：状态机、物理、抛掷
  spawner.js          掉落调度、权重抽取、落点采样
  ui.js               拖拽、右键菜单、台词气泡
  panel.js            设置台界面
  speech.js           台词池
  store.js            台词 / 名字 / 设置的本地存储与跨窗口同步
  assets.js           素材加载
  petdata.js          10 只角色的基础数据
assets/pets/          透明 PNG 素材 + meta.json
electron/main.js      主进程：设置台窗口 + 桌面悬浮层 + 托盘 + 开机自启
electron/preload.js   安全桥接
build/                图标（ico / icns / png）
```

## 开发

```bash
npm install
npm start          # 启动桌面版
npm run web        # 仅网页版，浏览器打开 http://127.0.0.1:8765
```

> 网页版必须通过 http 访问，直接双击 index.html 会因为 ES modules 的 CORS 限制而白屏。

## 打包

```bash
npm run dist       # Windows：安装包 + 免安装 zip → pkg/
npm run dist:mac   # macOS：必须在 Mac 上执行
```

macOS 的打包细节、未签名应用的处理方式见 [苹果版打包说明.md](苹果版打包说明.md)。

## 数据存放

Windows：`%APPDATA%\wanshou-pets`
macOS：`~/Library/Application Support/wanshou-pets`

里面存改名、自定义台词、大小与节奏设置、收集进度。删掉这个目录即恢复出厂状态。

## 素材

10 只角色素材位于 `assets/pets/`，均为 256×256 透明 PNG，脚底对齐在 y=248。替换素材时保持同名同尺寸即可，代码无需改动。
