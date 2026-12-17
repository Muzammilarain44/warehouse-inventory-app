@echo off
REM Warehouse Asset System - start the React frontend (Windows)
cd /d "%~dp0frontend"
if not exist node_modules (
    echo Installing frontend dependencies - first run only...
    call npm install
)
echo.
echo Frontend starting at http://127.0.0.1:5173  (keep this window open)
echo.
call npm run dev
pause
