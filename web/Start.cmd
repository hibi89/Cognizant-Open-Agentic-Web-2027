@echo off
cd /d "%~dp0"
node start.mjs --open
if errorlevel 1 pause
