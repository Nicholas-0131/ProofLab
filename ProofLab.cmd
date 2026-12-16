@echo off
setlocal
cd /d "%~dp0"
node prooflab\launch.cjs
if errorlevel 1 pause
