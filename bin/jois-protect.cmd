@echo off
rem Launcher: runs toolkit\protect\jois-protect.ps1, found from this file's own folder, so it holds no absolute path.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\toolkit\protect\jois-protect.ps1" %*
exit /b %ERRORLEVEL%
