# Остановить бармена: сервер на порту 8000 и туннель Cloudflare этого проекта.
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$conn = Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue
foreach ($c in $conn) { Stop-Process -Id $c.OwningProcess -Force -ErrorAction SilentlyContinue }
Get-Process cloudflared -ErrorAction SilentlyContinue |
    Where-Object { $_.Path -eq (Join-Path $root "tools\cloudflared.exe") } |
    Stop-Process -Force
Write-Host "Остановлено."
