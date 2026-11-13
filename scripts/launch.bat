@echo off
title Trustwire Defense Shield
cd /d "%~dp0\.."

echo ===============================================
echo    TRUSTWIRE - DEEPFAKE ^& SCAM DEFENSE SHIELD
echo ===============================================
echo.
echo [*] Launching Trustwire Server on http://127.0.0.1:8765 ...
echo [*] Opening UI in default browser...
echo.

start http://127.0.0.1:8765

python -m uvicorn backend.app:create_app --factory --host 127.0.0.1 --port 8765
if errorlevel 1 (
    py -3.11 -m uvicorn backend.app:create_app --factory --host 127.0.0.1 --port 8765
)

pause
