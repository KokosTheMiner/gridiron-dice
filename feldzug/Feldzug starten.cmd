@echo off
title Feldzug - dieses Fenster beim Spielen offen lassen
set SEITE=http://localhost:8765/feldzug/
powershell -NoProfile -Command "try{$null=Invoke-WebRequest -UseBasicParsing -TimeoutSec 4 $env:SEITE;exit 0}catch{exit 1}"
if %errorlevel%==0 (start "" %SEITE%& exit /b)
echo.
echo   Feldzug laeuft, solange dieses Fenster offen ist.
echo   Zum Beenden einfach schliessen.
echo.
start "" /min powershell -NoProfile -Command "Start-Sleep 2; Start-Process $env:SEITE"
powershell -NoProfile -ExecutionPolicy Bypass -File C:\Claude\tools\serve.ps1
pause
