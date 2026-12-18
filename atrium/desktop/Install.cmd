@echo off
setlocal
cd /d "%~dp0"
set "DEST=%LOCALAPPDATA%\Programs\AtriumDesktop"
if exist "%DEST%" (
 echo An AtriumDesktop folder already exists. No files changed.
 pause
 exit /b 1
)
if not exist "client\data\catalog.json" goto fail
if not exist "projects\denzinger-main\dist\index.html" goto fail
if not exist "Atrium.exe" goto fail
echo Installing Atrium Desktop for the current user.
robocopy "." "%DEST%" /E /R:1 /W:1 /NFL /NDL /NP /XF Install.cmd
if errorlevel 8 goto fail
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; $s=New-Object -ComObject WScript.Shell; $l=$s.CreateShortcut((Join-Path ([Environment]::GetFolderPath('DesktopDirectory')) 'Atrium Desktop.lnk')); $l.TargetPath=Join-Path $env:DEST 'Atrium.exe'; $l.WorkingDirectory=$env:DEST; $l.Save()"
if errorlevel 1 goto fail
start "" "%DEST%\Atrium.exe"
exit /b 0
:fail
echo Setup incomplete. Check that you extracted the full ZIP. You can run Atrium.exe directly.
pause
exit /b 1
