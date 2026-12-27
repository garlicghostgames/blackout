@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 24 LTS to run the local development server.
  pause
  exit /b 1
)
start "" http://127.0.0.1:8791/
node scripts\local-server.mjs
pause
