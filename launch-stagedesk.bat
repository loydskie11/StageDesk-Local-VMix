@echo off
title StageDesk — Local LED Wall Switcher
cd /d "%~dp0"
if not exist "dist\index.html" (
  echo Building StageDesk renderer for first launch...
  call npm run build:renderer
)
if not exist "dist-electron\main.cjs" (
  echo Building StageDesk Electron main process...
  call npm run build:electron
)
if not exist "node_modules\electron\dist\electron.exe" (
  echo Electron runtime missing — run npm install or contact setup script.
  pause
  exit /b 1
)
start "" "node_modules\electron\dist\electron.exe" .
