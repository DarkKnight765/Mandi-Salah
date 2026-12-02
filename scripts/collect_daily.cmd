@echo off
rem Daily price pull, run by Windows Task Scheduler at 18:30 IST. Output is appended to backend\data\collector.log.
cd /d "%~dp0..\backend"
"C:\Users\harsh\.venvs\mandi-salah\Scripts\python.exe" -m app.collectors.run datagov >> "data\collector.log" 2>&1
