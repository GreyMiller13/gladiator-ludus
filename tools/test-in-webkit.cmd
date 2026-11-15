@echo off
rem Открыть игру в WebKit (движок Safari, сборка Playwright) для кросс-браузерных проверок.
setlocal
cd /d "%~dp0.."

netstat -ano | findstr /C:":8765 " | findstr /C:"LISTENING" >nul
if errorlevel 1 (
  start "ludus-server" /min cmd /c "npx http-server -p 8765 -c-1"
  rem пауза без timeout: в PATH из Git Bash он перехватывается GNU-версией
  ping -n 3 127.0.0.1 >nul
)

start "" "%LOCALAPPDATA%\ms-playwright\webkit-2370\Playwright.exe" "http://127.0.0.1:8765/index.html?v=manual-test"
