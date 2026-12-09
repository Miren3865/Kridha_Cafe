@echo off
title Kridha Cafe POS - Dual Printer Service (BILL + KITCHEN)
powershell -NoProfile -ExecutionPolicy Bypass -Command "$code = [System.IO.File]::ReadAllText('%~f0', [System.Text.Encoding]::UTF8) -replace '(?ms)^.*?^#:PS_START\r?\n',''; Invoke-Expression $code"
pause
exit /b
#:PS_START

$ErrorActionPreference = 'Stop'

# Win32 Raw Spooler Fallback (works for any installed Windows printer: LAN, WSD, or USB)
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class KridhaRawPrinter {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Ansi)]
  public class DOCINFOA {
    [MarshalAs(UnmanagedType.LPStr)] public string pDocName;
    [MarshalAs(UnmanagedType.LPStr)] public string pOutputFile;
    [MarshalAs(UnmanagedType.LPStr)] public string pDataType;
  }
  [DllImport("winspool.Drv", EntryPoint = "OpenPrinterA", SetLastError = true, CharSet = CharSet.Ansi)]
  public static extern bool OpenPrinter(string szPrinter, out IntPtr hPrinter, IntPtr pd);
  [DllImport("winspool.Drv", EntryPoint = "ClosePrinter", SetLastError = true)]
  public static extern bool ClosePrinter(IntPtr hPrinter);
  [DllImport("winspool.Drv", EntryPoint = "StartDocPrinterA", SetLastError = true, CharSet = CharSet.Ansi)]
  public static extern bool StartDocPrinter(IntPtr hPrinter, int level, [In, MarshalAs(UnmanagedType.LPStruct)] DOCINFOA di);
  [DllImport("winspool.Drv", EntryPoint = "EndDocPrinter", SetLastError = true)]
  public static extern bool EndDocPrinter(IntPtr hPrinter);
  [DllImport("winspool.Drv", EntryPoint = "StartPagePrinter", SetLastError = true)]
  public static extern bool StartPagePrinter(IntPtr hPrinter);
  [DllImport("winspool.Drv", EntryPoint = "EndPagePrinter", SetLastError = true)]
  public static extern bool EndPagePrinter(IntPtr hPrinter);
  [DllImport("winspool.Drv", EntryPoint = "WritePrinter", SetLastError = true)]
  public static extern bool WritePrinter(IntPtr hPrinter, IntPtr pBytes, int dwCount, out int dwWritten);

  public static void SendBytes(string printerName, byte[] bytes) {
    IntPtr hPrinter = IntPtr.Zero;
    DOCINFOA di = new DOCINFOA();
    di.pDocName = "Kridha Cafe POS";
    di.pDataType = "RAW";
    if (!OpenPrinter(printerName, out hPrinter, IntPtr.Zero)) {
      throw new Exception("OpenPrinter failed for '" + printerName + "' (Win32 Error " + Marshal.GetLastWin32Error() + ")");
    }
    try {
      if (!StartDocPrinter(hPrinter, 1, di)) throw new Exception("StartDocPrinter failed");
      if (!StartPagePrinter(hPrinter)) throw new Exception("StartPagePrinter failed");
      IntPtr pUnmanagedBytes = Marshal.AllocCoTaskMem(bytes.Length);
      try {
        Marshal.Copy(bytes, 0, pUnmanagedBytes, bytes.Length);
        int written = 0;
        if (!WritePrinter(hPrinter, pUnmanagedBytes, bytes.Length, out written)) {
          throw new Exception("WritePrinter failed");
        }
      } finally {
        Marshal.FreeCoTaskMem(pUnmanagedBytes);
        EndPagePrinter(hPrinter);
      }
      EndDocPrinter(hPrinter);
    } finally {
      ClosePrinter(hPrinter);
    }
  }
}
"@

$LINE_WIDTH = 48
$PrinterCache = @{}

function Sanitize-Ascii([string]$text) {
  if ([string]::IsNullOrEmpty($text)) { return '' }
  $t = $text.Replace([string][char]0x20B9, 'Rs.')
  return [System.Text.RegularExpressions.Regex]::Replace($t, '[^\x20-\x7E\n]', ' ')
}

