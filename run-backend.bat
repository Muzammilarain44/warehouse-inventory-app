@echo off
REM Warehouse Asset System - start the Flask backend (Windows)
cd /d "%~dp0backend"
if not exist .venv (
    echo Creating Python virtual environment...
    py -m venv .venv || python -m venv .venv
    call .venv\Scripts\activate.bat
    pip install -r requirements.txt
) else (
    call .venv\Scripts\activate.bat
)
echo.
echo Backend starting at http://127.0.0.1:5000  (keep this window open)
echo.
python app.py
pause
