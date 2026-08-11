# Powershell script to build all framework sub-apps

# Ensure we are in the root directory
$rootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $rootDir
Set-Location ..

# Build React
Write-Host "Building React app..." -ForegroundColor Cyan
if (Test-Path "apps/react") {
    Push-Location "apps/react"
    bun install
    bun run build
    Pop-Location
}

# Build Vue
Write-Host "Building Vue app..." -ForegroundColor Cyan
if (Test-Path "apps/vue") {
    Push-Location "apps/vue"
    bun install
    bun run build
    Pop-Location
}

# Build Angular
Write-Host "Building Angular app..." -ForegroundColor Cyan
if (Test-Path "apps/angular") {
    Push-Location "apps/angular"
    npm install
    npm run build
    Pop-Location
}

Write-Host "All apps built successfully." -ForegroundColor Green