function Pad-Line([string]$left, [string]$right, [int]$width = 48) {
  $l = Sanitize-Ascii $left
  $r = Sanitize-Ascii $right
  $spaces = [Math]::Max(1, $width - $l.Length - $r.Length)
  return $l + (' ' * $spaces) + $r + "`n"
}

function Format-BillRow([string]$name, $qty, $rate, $amt) {
  $qStr = ([string]$qty).PadLeft(3, ' ')
  $rStr = ([string]$rate).PadLeft(6, ' ')
  $aStr = ([string]$amt).PadLeft(7, ' ')
  $rightCols = "$qStr $rStr $aStr"
  $maxName = $LINE_WIDTH - $rightCols.Length - 1
  $clean = Sanitize-Ascii $name
  if ($clean.Length -le $maxName) {
    return $clean.PadRight($maxName + 1, ' ') + $rightCols + "`n"
  }
  $first = $clean.Substring(0, $maxName)
  $rest = $clean.Substring($maxName)
  return $first.PadRight($maxName + 1, ' ') + $rightCols + "`n" + $rest + "`n"
}

function Add-Bytes([System.Collections.Generic.List[byte]]$list, [byte[]]$bytes) {
  $list.AddRange($bytes)
}

function Add-Text([System.Collections.Generic.List[byte]]$list, [string]$text) {
  $clean = Sanitize-Ascii $text
  $list.AddRange([System.Text.Encoding]::ASCII.GetBytes($clean))
}

$CMD_INIT         = [byte[]]@(0x1B, 0x40)
$CMD_LEFT         = [byte[]]@(0x1B, 0x61, 0x00)
$CMD_CENTER       = [byte[]]@(0x1B, 0x61, 0x01)
$CMD_NORMAL       = [byte[]]@(0x1D, 0x21, 0x00)
$CMD_DOUBLE_H     = [byte[]]@(0x1D, 0x21, 0x01)
$CMD_DOUBLE       = [byte[]]@(0x1D, 0x21, 0x11)
$CMD_BOLD_ON      = [byte[]]@(0x1B, 0x45, 0x01)
$CMD_BOLD_OFF     = [byte[]]@(0x1B, 0x45, 0x00)
$CMD_INVERT_ON    = [byte[]]@(0x1D, 0x42, 0x01)
$CMD_INVERT_OFF   = [byte[]]@(0x1D, 0x42, 0x00)
$CMD_FEED_3       = [byte[]]@(0x1B, 0x64, 0x03)
$CMD_FULL_CUT     = [byte[]]@(0x1D, 0x56, 0x00)
$CMD_DRAWER_RJ11  = [byte[]]@(0x1B, 0x70, 0x00, 0x19, 0xFA)

