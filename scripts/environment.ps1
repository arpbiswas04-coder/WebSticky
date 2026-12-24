# Dot-source from PowerShell to set process-local development paths.
$project = Split-Path -Parent $PSScriptRoot
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path $project '.venv/playwright'
$env:npm_config_cache = Join-Path $project '.venv/npm'
