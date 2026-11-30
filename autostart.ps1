# Автозапуск бармена при входе в Windows (задача планировщика \alco-agent\server, без прав администратора).
#   .\autostart.ps1        — включить и сразу запустить
#   .\autostart.ps1 -Undo  — остановить и убрать автозапуск
param([switch]$Undo)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$taskPath = "\alco-agent\"
$taskName = "server"

if ($Undo) {
    & (Join-Path $root "stop.ps1")
    Unregister-ScheduledTask -TaskPath $taskPath -TaskName $taskName -Confirm:$false -ErrorAction SilentlyContinue
    Write-Host "Автозапуск убран."
    exit 0
}

# conhost --headless: окно не появляется вовсе
$ps = "$env:WINDIR\System32\WindowsPowerShell\v1.0\powershell.exe"
$arg = "--headless `"$ps`" -NoProfile -ExecutionPolicy Bypass -File `"$(Join-Path $root 'start.ps1')`""
$action = New-ScheduledTaskAction -Execute "$env:WINDIR\System32\conhost.exe" -Argument $arg -WorkingDirectory $root
$trigger = New-ScheduledTaskTrigger -AtLogOn -User "$env:USERDOMAIN\$env:USERNAME"
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
    -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1) -StartWhenAvailable
Register-ScheduledTask -TaskPath $taskPath -TaskName $taskName -Action $action -Trigger $trigger -Settings $settings `
    -Description "Бармен-сомелье: Telegram-бот + веб-страница ($root)" -Force | Out-Null
Start-ScheduledTask -TaskPath $taskPath -TaskName $taskName
Write-Host "Автозапуск включён, сервер запускается (первый старт ~30 с)."
