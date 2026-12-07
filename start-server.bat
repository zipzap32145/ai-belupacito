@echo off
setlocal

cd /d "%~dp0"
if not defined PORT set "PORT=8000"
if not defined HOST set "HOST=127.0.0.1"
start "Belupacito server" powershell.exe -NoProfile -ExecutionPolicy Bypass -NoExit -File "%~dp0run-server.ps1"

echo Belupacito server launch requested at http://127.0.0.1:%PORT%.
echo Keep the server window open and check it for startup errors.
endlocal
