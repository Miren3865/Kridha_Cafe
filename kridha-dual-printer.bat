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

function Format-BillRow([string]$desc, [string]$qt, [string]$rt, [string]$amt) {
  $d = Sanitize-Ascii $desc
  $qStr = ([string]$qt).PadLeft(4, ' ')
  $rStr = ([string]$rt).PadLeft(9, ' ')
  $aStr = ([string]$amt).PadLeft(10, ' ')
  $rightCols = "$qStr$rStr$aStr"
  $maxDesc = $LINE_WIDTH - $rightCols.Length - 1
  if ($d.Length -le $maxDesc) {
    return $d.PadRight($maxDesc + 1, ' ') + $rightCols + "`n"
  }
  $out = $d.Substring(0, $maxDesc) + ' ' + $rightCols + "`n"
  $rest = $d.Substring($maxDesc)
  while ($rest.Length -gt 0) {
    $take = [Math]::Min($maxDesc, $rest.Length)
    $out += $rest.Substring(0, $take) + "`n"
    $rest = $rest.Substring($take)
  }
  return $out
}

function Format-TaxRow([string]$label, [string]$pct, [string]$amt) {
  $l = (Sanitize-Ascii $label).PadRight(25, ' ')
  $p = (Sanitize-Ascii $pct).PadLeft(8, ' ')
  $a = (Sanitize-Ascii $amt).PadLeft($LINE_WIDTH - 33, ' ')
  return "$l$p$a`n"
}

function Get-TokenNo($data) {
  if ($null -ne $data.tokenNumber -and [string]::IsNullOrWhiteSpace([string]$data.tokenNumber) -eq $false) {
    return ([string]$data.tokenNumber).Trim()
  }
  $firstOrder = (([string]$data.orderNumber) -split ',')[0].Trim().TrimStart('#')
  if (-not $firstOrder -or $firstOrder.ToUpper() -eq 'TEST') { return '3' }
  if ($firstOrder -match '^\d{6}(\d+)$') {
    return [string]([int]$matches[1])
  }
  return $firstOrder
}

function Get-BillNo($data) {
  $clean = ([string]$data.orderNumber).Trim().TrimStart('#')
  if (-not $clean) { return '1' }
  if ($clean.ToUpper() -eq 'TEST') { return 'TEST' }
  return $clean
}

function Format-CompactDateTime($dateVal, $timeVal, [bool]$shortYear) {
  $dt = Get-Date
  if ($dateVal -and ([string]$dateVal).Trim() -match '^(\d{4})-(\d{2})-(\d{2})$') {
    $dt = Get-Date -Year ([int]$matches[1]) -Month ([int]$matches[2]) -Day ([int]$matches[3])
  }
  $fmt = if ($shortYear) { 'dd-MMM-yy' } else { 'dd-MMM-yyyy' }
  $datePart = $dt.ToString($fmt, [System.Globalization.CultureInfo]::InvariantCulture)

  $tStr = if ($timeVal) { ([string]$timeVal).Trim() } else { '' }
  if (-not $tStr) {
    $tPart = (Get-Date).ToString('h:mmtt', [System.Globalization.CultureInfo]::InvariantCulture).ToUpper()
  } elseif ($tStr -match '(\d{1,2}):(\d{2})(?::\d{2})?\s*([aApP][mM])?') {
    $hr = [int]$matches[1]
    $mn = $matches[2]
    $ap = if ($matches[3]) { $matches[3].ToUpper() } else {
      $apGuess = if ($hr -ge 12) { 'PM' } else { 'AM' }
      $hr = $hr % 12
      if ($hr -eq 0) { $hr = 12 }
      $apGuess
    }
    $tPart = "${hr}:${mn}${ap}"
  } else {
    $tPart = $tStr.Replace(' ', '').ToUpper()
  }
  return "$datePart / $tPart"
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
  $tokenNo = Get-TokenNo $data
  $dateTimeStr = Format-CompactDateTime $data.date $data.time $false
  $notes = if ($data.notes) { ([string]$data.notes).Trim() } else { '' }

  Add-Bytes $b $CMD_INIT
  Add-Bytes $b $CMD_CENTER
  Add-Bytes $b $CMD_DOUBLE_H
  Add-Bytes $b $CMD_BOLD_ON
  Add-Text $b "Token No : $tokenNo`n"
  Add-Bytes $b $CMD_NORMAL
  Add-Bytes $b $CMD_BOLD_OFF
  Add-Text $b "`n"

  Add-Bytes $b $CMD_LEFT
  Add-Text $b "Date :  $dateTimeStr`n"
  Add-Text $b (('-' * $LINE_WIDTH) + "`n")

  Add-Bytes $b $CMD_BOLD_ON
  Add-Text $b ("QTY       DESCRIPTION`n")
  Add-Bytes $b $CMD_BOLD_OFF
  Add-Text $b (('-' * $LINE_WIDTH) + "`n")

  $items = @($data.items)
  foreach ($item in $items) {
    $qty = if ($item.quantity) { [int]$item.quantity } else { 1 }
    $nameUpper = (Sanitize-Ascii ([string]$item.name)).ToUpper()
    $notePart = if ($item.notes) { ' - ' + (Sanitize-Ascii ([string]$item.notes)).ToUpper() } else { ' -' }
    $label = "$nameUpper$notePart"

    $qtyCol = (" $qty").PadRight(10, ' ')
    Add-Bytes $b $CMD_BOLD_ON
    Add-Text $b $qtyCol
    Add-Bytes $b $CMD_BOLD_OFF

    $maxDesc = $LINE_WIDTH - 10
    if ($label.Length -le $maxDesc) {
      Add-Text $b "$label`n"
    } else {
      Add-Text $b ($label.Substring(0, $maxDesc) + "`n")
      $rest = $label.Substring($maxDesc)
      while ($rest.Length -gt 0) {
        $take = [Math]::Min($maxDesc, $rest.Length)
        Add-Text $b ((' ' * 10) + $rest.Substring(0, $take) + "`n")
        $rest = $rest.Substring($take)
      }
    }
  }

  if ($notes) {
    Add-Bytes $b $CMD_BOLD_ON
    Add-Text $b "* Note: $notes`n"
    Add-Bytes $b $CMD_BOLD_OFF
  }

  Add-Text $b "`n"
  Add-Bytes $b $CMD_CENTER
  Add-Text $b "------------------`n"
  if ($data.isDuplicate -eq $true) {
    Add-Bytes $b $CMD_BOLD_ON
    Add-Text $b "DUPLICATE`n"
    Add-Bytes $b $CMD_BOLD_OFF
  }
  Add-Bytes $b $CMD_FEED_3
  Add-Bytes $b $CMD_FULL_CUT

  return $b.ToArray()
}

