@echo off
rem Запуск бармена (бот + веб-страница) без окна
start "" powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0start.ps1"
echo Barmen zapuskaetsya, bot otvetit cherez ~30 sekund.
timeout /t 4 >nul
