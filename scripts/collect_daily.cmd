@echo off
rem Daily price pull, run by Windows Task Scheduler at 18:30 IST. Output is appended to backend\data\collector.log.
rem data.gov.in sometimes rate-limits (HTTP 429), so a failed pull is retried twice, 10 minutes apart.
setlocal EnableDelayedExpansion
cd /d "%~dp0..\backend"
for /l %%i in (1,1,3) do (
  echo [!date! !time!] datagov pull, try %%i>> "data\collector.log"
  "C:\Users\harsh\.venvs\mandi-salah\Scripts\python.exe" -m app.collectors.run datagov >> "data\collector.log" 2>&1 && exit /b 0
  if %%i lss 3 ping -n 601 127.0.0.1 > nul
)
exit /b 1
