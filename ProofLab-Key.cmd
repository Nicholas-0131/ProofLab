@echo off
setlocal
cd /d "%~dp0"
node prooflab\server\key.mjs --set
if errorlevel 1 pause
