# Trustwire One-Click PowerShell Launcher
$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot

Write-Host "===============================================" -ForegroundColor Cyan
Write-Host "   TRUSTWIRE - DEEPFAKE & SCAM DEFENSE SHIELD  " -ForegroundColor Cyan
Write-Host "===============================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "[+] Project Root: $ProjectRoot" -ForegroundColor DarkGray

Set-Location $ProjectRoot

# Check Python
$PythonExe = "python"
if (Get-Command "py" -ErrorAction SilentlyContinue) {
    $PythonExe = "py -3.11"
}

Write-Host "[+] Launching Trustwire Server on http://127.0.0.1:8765 ..." -ForegroundColor Green
Write-Host "[+] Serving UI from frontend/dist ..." -ForegroundColor DarkGray
Write-Host ""
Write-Host "Press Ctrl+C to terminate." -ForegroundColor Yellow
Write-Host ""

# Open default browser after brief delay
Start-Process "http://127.0.0.1:8765"

# Run Uvicorn
python -m uvicorn backend.app:create_app --factory --host 127.0.0.1 --port 8765
