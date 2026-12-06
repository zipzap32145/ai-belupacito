$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$projectPythonPath = Join-Path $projectRoot ".venv\Scripts\python.exe"
$pythonPath = if (Test-Path $projectPythonPath) { $projectPythonPath } else { (Get-Command python -ErrorAction Stop).Source }
$hostAddress = if ([string]::IsNullOrWhiteSpace($env:HOST)) { "127.0.0.1" } else { $env:HOST }
$port = if ([string]::IsNullOrWhiteSpace($env:PORT)) { 8000 } else { [int]$env:PORT }

Set-Location $projectRoot
& $pythonPath -m uvicorn backend.main:app --reload --host $hostAddress --port $port