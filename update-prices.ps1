# Обновить цены на сайте ICKI: собрать каталог Wolt на этом компьютере и отправить на GitHub
# (GitHub сам перевыложит сайт). Wolt не пускает серверы GitHub, поэтому собирает компьютер.
#   .\update-prices.ps1           — обновить сейчас (~6 минут)
#   .\update-prices.ps1 -Install  — обновлять каждый день (задача планировщика \alco-agent\prices;
#                                   если компьютер был выключен — при следующем включении)
#   .\update-prices.ps1 -Undo     — убрать ежедневное обновление
param([switch]$Install, [switch]$Undo)
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$taskPath = "\alco-agent\"; $taskName = "prices"

if ($Undo) {
    Unregister-ScheduledTask -TaskPath $taskPath -TaskName $taskName -Confirm:$false -ErrorAction SilentlyContinue
    Write-Host "Ежедневное обновление цен убрано."
    exit 0
}
if ($Install) {
    $ps = "$env:WINDIR\System32\WindowsPowerShell\v1.0\powershell.exe"
    $arg = "--headless `"$ps`" -NoProfile -ExecutionPolicy Bypass -File `"$(Join-Path $root 'update-prices.ps1')`""
    $action = New-ScheduledTaskAction -Execute "$env:WINDIR\System32\conhost.exe" -Argument $arg -WorkingDirectory $root
    $trigger = New-ScheduledTaskTrigger -Daily -At "12:00"
    $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -RunOnlyIfNetworkAvailable -AllowStartIfOnBatteries `
        -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Hours 1)
    Register-ScheduledTask -TaskPath $taskPath -TaskName $taskName -Action $action -Trigger $trigger -Settings $settings `
        -Description "ICKI: собрать цены Wolt и отправить на сайт ($root)" -Force | Out-Null
    Write-Host "Цены будут обновляться каждый день в 12:00 (или при включении компьютера, если он был выключен)."
    exit 0
}

Set-Location $root
New-Item -ItemType Directory -Force (Join-Path $root "data") | Out-Null
$log = Join-Path $root "data\prices.log"
"=== $(Get-Date -Format 'yyyy-MM-dd HH:mm') ===" | Out-File $log -Append -Encoding utf8
$env:PYTHONIOENCODING = "utf-8"
cmd /c "`".venv\Scripts\python.exe`" -m app.export --sync --no-cocktails >> `"$log`" 2>&1"
if ($LASTEXITCODE -ne 0) { "Сбор цен не удался" | Out-File $log -Append -Encoding utf8; exit 1 }
cmd /c "git add site/data/catalog.json && git diff --cached --quiet || (git commit -q -m `"Цены $(Get-Date -Format 'yyyy-MM-dd')`" && git push -q origin main) >> `"$log`" 2>&1"
"Готово" | Out-File $log -Append -Encoding utf8
Write-Host "Цены обновлены и отправлены на сайт. Лог: $log"
