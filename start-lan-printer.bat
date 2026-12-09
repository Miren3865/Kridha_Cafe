@echo off
title Kridha Cafe POS - TVS RP 3200 LITE LAN Printer Bridge
echo ===============================================================
echo     KRIDHA CAFE POS - TVS RP 3200 LITE LAN PRINTER BRIDGE
echo ===============================================================
echo.
echo Connecting to TVS RP 3200 LITE (Ethernet LAN RJ45, Port 9100)...
echo HTTP Bridge listening on port 8080 for Counter PC POS.
echo (For USB connection, use launch-pos-silent-print.bat instead.)
echo.
echo Press Ctrl+C anytime to stop.
echo.

node printer-bridge\lan-printer-bridge.cjs
pause
