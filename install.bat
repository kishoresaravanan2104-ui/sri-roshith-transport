@echo off
title SRI ROSHITH TRANSPORT - Install
cd /d "%~dp0"
if exist "%LOCALAPPDATA%\Temp\opencode\nodeport\node.exe" set "PATH=%LOCALAPPDATA%\Temp\opencode\nodeport;%PATH%"
where node >nul 2>&1 || (echo [ERROR] Node.js 22+ not found. Install from https://nodejs.org then re-run. & pause & exit /b 1)
node -v
call npm run install:all
echo.
echo Installation complete. Run dev.bat to start.
pause
