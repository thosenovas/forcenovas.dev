param(
	[ValidateRange(1, 65535)]
	[int]$Port = 5173,

	[switch]$NoBrowser
)

$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location -LiteralPath $Root
$Url = "http://localhost:$Port"

function Fail([string]$Message) {
	Write-Host ""
	Write-Host "ERROR: $Message" -ForegroundColor Red
	Write-Host ""
	exit 1
}

function Test-PortListening([int]$PortToCheck) {
	$properties = [System.Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties()
	foreach ($endpoint in $properties.GetActiveTcpListeners()) {
		if ($endpoint.Port -eq $PortToCheck) { return $true }
	}
	return $false
}

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
	Fail "Node.js was not found in PATH. Install it from https://nodejs.org and reopen the terminal."
}

$pnpm = Get-Command pnpm -ErrorAction SilentlyContinue
$pnpmPrefix = @()
if (-not $pnpm) {
	$corepack = Get-Command corepack -ErrorAction SilentlyContinue
	if ($corepack) {
		$pnpm = $corepack
		$pnpmPrefix = @("pnpm")
		$env:COREPACK_ENABLE_DOWNLOAD_PROMPT = "0"
	} else {
		Fail "pnpm was not found. Install it with 'npm install -g pnpm' (or enable corepack) and reopen the terminal."
	}
}
$pnpmExe = $pnpm.Source

if (Test-PortListening $Port) {
	Fail "Port $Port is already in use. Stop the other process or run this script with -Port <number>."
}

if (-not (Test-Path -LiteralPath (Join-Path $Root "node_modules"))) {
	Write-Host "==> Installing dependencies (pnpm install)..."
	& $pnpmExe @pnpmPrefix install
	if ($LASTEXITCODE -ne 0) { Fail "pnpm install failed (exit code $LASTEXITCODE)." }
}

if (-not (Test-Path -LiteralPath (Join-Path $Root "vendor/dreamland/node_modules"))) {
	Write-Host "==> Installing Dreamland dependencies..."
	& $pnpmExe @pnpmPrefix run install:dreamland
	if ($LASTEXITCODE -ne 0) { Fail "Installing Dreamland dependencies failed (exit code $LASTEXITCODE)." }
}

$browserJob = $null
if (-not $NoBrowser) {
	try {
		$browserJob = Start-Job -ArgumentList $Port -ScriptBlock {
			param($ServerPort)

			while ($true) {
				$properties = [System.Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties()
				$listening = $false
				foreach ($endpoint in $properties.GetActiveTcpListeners()) {
					if ($endpoint.Port -eq $ServerPort) {
						$listening = $true
						break
					}
				}
				if ($listening) { break }
				Start-Sleep -Milliseconds 250
			}

			Start-Sleep -Milliseconds 150
			$url = "http://localhost:$ServerPort"
			if ($env:OS -eq "Windows_NT") {
				Start-Process $url
			} elseif (Get-Command open -ErrorAction SilentlyContinue) {
				& open $url
			} elseif (Get-Command xdg-open -ErrorAction SilentlyContinue) {
				& xdg-open $url
			}
		}
	} catch {
		Write-Host "WARN: Could not start the browser watcher: $($_.Exception.Message)" -ForegroundColor Yellow
	}
}

Write-Host ""
Write-Host "==> Starting dev server: $Url" -ForegroundColor Cyan
Write-Host "    Press Ctrl+C to stop." -ForegroundColor DarkGray
Write-Host ""

$exitCode = 1
try {
	& $pnpmExe @pnpmPrefix dev -- --port $Port --strictPort
	$exitCode = $LASTEXITCODE
} finally {
	if ($browserJob) {
		Stop-Job -Job $browserJob -ErrorAction SilentlyContinue
		Remove-Job -Job $browserJob -Force -ErrorAction SilentlyContinue
	}
}

exit $exitCode
