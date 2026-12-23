@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
 echo Install Node.js 24 LTS to run the offline demonstration.
 pause
 exit /b 1
)
node serve.mjs --open
if errorlevel 1 pause
