@echo off
REM Nutriqo v5.0 - start the Python backend (COPT / HiGHS) and open the website.
cd /d "%~dp0"
python -m pip install -q -r backend\requirements.txt
REM open the browser a few seconds later, once the server is up
start "" cmd /c "timeout /t 3 /nobreak >nul & start http://localhost:8000"
python -m uvicorn backend.app:app --port 8000
