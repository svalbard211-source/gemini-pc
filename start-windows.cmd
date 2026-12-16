@echo off
rem Gemini PC - double-click launcher for Windows.
rem Working folder: your Documents folder (found even when OneDrive moves it). To use another one, write it after WORK_DIR=
rem (example: set "WORK_DIR=D:\My documents"). Other options: see "node bin\gemini-pc.js --help".
setlocal
set "WORK_DIR="
rem Real Documents folder, also when OneDrive moves it; otherwise %USERPROFILE%\Documents.
if "%WORK_DIR%"=="" for /f "usebackq delims=" %%D in (`powershell -NoProfile -NonInteractive -Command "[Environment]::GetFolderPath('MyDocuments')" 2^>nul`) do set "WORK_DIR=%%D"
if "%WORK_DIR%"=="" set "WORK_DIR=%USERPROFILE%\Documents"
if not exist "%WORK_DIR%" set "WORK_DIR=%USERPROFILE%\Documents"
if not exist "%WORK_DIR%" set "WORK_DIR=%USERPROFILE%"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Node.js est introuvable. Installez-le depuis https://nodejs.org puis relancez ce fichier.
  echo  Node.js was not found. Install it from https://nodejs.org then run this file again.
  echo.
  start "" "https://nodejs.org"
  pause
  exit /b 1
)

node "%~dp0bin\gemini-pc.js" --dir "%WORK_DIR%" %*
if errorlevel 1 pause