function Build-BillBytes($data) {
  $b = New-Object 'System.Collections.Generic.List[byte]'
  $tokenNo = Get-TokenNo $data
  $billNo = Get-BillNo $data
  $dateTimeStr = Format-CompactDateTime $data.date $data.time $true

  $firmName = if ($data.cafeName) { ([string]$data.cafeName).Trim().ToUpper() } else { 'KRIDHA EMPIRE LLP' }
  $addressRaw = if ($data.cafeAddress) { ([string]$data.cafeAddress).Trim() } else { '51/54, Dharmanandan Farm, Dabholi Char Rasta, Ved Road, Surat' }
  $phoneNo = if ($data.cafePhone) { ([string]$data.cafePhone).Trim() } else { '9723442203' }
  $gstNo = if ($data.gstNumber) { ([string]$data.gstNumber).Trim() } else { '24ABCFK6606M1Z7' }

  Add-Bytes $b $CMD_INIT
  Add-Text $b (('-' * $LINE_WIDTH) + "`n")
  Add-Bytes $b $CMD_CENTER
  Add-Bytes $b $CMD_DOUBLE_H
  Add-Bytes $b $CMD_BOLD_ON
  Add-Text $b "Token No : $tokenNo`n"
  Add-Bytes $b $CMD_NORMAL
  Add-Text $b "`n"
  Add-Text $b "$firmName`n"
  Add-Bytes $b $CMD_BOLD_OFF

  if ($addressRaw) {
    $addrLines = [regex]::Replace($addressRaw, 'Farm,\s*', "Farm,`n") -split "`n"
    foreach ($al in $addrLines) {
      $trimAl = $al.Trim()
      if ($trimAl) { Add-Text $b "$trimAl`n" }
    }
  }
  if ($phoneNo) {
    Add-Text $b "Phone No : $phoneNo`n"
  }

  Add-Bytes $b $CMD_LEFT
  Add-Text $b (('-' * $LINE_WIDTH) + "`n")
  if ($gstNo) {
    Add-Text $b "GST NO : $gstNo`n"
    Add-Text $b (('-' * $LINE_WIDTH) + "`n")
  }

  Add-Text $b (Pad-Line "BILL : $billNo" "Date :  $dateTimeStr")
  Add-Text $b (('-' * $LINE_WIDTH) + "`n")

  Add-Bytes $b $CMD_BOLD_ON
  Add-Text $b (Format-BillRow 'DESCRIPTION' 'QT' 'RT.' 'AMT')
  Add-Bytes $b $CMD_BOLD_OFF
  Add-Text $b (('-' * $LINE_WIDTH) + "`n")

  $inclusiveSum = 0.0
  $taxableSum = 0.0
  $items = @($data.items)
  foreach ($item in $items) {
    $qty = if ($item.quantity) { [int]$item.quantity } else { 1 }
    $incPrice = if ($item.price) { [double]$item.price } else { 0.0 }
    $inclusiveSum += ($incPrice * $qty)

    $baseRate = [Math]::Round($incPrice / 1.05, 2)
    $baseAmt = [Math]::Round($baseRate * $qty, 2)
    $taxableSum += $baseAmt

    $nameUpper = (Sanitize-Ascii ([string]$item.name)).ToUpper()
    $rateStr = $baseRate.ToString('0.00', [System.Globalization.CultureInfo]::InvariantCulture)
    $amtStr = ([double]$baseAmt).ToString('0.##', [System.Globalization.CultureInfo]::InvariantCulture)
    Add-Text $b (Format-BillRow $nameUpper ([string]$qty) $rateStr $amtStr)
  }

  $taxableTotal = [Math]::Round($taxableSum, 2)
  $sgst = [Math]::Round($taxableTotal * 0.025, 2)
  $cgst = [Math]::Round($taxableTotal * 0.025, 2)
  $netTotal = if ($null -ne $data.total -and [double]$data.total -gt 0) { [double]$data.total } else { $inclusiveSum }

  $taxableTotalStr = $taxableTotal.ToString('0.00', [System.Globalization.CultureInfo]::InvariantCulture)
  $taxableLabelStr = $taxableTotal.ToString('0.0', [System.Globalization.CultureInfo]::InvariantCulture)
  $sgstStr = $sgst.ToString('0.00', [System.Globalization.CultureInfo]::InvariantCulture)
  $cgstStr = $cgst.ToString('0.00', [System.Globalization.CultureInfo]::InvariantCulture)
  $netTotalStr = $netTotal.ToString('0.00', [System.Globalization.CultureInfo]::InvariantCulture)

  Add-Text $b "`n"
  Add-Bytes $b $CMD_BOLD_ON
  Add-Text $b (Pad-Line 'TOTAL' $taxableTotalStr)
  Add-Bytes $b $CMD_BOLD_OFF
  Add-Text $b (Format-TaxRow "+SGST @ $taxableLabelStr" '2.5%' $sgstStr)
  Add-Text $b (Format-TaxRow "+CGST @ $taxableLabelStr" '2.5%' $cgstStr)
  Add-Text $b (('-' * $LINE_WIDTH) + "`n")

  Add-Bytes $b $CMD_DOUBLE_H
  Add-Bytes $b $CMD_BOLD_ON
  Add-Text $b (Pad-Line 'NET TOTAL' $netTotalStr)
  Add-Bytes $b $CMD_NORMAL
  Add-Bytes $b $CMD_BOLD_OFF
  Add-Text $b (('-' * $LINE_WIDTH) + "`n")

  Add-Bytes $b $CMD_CENTER
  Add-Bytes $b $CMD_BOLD_ON
  Add-Text $b "Thank You...Visit Again`n"
  Add-Bytes $b $CMD_BOLD_OFF
  Add-Text $b (('-' * $LINE_WIDTH) + "`n")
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
        orderNumber = '8286'
        tokenNumber = 3
        cafeName = if ($payload -and $payload.cafeName) { $payload.cafeName } else { 'KRIDHA EMPIRE LLP' }
        cafeAddress = if ($payload -and $payload.cafeAddress) { $payload.cafeAddress } else { '51/54, Dharmanandan Farm, Dabholi Char Rasta, Ved Road, Surat' }
        cafePhone = if ($payload -and $payload.cafePhone) { $payload.cafePhone } else { '9723442203' }
        gstNumber = if ($payload -and $payload.gstNumber) { $payload.gstNumber } else { '24ABCFK6606M1Z7' }
        items = @(
          @{ name = '1 LTR CLEAR PANI BOTTE'; quantity = 2; price = 20 },
          @{ name = 'SP. COLD COFFEE'; quantity = 1; price = 130 },
          @{ name = 'HOT COFFEE'; quantity = 2; price = 50 }
        )
        total = 270
      }
      $kotBytes = Build-KotBytes @{
        orderNumber = '8286'
        tokenNumber = 3
        items = @(
          @{ name = '1 LTR CLEAR PANI BOTTLE'; quantity = 1 }
        )
        isDuplicate = $true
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
