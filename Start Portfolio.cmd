@echo off
title Three.js Portfolio
cd /d "%~dp0"
if not exist "node_modules\vite\bin\vite.js" (
  call npm ci --no-fund --no-audit
  if errorlevel 1 goto failed
)
call npm run dev -- --open
if errorlevel 1 goto failed
exit /b 0
:failed
echo.
echo The portfolio could not start. Check that Node.js is installed.
pause
exit /b 1