function Build-KotBytes($data) {
  $b = New-Object 'System.Collections.Generic.List[byte]'
  $brandName = if ($data.brand -eq 'KUNAFA') { 'KUNAFA DESSERTS' } else { 'JB PAVILION & CAFE' }
  $tableName = if ($data.tableName) { ([string]$data.tableName).ToUpper() } else { 'TAKEAWAY' }
  $custName = if ($data.customerName) { ([string]$data.customerName).Trim() } else { 'Guest' }
  $dateStr = if ($data.date) { [string]$data.date } else { (Get-Date).ToString('dd MMM yyyy') }
  $timeStr = if ($data.time) { [string]$data.time } else { (Get-Date).ToString('hh:mm tt') }
  $notes = if ($data.notes) { ([string]$data.notes).Trim() } else { '' }

  Add-Bytes $b $CMD_INIT
  Add-Bytes $b $CMD_CENTER
  Add-Bytes $b $CMD_DOUBLE
  Add-Bytes $b $CMD_BOLD_ON
  Add-Text $b ($brandName.ToUpper() + "`n")
  Add-Bytes $b $CMD_NORMAL
  Add-Bytes $b $CMD_BOLD_OFF

  Add-Bytes $b $CMD_INVERT_ON
  Add-Bytes $b $CMD_BOLD_ON
  Add-Text $b "  KITCHEN ORDER TICKET (KOT)  `n"
  Add-Bytes $b $CMD_INVERT_OFF
  Add-Bytes $b $CMD_BOLD_OFF

  Add-Bytes $b $CMD_LEFT
  Add-Text $b (('=' * 48) + "`n")

  Add-Bytes $b $CMD_CENTER
  Add-Bytes $b $CMD_DOUBLE
  Add-Bytes $b $CMD_BOLD_ON
  Add-Text $b "$tableName`n"
  Add-Bytes $b $CMD_NORMAL
  Add-Bytes $b $CMD_BOLD_OFF

  Add-Bytes $b $CMD_LEFT
  Add-Text $b (Pad-Line "Date: $dateStr" "Time: $timeStr")
  Add-Text $b "Name: $custName`n"
  if ($data.orderNumber) { Add-Text $b "Order: $($data.orderNumber)`n" }
  Add-Text $b (('-' * 48) + "`n")

  Add-Bytes $b $CMD_BOLD_ON
  Add-Text $b (Pad-Line 'ITEM' 'QTY')
  Add-Bytes $b $CMD_BOLD_OFF
  Add-Text $b (('-' * 48) + "`n")

  $totalQty = 0
  $items = @($data.items)
  foreach ($item in $items) {
    $qty = if ($item.quantity) { [int]$item.quantity } else { 1 }
    $totalQty += $qty
    $name = if ($item.name) { [string]$item.name } else { 'Item' }
    Add-Bytes $b $CMD_DOUBLE_H
    Add-Bytes $b $CMD_BOLD_ON
    Add-Text $b (Pad-Line $name "x $qty")
    Add-Bytes $b $CMD_NORMAL
    Add-Bytes $b $CMD_BOLD_OFF
    if ($item.notes) {
      Add-Text $b "  * Note: $($item.notes)`n"
    }
  }

  Add-Text $b (('-' * 48) + "`n")
  Add-Bytes $b $CMD_BOLD_ON
  Add-Text $b (Pad-Line "Total Items: $($items.Count)" "Total Qty: $totalQty")
  Add-Bytes $b $CMD_BOLD_OFF
  Add-Text $b (('=' * 48) + "`n")

  if ($notes) {
    Add-Bytes $b $CMD_BOLD_ON
    Add-Text $b "*** SPECIAL INSTRUCTIONS ***`n"
    Add-Bytes $b $CMD_DOUBLE_H
    Add-Text $b "$notes`n"
    Add-Bytes $b $CMD_NORMAL
    Add-Bytes $b $CMD_BOLD_OFF
    Add-Text $b (('-' * 48) + "`n")
  }

  Add-Bytes $b $CMD_CENTER
  Add-Bytes $b $CMD_BOLD_ON
  Add-Text $b "*** KITCHEN COPY ***`n"
  Add-Bytes $b $CMD_BOLD_OFF
  Add-Text $b "Printed: $dateStr $timeStr`n"
  Add-Bytes $b $CMD_FEED_3
  Add-Bytes $b $CMD_FULL_CUT

  return $b.ToArray()
}

