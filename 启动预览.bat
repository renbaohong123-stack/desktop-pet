@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 万兽宠物 · 本地预览
echo 打开浏览器访问 http://127.0.0.1:8765
start "" http://127.0.0.1:8765
python -m http.server 8765 --bind 127.0.0.1
