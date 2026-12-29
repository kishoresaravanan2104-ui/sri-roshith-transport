@echo off
title SRI ROSHITH TRANSPORT - Dev
cd /d "%~dp0"
if exist "%LOCALAPPDATA%\Temp\opencode\nodeport\node.exe" set "PATH=%LOCALAPPDATA%\Temp\opencode\nodeport;%PATH%"
where node >nul 2>&1 || (echo [ERROR] Node.js 22+ not found. Install from https://nodejs.org then re-run. & pause & exit /b 1)
if not exist "client\node_modules" (echo First run: installing dependencies... & call npm run install:all)
echo Starting API on http://localhost:4000 ...
start "SRT API (port 4000)" cmd /k "npm run dev:server"
echo Starting web app on http://localhost:5173 ...
call npm run dev:client
