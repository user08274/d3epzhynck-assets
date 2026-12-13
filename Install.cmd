@echo off
setlocal
set "PS=pwsh.exe"
where pwsh.exe >nul 2>nul
if errorlevel 1 (
 set "PS=powershell.exe"
 if exist "%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\native\powershell\pwsh.exe" set "PS=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\native\powershell\pwsh.exe"
)
"%PS%" -NoProfile -File "%~dp0tools\install.ps1"
if errorlevel 1 (echo Setup failed. & pause & exit /b 1)
echo Setup complete.
if not "%~1"=="--test" pause
