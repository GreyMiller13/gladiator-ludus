@echo off
rem Открыть игру в сборке Firefox (Playwright) для кросс-браузерных проверок.
rem Браузер лежит в кэше Playwright и в систему не прописывается.
rem Профиль сохраняется между запусками, сохранения игры не теряются.
setlocal
cd /d "%~dp0.."

rem поднять локальный сервер, если порт 8765 ещё не слушается
netstat -ano | findstr /C:":8765 " | findstr /C:"LISTENING" >nul
if errorlevel 1 (
  start "ludus-server" /min cmd /c "npx http-server -p 8765 -c-1"
  rem пауза без timeout: в PATH из Git Bash он перехватывается GNU-версией
  ping -n 3 127.0.0.1 >nul
)

start "" "%LOCALAPPDATA%\ms-playwright\firefox-1555\firefox\firefox.exe" "http://127.0.0.1:8765/index.html?v=manual-test"