function Build-BillBytes($data) {
  $b = New-Object 'System.Collections.Generic.List[byte]'
  $cafeTitle = if ($data.cafeName) { [string]$data.cafeName } elseif ($data.brand -eq 'KUNAFA') { 'KUNAFA DESSERTS' } else { 'JB PAVILION & CAFE' }
  $tableName = if ($data.tableName) { ([string]$data.tableName).ToUpper() } else { 'TAKEAWAY' }
  $custName = if ($data.customerName) { ([string]$data.customerName).Trim() } else { 'Guest' }
  $dateStr = if ($data.date) { [string]$data.date } else { (Get-Date).ToString('dd MMM yyyy') }
  $timeStr = if ($data.time) { [string]$data.time } else { (Get-Date).ToString('hh:mm tt') }
  $payStr = if ($data.paymentMethod) { ([string]$data.paymentMethod).ToUpper() } else { 'CASH' }
  $billStr = if ($data.orderNumber) { "Bill: $($data.orderNumber)" } else { '' }

  Add-Bytes $b $CMD_INIT
  Add-Bytes $b $CMD_CENTER
  Add-Bytes $b $CMD_DOUBLE
  Add-Bytes $b $CMD_BOLD_ON
  Add-Text $b ($cafeTitle.ToUpper() + "`n")
  Add-Bytes $b $CMD_NORMAL
  Add-Bytes $b $CMD_BOLD_OFF
  Add-Text $b "CUSTOMER BILL / RECEIPT`n"
  Add-Text $b (('=' * 48) + "`n")

  Add-Bytes $b $CMD_LEFT
  Add-Text $b (Pad-Line "Table: $tableName" $billStr)
  Add-Text $b (Pad-Line "Date: $dateStr" "Time: $timeStr")
  Add-Text $b (Pad-Line "Cust: $custName" "Pay: $payStr")
  Add-Text $b (('-' * 48) + "`n")

  Add-Bytes $b $CMD_BOLD_ON
  Add-Text $b (Format-BillRow 'ITEM' 'QTY' 'RATE' 'AMT')
  Add-Bytes $b $CMD_BOLD_OFF
  Add-Text $b (('-' * 48) + "`n")

  $computedSub = 0
  $totalQty = 0
  $items = @($data.items)
  foreach ($item in $items) {
    $qty = if ($item.quantity) { [int]$item.quantity } else { 1 }
    $rate = if ($item.price) { [double]$item.price } else { 0 }
    $amt = [Math]::Round($qty * $rate)
    $computedSub += $amt
    $totalQty += $qty
    $name = if ($item.name) { [string]$item.name } else { 'Item' }
    Add-Text $b (Format-BillRow $name $qty $rate $amt)
  }

  $subtotal = if ($null -ne $data.subtotal) { $data.subtotal } else { $computedSub }
  $tax = if ($null -ne $data.tax) { $data.tax } else { 0 }
  $total = if ($null -ne $data.total) { $data.total } else { $subtotal + $tax }

  Add-Text $b (('-' * 48) + "`n")
  Add-Text $b (Pad-Line "Items: $($items.Count) (Qty: $totalQty)" "Subtotal: Rs.$subtotal")
  if ($tax -gt 0) { Add-Text $b (Pad-Line 'Tax' "Rs.$tax") }
  Add-Text $b (('=' * 48) + "`n")

  Add-Bytes $b $CMD_DOUBLE
  Add-Bytes $b $CMD_BOLD_ON
  Add-Text $b (Pad-Line 'TOTAL' "Rs.$total" 24)
  Add-Bytes $b $CMD_NORMAL
  Add-Bytes $b $CMD_BOLD_OFF
  Add-Text $b (('=' * 48) + "`n")

  if ($data.taxConfig) {
    Add-Bytes $b $CMD_CENTER
    Add-Text $b "$($data.taxConfig)`n"
  }

  Add-Bytes $b $CMD_CENTER
  Add-Bytes $b $CMD_BOLD_ON
  Add-Text $b "THANK YOU! VISIT AGAIN`n"
  Add-Bytes $b $CMD_BOLD_OFF
  Add-Text $b "Printed: $dateStr $timeStr`n"
  Add-Bytes $b $CMD_FEED_3
  Add-Bytes $b $CMD_FULL_CUT

  if ($data.openCashDrawer -eq $true) {
    Add-Bytes $b $CMD_DRAWER_RJ11
  }

  return $b.ToArray()
}

function Resolve-PrinterTarget([string]$printerName) {
  $key = $printerName.Trim().ToLower()
  if ($PrinterCache.ContainsKey($key)) { return $PrinterCache[$key] }

  $result = @{ name = $printerName.Trim(); ip = ''; port = 9100 }
  try {
    $printer = Get-Printer -Name $printerName.Trim() -ErrorAction SilentlyContinue
    if ($printer) {
      $result.name = $printer.Name
      $portObj = Get-PrinterPort -Name $printer.PortName -ErrorAction SilentlyContinue
      if ($portObj -and $portObj.PrinterHostAddress) {
        $result.ip = [string]$portObj.PrinterHostAddress
        if ($portObj.PortNumber) { $result.port = [int]$portObj.PortNumber }
      }
    }
  } catch {}
  $PrinterCache[$key] = $result
  return $result
}

