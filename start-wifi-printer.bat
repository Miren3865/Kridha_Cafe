@echo off
title JB Cafe - TVS RP 3230 Thermal Printer Bridge
echo ===============================================================
echo     JB PAVILION ^& CAFE - TVS RP 3230 THERMAL PRINTER BRIDGE
echo ===============================================================
echo.
echo Connecting to TVS RP 3230 3" Thermal Printer (Port 9100)...
echo HTTP Bridge listening on port 8080 for POS ^& Waiter Mobiles.
echo.
echo Press Ctrl+C anytime to stop.
echo.

node wifi-printer-bridge\wifi-printer-bridge.cjs
pause
