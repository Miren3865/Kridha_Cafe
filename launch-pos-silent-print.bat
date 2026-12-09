@echo off
title Kridha Cafe POS - Silent Thermal Printing Launcher (TVS RP 3200 LITE)
echo =========================================================
echo     KRIDHA CAFE POS - SILENT THERMAL PRINT (USB/LAN)
echo =========================================================
echo.
echo NOTE: For USB printing on TVS RP 3200 LITE, set it as your
echo Windows Default Printer (Settings ^> Bluetooth ^& devices ^> Printers).
echo.

set TARGET_URL=https://kridha-cafe.vercel.app/

echo Launching POS (%TARGET_URL%) with silent thermal printing enabled...
echo (Print dialogs will be completely bypassed!)
echo.

if exist "C:\Program Files\Google\Chrome\Application\chrome.exe" (
    start "" "C:\Program Files\Google\Chrome\Application\chrome.exe" --kiosk-printing --app=%TARGET_URL%
    exit
)

if exist "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe" (
    start "" "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe" --kiosk-printing --app=%TARGET_URL%
    exit
)

if exist "%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe" (
    start "" "%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe" --kiosk-printing --app=%TARGET_URL%
    exit
)

echo Chrome could not be located in standard program paths.
echo Please start Chrome manually with the flag:
echo   chrome.exe --kiosk-printing --app=%TARGET_URL%
pause
