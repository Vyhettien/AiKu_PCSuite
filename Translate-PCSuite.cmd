@echo off
rem Encoding: UTF-8 without a BOM (a BOM would break the first line). chcp 65001 makes cmd read the lines below
rem as UTF-8, so keep everything above it ASCII.
chcp 65001 >nul
rem AiKu_PCSuite launcher: the UI (admin check + menu) runs here in cmd; the core work
rem (backup, build, install, restore) is done by Translate-PCSuite.ps1 (next to this file) in this same window.
rem The direct shortcuts are in script.
rem   Double-click         -> menu
rem   With arguments       -> passed straight to the core, e.g.  Translate-PCSuite.cmd -Language vi_VN
rem Arguments are never placed inside a parenthesized block: a quoted path such as "C:\Program Files (x86)\pcsuite"
rem would otherwise close the block early.
setlocal
title AiKu_PCSuite - Language Switcher
cd /d "%~dp0"

rem ---------- always run as administrator ----------
rem fltmc only succeeds in an elevated prompt. If not elevated, reopen this file with UAC and close this window.
rem The script path and arguments travel through environment variables, so quotes, spaces and apostrophes survive.
rem The signed-in user's AppData goes first: UAC may open the new window under another admin account.
fltmc >nul 2>&1
if not errorlevel 1 goto :elevated
echo Asking for administrator rights...
set "AIKU_SELF=%~f0"
set "AIKU_ARGS=%*"
powershell.exe -NoProfile -Command "$q=[char]34; $a='/c '+$q+$q+$env:AIKU_SELF+$q+' -UserAppData '+$q+$env:APPDATA+$q+' '+$env:AIKU_ARGS+$q; Start-Process -FilePath $env:ComSpec -ArgumentList $a -Verb RunAs" >nul 2>&1
if errorlevel 1 (
  echo Administrator permission was not granted.
  pause
)
exit /b

:elevated
rem ---------- take the forwarded AppData off the front of the arguments ----------
rem "shift /1" keeps %0, so %~dp0 still names this folder.
set "USERDATA="
set "ARGS=%*"
if /i not "%~1"=="-UserAppData" goto :args_ready
set "USERDATA=%~2"
shift /1
shift /1
set "ARGS="
:collect
if "%~1"=="" goto :args_ready
set "ARGS=%ARGS% %1"
shift /1
goto :collect
:args_ready

set "CORE=powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Translate-PCSuite.ps1" -NoPause"
if defined USERDATA set "CORE=%CORE% -UserAppData "%USERDATA%""

rem ---------- arguments given: skip the menu ----------
if not defined ARGS goto :menu
%CORE% %ARGS%
goto :done

rem ---------- menu ----------
:menu
cls
echo ========================================
echo   AiKu_PCSuite - Language Switcher
echo ========================================
echo   [1] Tiếng Việt
echo   [2] English
echo   [3] Restore original (Chinese)
echo   [Q] Quit
echo ----------------------------------------
choice /c 123Q /n /m "Press key [1 / 2 / 3 / Q]: "
if errorlevel 4 exit /b 0
if errorlevel 3 ( %CORE% -Restore & goto :done )
if errorlevel 2 ( %CORE% -Language en_US & goto :done )
if errorlevel 1 ( %CORE% -Language vi_VN & goto :done )
goto :menu

:done
set "RC=%ERRORLEVEL%"
echo.
if "%RC%"=="0" (echo Finished.) else (echo Finished with errors - see the messages above)
pause
exit /b %RC%
