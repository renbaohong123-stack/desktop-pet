@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 万兽宠物 · 桌面版启动中…
set ELECTRON_RUN_AS_NODE=
if not exist "node_modules\electron\dist\electron.exe" (
  echo 正在安装依赖，请稍候…
  call npm install
)
start "" "node_modules\electron\dist\electron.exe" .
exit
