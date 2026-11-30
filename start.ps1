# Запуск бармена на этом компьютере: туннель Cloudflare (HTTPS для Telegram) + сервер.
# Адрес туннеля меняется при каждом запуске — скрипт сам передаёт новый адрес боту.
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root
$data = Join-Path $root "data"
New-Item -ItemType Directory -Force $data | Out-Null

$python = Join-Path $root ".venv\Scripts\python.exe"
$cf = Join-Path $root "tools\cloudflared.exe"
$tunnelLog = Join-Path $data "tunnel.log"
$tunnelOut = Join-Path $data "tunnel.out.log"
$serverLog = Join-Path $data "server.log"

# Уже запущен? (порт 8000 занят) — второй экземпляр не нужен
if (Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue) {
    Write-Host "Сервер уже работает (порт 8000 занят)."
    exit 0
}

$tunnel = $null
if (Test-Path $cf) {
    Remove-Item $tunnelLog, $tunnelOut -ErrorAction SilentlyContinue
    $tunnel = Start-Process -FilePath $cf -ArgumentList "tunnel", "--no-autoupdate", "--url", "http://localhost:8000" `
        -RedirectStandardError $tunnelLog -RedirectStandardOutput $tunnelOut -WindowStyle Hidden -PassThru
    $url = $null
    for ($i = 0; $i -lt 60 -and -not $url; $i++) {
        Start-Sleep -Seconds 1
        $m = Select-String -Path $tunnelLog -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' -ErrorAction SilentlyContinue |
            Select-Object -First 1
        if ($m) { $url = $m.Matches[0].Value }
    }
    if ($url) {
        $env:PUBLIC_URL = $url
        Write-Host "Публичный адрес: $url"
    } else {
        Write-Host "Туннель не поднялся за минуту: бот будет работать, но без кнопки «Мой бар». Лог: $tunnelLog"
    }
} else {
    Write-Host "Нет tools\cloudflared.exe: бот будет работать без кнопки «Мой бар»."
}

Write-Host "Сервер запущен, лог: $serverLog"
try {
    $env:PYTHONIOENCODING = "utf-8"
    $server = Start-Process -FilePath $python -ArgumentList "main.py" -WorkingDirectory $root `
        -RedirectStandardError $serverLog -RedirectStandardOutput (Join-Path $data "server.out.log") `
        -WindowStyle Hidden -PassThru
    $server.WaitForExit()
} finally {
    if ($tunnel -and -not $tunnel.HasExited) { Stop-Process -Id $tunnel.Id -Force }
}
