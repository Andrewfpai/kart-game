@echo off
title Kart Racer server
cd /d "%~dp0"

rem ---- 1. Node.js is needed to run the server ----
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Node.js is not installed on this PC.
  echo   1. Go to https://nodejs.org and download the "LTS" version.
  echo   2. Install it with the normal settings.
  echo   3. Double-click this file again.
  echo.
  pause
  exit /b
)

rem ---- 2. Internet link for friends: start cpolar in its own window (only if it is installed) ----
set "CPDIR="
for /f "delims=" %%i in ('where cpolar 2^>nul') do if not defined CPDIR set "CPDIR=%%~dpi"
if not defined CPDIR if exist "%ProgramFiles%\cpolar\cpolar.exe" set "CPDIR=%ProgramFiles%\cpolar\"
if defined CPDIR if "%CPDIR:~-1%"=="\" set "CPDIR=%CPDIR:~0,-1%"
if defined CPDIR (
  start "Kart Racer - internet link for friends (keep open while playing)" /d "%CPDIR%" cmd /k cpolar.exe http 8080
) else (
  echo   cpolar is not installed, so only this PC and the same Wi-Fi can join.
)

rem ---- 3. The game server ----
set OPEN_BROWSER=1
node server.js
pause
