@echo off
title SRI ROSHITH TRANSPORT - Production (single port)
cd /d "%~dp0"
if exist "%LOCALAPPDATA%\Temp\opencode\nodeport\node.exe" set "PATH=%LOCALAPPDATA%\Temp\opencode\nodeport;%PATH%"
where node >nul 2>&1 || (echo [ERROR] Node.js 22+ not found. Install from https://nodejs.org then re-run. & pause & exit /b 1)
if not exist "client\node_modules" (echo First run: installing dependencies... & call npm run install:all)
echo Building frontend...
call npm run build || (pause & exit /b 1)
echo Starting server on http://localhost:4000 ...
call npm start
pause
