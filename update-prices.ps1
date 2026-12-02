# Обновить цены на сайте ICKI: собрать каталог Wolt на этом компьютере и отправить на GitHub
# (GitHub сам перевыложит сайт). Wolt не пускает серверы GitHub, поэтому собирает компьютер.
#   .\update-prices.ps1           — обновить; что сегодня уже сделано, пропускает
#   .\update-prices.ps1 -Force    — собрать цены заново, даже если сегодня уже собирали
#   .\update-prices.ps1 -Install  — обновлять каждый день (задача планировщика \alco-agent\prices):
#                                   в 12:00, а при сбое пробовать ещё раз каждый час до 23:00
#   .\update-prices.ps1 -Undo     — убрать ежедневное обновление
param([switch]$Install, [switch]$Undo, [switch]$Force)
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$taskPath = "\alco-agent\"; $taskName = "prices"
$site = "https://tannedkerb.github.io/ICKI/data/catalog.json"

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
    $trigger.Repetition = (New-ScheduledTaskTrigger -Once -At "12:00" -RepetitionInterval (New-TimeSpan -Hours 1) -RepetitionDuration (New-TimeSpan -Hours 11)).Repetition
    $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -RunOnlyIfNetworkAvailable -AllowStartIfOnBatteries `
        -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 55) -MultipleInstances IgnoreNew
    Register-ScheduledTask -TaskPath $taskPath -TaskName $taskName -Action $action -Trigger $trigger -Settings $settings `
        -Description "ICKI: собрать цены Wolt и отправить на сайт, при сбое повторить через час ($root)" -Force | Out-Null
    Write-Host "Цены будут обновляться каждый день в 12:00, при сбое повтор каждый час."
    exit 0
}

Set-Location $root
New-Item -ItemType Directory -Force (Join-Path $root "data") | Out-Null
$log = Join-Path $root "data\prices.log"
$doneSync = Join-Path $root "data\prices.synced"   # день последнего удачного сбора
$doneLive = Join-Path $root "data\prices.live"     # день, когда сайт точно обновился
$today = Get-Date -Format 'yyyy-MM-dd'
function Write-Log($text) { "$(Get-Date -Format 'HH:mm') $text" | Out-File $log -Append -Encoding utf8 }
function Test-Done($file) { (Test-Path $file) -and ((Get-Content $file -TotalCount 1).Trim() -eq $today) }

if (-not $Force -and (Test-Done $doneSync) -and (Test-Done $doneLive)) { exit 0 }   # сегодня всё уже готово
"=== $(Get-Date -Format 'yyyy-MM-dd HH:mm') ===" | Out-File $log -Append -Encoding utf8
$env:PYTHONIOENCODING = "utf-8"; $env:GIT_TERMINAL_PROMPT = "0"

# 1. собрать цены
if ($Force -or -not (Test-Done $doneSync)) {
    Remove-Item $doneLive -ErrorAction SilentlyContinue
    cmd /c "`".venv\Scripts\python.exe`" -m app.export --sync --no-cocktails >> `"$log`" 2>&1"
    if ($LASTEXITCODE -ne 0) { Write-Log "Сбор цен не удался, повтор через час"; exit 1 }
    $today | Out-File $doneSync -Encoding ascii
}

# 2. отправить на GitHub (только файл с ценами)
$branch = (git rev-parse --abbrev-ref HEAD)
if ($branch -ne "main") { Write-Log "Ветка $branch, не main: не отправляю"; exit 1 }
cmd /c "git diff --quiet HEAD -- site/data/catalog.json || git commit -q -m `"Цены $today`" -- site/data/catalog.json >> `"$log`" 2>&1"
cmd /c "git push -q origin main >> `"$log`" 2>&1"
if ($LASTEXITCODE -ne 0) { Write-Log "Отправить не вышло, повтор через час"; exit 1 }

# 3. проверить, что сайт правда обновился; если публикация упала — перезапустить её
function Get-Stamp($text) { if ($text -match '"updated":(\d+)') { $Matches[1] } }
$local = Get-Stamp (Get-Content "site\data\catalog.json" -TotalCount 1 -Encoding UTF8).Substring(0, 60)
for ($i = 0; $i -lt 8; $i++) {
    Start-Sleep -Seconds 30
    try {
        $live = Get-Stamp (Invoke-WebRequest "$site`?t=$(Get-Random)" -UseBasicParsing -TimeoutSec 60).Content.Substring(0, 60)
        if ($live -eq $local) { $today | Out-File $doneLive -Encoding ascii; Write-Log "Готово, сайт обновлён"; Write-Host "Цены на сайте обновлены. Лог: $log"; exit 0 }
    } catch { }
}
$run = gh run list --workflow update.yml --limit 1 --json databaseId,status,conclusion | ConvertFrom-Json | Select-Object -First 1
if ($run -and $run.status -eq "completed" -and $run.conclusion -ne "success") {
    cmd /c "gh run rerun $($run.databaseId) >> `"$log`" 2>&1"
    Write-Log "Публикация на GitHub упала, запустил ещё раз. Проверю через час"
} else { Write-Log "Сайт ещё не обновился, проверю через час" }
exit 1
