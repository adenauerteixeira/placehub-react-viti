@echo off
setlocal
cd /d "%~dp0"
where npm.cmd >nul 2>&1 || (
    echo npm nao encontrado no PATH.
    pause
    exit /b 1
)
if not exist "package.json" (
    echo package.json nao encontrado.
    pause
    exit /b 1
)
if not exist "node_modules\.bin\vite.cmd" (
    echo Dependencias ausentes. Execute npm ci nesta pasta.
    pause
    exit /b 1
)
powershell.exe -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 5174 -State Listen -ErrorAction SilentlyContinue) { exit 1 }; exit 0"
if errorlevel 1 (
    echo A porta 5174 ja esta em uso. Verifique o servidor existente.
    pause
    exit /b 1
)
echo PlaceHub: http://app.localhost:5174
call npm.cmd run dev -- --host 0.0.0.0 --port 5174
exit /b %errorlevel%
