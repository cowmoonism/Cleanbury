@echo off
cd /d "%~dp0"
set "PATH=C:\Program Files\nodejs;%PATH%"
node server.cjs --open
if errorlevel 1 pause