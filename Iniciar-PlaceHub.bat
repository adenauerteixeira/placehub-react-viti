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
if /i "%~1"=="http" goto useHttp
if exist "%LOCALAPPDATA%\PlaceHub\https\server.crt" goto useHttps
if /i "%~1"=="https" (
    echo Certificado ausente. Execute scripts\setup-local-https.ps1 primeiro.
    pause
    exit /b 1
)
:useHttp
set "PLACEHUB_HTTPS="
echo PlaceHub HTTP: http://app.localhost:5174
goto startServer
:useHttps
if not exist "%LOCALAPPDATA%\PlaceHub\https\server.key" (
    echo Chave HTTPS ausente. Verifique a pasta de certificados.
    pause
    exit /b 1
)
set "PLACEHUB_HTTPS=1"
echo PlaceHub HTTPS: porta 5174
:startServer
call npm.cmd run dev -- --host 0.0.0.0 --port 5174
exit /b %errorlevel%