function Send-RawToPrinter([string]$printerName, [byte[]]$bytes) {
  $target = Resolve-PrinterTarget $printerName
  if ($target.ip) {
    $client = New-Object System.Net.Sockets.TcpClient
    try {
      $ar = $client.BeginConnect($target.ip, $target.port, $null, $null)
      if (-not $ar.AsyncWaitHandle.WaitOne(4000, $false)) {
        throw "TCP timeout connecting to $($target.ip):$($target.port)"
      }
      $client.EndConnect($ar)
      $stream = $client.GetStream()
      $stream.Write($bytes, 0, $bytes.Length)
      $stream.Flush()
      return "$($target.name) ($($target.ip):$($target.port))"
    } finally {
      $client.Close()
    }
  } else {
    [KridhaRawPrinter]::SendBytes($target.name, $bytes)
    return "$($target.name) (Windows Spooler)"
  }
}

function Write-JsonResponse($res, [int]$statusCode, $obj) {
  $res.StatusCode = $statusCode
  $res.ContentType = 'application/json'
  $json = ($obj | ConvertTo-Json -Compress -Depth 6)
  $buf = [System.Text.Encoding]::UTF8.GetBytes($json)
  $res.ContentLength64 = $buf.Length
  $res.OutputStream.Write($buf, 0, $buf.Length)
  $res.OutputStream.Close()
}

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add('http://localhost:8080/')
$listener.Start()

Write-Host '===============================================================' -ForegroundColor Cyan
Write-Host '  KRIDHA CAFE POS - DUAL PRINTER SERVICE (TVS RP 3200 LITE)' -ForegroundColor Yellow
Write-Host '  BILL Printer -> Customer Receipts | KITCHEN Printer -> KOT' -ForegroundColor White
Write-Host '===============================================================' -ForegroundColor Cyan
Write-Host '[Listening] http://localhost:8080/' -ForegroundColor Green

try {
  $installed = Get-Printer -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Name
  Write-Host "[Windows Printers] $($installed -join ', ')"
} catch {}

Write-Host 'Keep this window open while using https://kridha-cafe.vercel.app/'
Write-Host ''

