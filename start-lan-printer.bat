@echo off
title Kridha Cafe POS - TVS RP 3200 LITE Dual Printer Bridge (BILL + KITCHEN)
echo =======================================================================
echo   KRIDHA CAFE POS - TVS RP 3200 LITE DUAL PRINTER BRIDGE
echo   - Customer Bills -> "BILL" Printer
echo   - Kitchen KOT    -> "KITCHEN" Printer
echo =======================================================================
echo.
echo HTTP Bridge listening on port 8080 for Counter PC POS.
echo Auto-detecting Windows printers "BILL" and "KITCHEN"...
echo.
echo Keep this window open while using the POS. Press Ctrl+C to stop.
echo.

node printer-bridge\lan-printer-bridge.cjs
pause
