$ErrorActionPreference = "Stop"

$cmd = Get-Command gitleaks -ErrorAction SilentlyContinue
if ($cmd) {
  & $cmd.Source detect --source . --verbose --no-git --config .gitleaks.toml
  exit $LASTEXITCODE
}

$wingetPackageRoot = Join-Path $env:LOCALAPPDATA "Microsoft\WinGet\Packages"
$exe = Get-ChildItem $wingetPackageRoot -Recurse -Filter gitleaks.exe -ErrorAction SilentlyContinue |
  Select-Object -First 1 -ExpandProperty FullName

if (-not $exe) {
  Write-Error "gitleaks executable not found. Install it with: winget install --id Gitleaks.Gitleaks"
}

& $exe detect --source . --verbose --no-git --config .gitleaks.toml
exit $LASTEXITCODE
