$sdkSource = "C:\Users\ADMIN\Desktop\QBH\fluxlog-sdk\packages\browser\dist\monitor.global.js"
$sdkDest = "C:\Users\ADMIN\Desktop\QBH\fluxlog-portalin\public\sdk\monitor.global.js"

if (Test-Path $sdkSource) {
    New-Item -ItemType Directory -Force (Split-Path $sdkDest -Parent) | Out-Null
    Copy-Item -Path $sdkSource -Destination $sdkDest -Force
    Write-Host "Sync successful: SDK bundle copied to $sdkDest" -ForegroundColor Green
} else {
    Write-Warning "Source SDK file not found at $sdkSource. Make sure fluxlog-sdk is built."
}
