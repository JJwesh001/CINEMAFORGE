@echo off
setlocal
title CINEMAFORGE Local Forge Bridge
cd /d "%~dp0.."
echo Starting CINEMAFORGE local bridge...
echo This bridge connects to ComfyUI at http://127.0.0.1:8188.
echo Start ComfyUI first. Keep this window open while using Local AI Studio.
where py >nul 2>nul
if %errorlevel%==0 (
  py -3 local-forge-bridge\server.py
) else (
  python local-forge-bridge\server.py
)
if errorlevel 1 (
  echo.
  echo Bridge stopped or Python could not start it.
  pause
)
endlocal
