# Run from PowerShell with .\start.ps1
$ErrorActionPreference = "Stop"
Set-Location -LiteralPath $PSScriptRoot
$python = Join-Path $PSScriptRoot ".venv\Scripts\python.exe"
if (-not (Test-Path -LiteralPath $python)) {
    py -3 -m venv .venv
    if ($LASTEXITCODE) { throw "Python 3.11 or newer is required." }
}
& $python -m pip install --disable-pip-version-check -q -r backend/requirements.txt
if ($LASTEXITCODE) { throw "Backend dependency installation failed." }
Push-Location frontend
try {
    if (-not (Test-Path -LiteralPath node_modules) -or
        (Get-Item package-lock.json).LastWriteTime -gt (Get-Item node_modules).LastWriteTime) {
        npm.cmd ci --no-audit --no-fund
        if ($LASTEXITCODE) { throw "Frontend dependency installation failed." }
    }
    npm.cmd run build
    if ($LASTEXITCODE) { throw "Frontend build failed." }
} finally {
    Pop-Location
}
& $python -m uvicorn backend.main:app --host 127.0.0.1 --port 5173 --no-access-log --no-proxy-headers