while ($listener.IsListening) {
  $ctx = $listener.GetContext()
  $req = $ctx.Request
  $res = $ctx.Response

  $res.Headers.Add('Access-Control-Allow-Origin', '*')
  $res.Headers.Add('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  $res.Headers.Add('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  $res.Headers.Add('Access-Control-Allow-Private-Network', 'true')

  if ($req.HttpMethod -eq 'OPTIONS') {
    $res.StatusCode = 204
    $res.OutputStream.Close()
    continue
  }

  $path = $req.Url.AbsolutePath.TrimEnd('/')
  $bodyText = ''
  if ($req.HasEntityBody) {
    $reader = New-Object System.IO.StreamReader($req.InputStream, $req.ContentEncoding)
    $bodyText = $reader.ReadToEnd()
    $reader.Close()
  }

  $payload = $null
  if ($bodyText) {
    try { $payload = $bodyText | ConvertFrom-Json } catch {}
  }

  try {
    if ($req.HttpMethod -eq 'GET' -and $path -eq '/health') {
      Write-JsonResponse $res 200 @{ status = 'online'; model = 'TVS RP 3200 LITE' }
      continue
    }

    if ($req.HttpMethod -eq 'POST' -and $path -eq '/test-print') {
      $billName = if ($payload -and $payload.billPrinterName) { [string]$payload.billPrinterName } else { 'BILL' }
      $kitchenName = if ($payload -and $payload.kitchenPrinterName) { [string]$payload.kitchenPrinterName } else { 'KITCHEN' }

      $billBytes = Build-BillBytes @{
        orderNumber = '#TEST'
        tableName = 'COUNTER'
        customerName = 'TVS RP 3200 LITE (BILL)'
        paymentMethod = 'cash'
        items = @(
          @{ name = 'BILL Printer OK'; quantity = 1; price = 100 },
          @{ name = '80mm Customer Receipt'; quantity = 1; price = 50 }
        )
        subtotal = 150
        total = 150
      }
      $kotBytes = Build-KotBytes @{
        orderNumber = '#TEST'
        tableName = 'KITCHEN TEST'
        customerName = 'TVS RP 3200 LITE (KITCHEN)'
        items = @(
          @{ name = 'KITCHEN KOT Printer OK'; quantity = 1; notes = '80mm Roll Check' }
        )
        notes = 'Test KOT from Counter PC POS'
      }

      $billTarget = Send-RawToPrinter $billName $billBytes
      $kotTarget = Send-RawToPrinter $kitchenName $kotBytes
      Write-Host "[TEST PRINT] BILL -> $billTarget | KITCHEN -> $kotTarget" -ForegroundColor Green
      Write-JsonResponse $res 200 @{ success = $true; message = "Printed Test Bill ($billTarget) and Test KOT ($kotTarget)!" }
      continue
    }

    if ($req.HttpMethod -eq 'POST' -and $path -eq '/print-kot') {
      $kitchenName = if ($payload -and $payload.kitchenPrinterName) { [string]$payload.kitchenPrinterName } else { 'KITCHEN' }
      $kotData = if ($payload -and $payload.kotData) { $payload.kotData } else { $payload }
      $kotBytes = Build-KotBytes $kotData
      $target = Send-RawToPrinter $kitchenName $kotBytes
      Write-Host "[KOT] Printed on $target" -ForegroundColor Cyan
      Write-JsonResponse $res 200 @{ success = $true; message = "KOT printed on $target" }
      continue
    }

    if ($req.HttpMethod -eq 'POST' -and $path -eq '/print-bill') {
      $billName = if ($payload -and $payload.billPrinterName) { [string]$payload.billPrinterName } else { 'BILL' }
      $billData = if ($payload -and $payload.billData) { $payload.billData } else { $payload }
      $billBytes = Build-BillBytes $billData
      $target = Send-RawToPrinter $billName $billBytes
      Write-Host "[BILL] Printed on $target" -ForegroundColor Yellow
      Write-JsonResponse $res 200 @{ success = $true; message = "Customer Bill printed on $target" }
      continue
    }

    if ($req.HttpMethod -eq 'POST' -and $path -eq '/print-both') {
      $billName = if ($payload -and $payload.billPrinterName) { [string]$payload.billPrinterName } else { 'BILL' }
      $kitchenName = if ($payload -and $payload.kitchenPrinterName) { [string]$payload.kitchenPrinterName } else { 'KITCHEN' }
      $printKot = if ($null -ne $payload.printKot) { [bool]$payload.printKot } else { $true }
      $printBill = if ($null -ne $payload.printBill) { [bool]$payload.printBill } else { $true }

      $msgs = @()
      if ($printKot -and $payload.kotData) {
        $t1 = Send-RawToPrinter $kitchenName (Build-KotBytes $payload.kotData)
        $msgs += "KOT -> $t1"
      }
      if ($printBill -and $payload.billData) {
        $t2 = Send-RawToPrinter $billName (Build-BillBytes $payload.billData)
        $msgs += "BILL -> $t2"
      }
      Write-Host "[PRINT BOTH] $($msgs -join ' | ')" -ForegroundColor Green
      Write-JsonResponse $res 200 @{ success = $true; message = ($msgs -join ' | ') }
      continue
    }

    Write-JsonResponse $res 404 @{ success = $false; error = 'Endpoint not found' }
  } catch {
    Write-Host "[ERROR] $($_.Exception.Message)" -ForegroundColor Red
    Write-JsonResponse $res 500 @{ success = $false; error = $_.Exception.Message }
  }
}
