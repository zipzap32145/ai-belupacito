@echo off
setlocal

cd /d "%~dp0"
if not defined PORT set "PORT=8000"
if not defined HOST set "HOST=127.0.0.1"
start "Belupacito server" powershell.exe -NoProfile -ExecutionPolicy Bypass -NoExit -File "%~dp0run-server.ps1"

set "APP_URL=http://127.0.0.1:%PORT%"
echo Waiting for Belupacito to finish starting at %APP_URL%...

for /L %%i in (1,1,30) do (
    curl.exe --silent --fail --max-time 2 "%APP_URL%/api/health" >nul 2>&1
    if not errorlevel 1 (
        echo Belupacito is ready. Opening %APP_URL%/welcome
        start "" "%APP_URL%/welcome"
        echo Keep the server window open while using the app.
        endlocal
        exit /b 0
    )
    timeout /t 1 /nobreak >nul
)

echo Belupacito did not become ready within 30 seconds.
echo Check the "Belupacito server" window for startup errors, then open %APP_URL%/welcome.
endlocal
