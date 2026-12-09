@echo off
title Kridha Cafe POS - Dual Printer Service (BILL + KITCHEN)
powershell -NoProfile -ExecutionPolicy Bypass -Command "$code = [System.IO.File]::ReadAllText('%~f0', [System.Text.Encoding]::UTF8) -replace '(?ms)^.*?^#:PS_START\r?\n',''; Invoke-Expression $code"
pause
exit /b
#:PS_START

$ErrorActionPreference = 'Stop'

Add-Type -AssemblyName System.Drawing

# Win32 Raw Spooler + 203-DPI Monochrome Raster Converter for TVS RP 3200 LITE
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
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

public class KridhaRasterRenderer {
  public static byte[] BitmapToEscPos(Bitmap bmp, bool openDrawer) {
    int w = bmp.Width;
    int h = bmp.Height;
    int widthBytes = (w + 7) / 8;

    Rectangle rect = new Rectangle(0, 0, w, h);
    BitmapData data = bmp.LockBits(rect, ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
    int stride = Math.Abs(data.Stride);
    byte[] pixels = new byte[stride * h];
    Marshal.Copy(data.Scan0, pixels, 0, pixels.Length);
    bmp.UnlockBits(data);

    byte[] raster = new byte[widthBytes * h];
    for (int y = 0; y < h; y++) {
      int rowSrc = y * stride;
      int rowDst = y * widthBytes;
      for (int x = 0; x < w; x++) {
        int idx = rowSrc + (x * 4);
        int b = pixels[idx];
        int g = pixels[idx + 1];
        int r = pixels[idx + 2];
        int a = pixels[idx + 3];
        if (a > 64 && ((r + g + b) / 3) < 165) {
          raster[rowDst + (x >> 3)] |= (byte)(0x80 >> (x & 7));
        }
      }
    }

    List<byte> cmd = new List<byte>(raster.Length + 32);
    // ESC @ (Reset printer)
    cmd.Add(0x1B); cmd.Add(0x40);
    // GS v 0 m xL xH yL yH (203 DPI normal raster image)
    cmd.Add(0x1D); cmd.Add(0x76); cmd.Add(0x30); cmd.Add(0x00);
    cmd.Add((byte)(widthBytes & 0xFF));
    cmd.Add((byte)((widthBytes >> 8) & 0xFF));
    cmd.Add((byte)(h & 0xFF));
    cmd.Add((byte)((h >> 8) & 0xFF));
    cmd.AddRange(raster);

    // Feed 6 lines past cutter offset so bottom border / DUPLICATE never gets sliced
    cmd.Add(0x1B); cmd.Add(0x64); cmd.Add(0x06);
    // GS V 0 (Full Cut)
    cmd.Add(0x1D); cmd.Add(0x56); cmd.Add(0x00);
    // ESC B n t (Trigger TVS RP 3200 hardware buzzer beep x2)
    cmd.Add(0x1B); cmd.Add(0x42); cmd.Add(0x02); cmd.Add(0x02);

    if (openDrawer) {
      cmd.Add(0x1B); cmd.Add(0x70); cmd.Add(0x00); cmd.Add(0x19); cmd.Add(0xFA);
    }
    return cmd.ToArray();
  }
}
"@

$PAPER_WIDTH_PX = 576
$PrinterCache = @{}

function Sanitize-Ascii([string]$text) {
  if ([string]::IsNullOrEmpty($text)) { return '' }
  $t = $text.Replace([string][char]0x20B9, 'Rs.')
  return [System.Text.RegularExpressions.Regex]::Replace($t, '[^\x20-\x7E\n]', ' ')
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

function Crop-Bitmap([System.Drawing.Bitmap]$src, [int]$height) {
  $h = [Math]::Max(40, [Math]::Min($src.Height, $height))
  $rect = [System.Drawing.Rectangle]::new(0, 0, $src.Width, $h)
  return $src.Clone($rect, $src.PixelFormat)
}

function Build-KotBytes($data) {
  $tokenNo = Get-TokenNo $data
  $dateTimeStr = Format-CompactDateTime $data.date $data.time $false
  $notes = if ($data.notes) { Sanitize-Ascii ([string]$data.notes).Trim() } else { '' }

  $items = @($data.items)
  $canvasH = [Math]::Max(700, 380 + ($items.Count * 90))
  $canvas = [System.Drawing.Bitmap]::new($PAPER_WIDTH_PX, $canvasH)
  $canvas.SetResolution(203, 203)
  $g = [System.Drawing.Graphics]::FromImage($canvas)

  try {
    $g.Clear([System.Drawing.Color]::White)
    $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit

    $brush = [System.Drawing.Brushes]::Black
    $dashPen = [System.Drawing.Pen]::new([System.Drawing.Color]::Black, 2)
    $dashPen.DashPattern = [float[]]@(2.0, 3.0)

    $fToken  = [System.Drawing.Font]::new('Segoe UI', 13.5, [System.Drawing.FontStyle]::Bold)
    $fMeta   = [System.Drawing.Font]::new('Segoe UI', 9.5, [System.Drawing.FontStyle]::Regular)
    $fHeader = [System.Drawing.Font]::new('Segoe UI', 9.8, [System.Drawing.FontStyle]::Bold)
    $fQty    = [System.Drawing.Font]::new('Segoe UI', 9.8, [System.Drawing.FontStyle]::Bold)
    $fDesc   = [System.Drawing.Font]::new('Segoe UI', 9.2, [System.Drawing.FontStyle]::Regular)
    $fDup    = [System.Drawing.Font]::new('Segoe UI', 9.8, [System.Drawing.FontStyle]::Bold)

    $sfCenter = [System.Drawing.StringFormat]::new()
    $sfCenter.Alignment = [System.Drawing.StringAlignment]::Center
    $sfLeft = [System.Drawing.StringFormat]::new()
    $sfLeft.Alignment = [System.Drawing.StringAlignment]::Near

    $y = 14.0

    # Token No : X
    $tokenRect = [System.Drawing.RectangleF]::new(0, $y, $PAPER_WIDTH_PX, 44)
    $g.DrawString("Token No : $tokenNo", $fToken, $brush, $tokenRect, $sfCenter)
    $y += 58

    # Date :  09-Dec-2026 / 2:46PM
    $g.DrawString("Date :  $dateTimeStr", $fMeta, $brush, 18, $y)
    $y += 42

    # Dotted Divider
    $g.DrawLine($dashPen, 16, $y, ($PAPER_WIDTH_PX - 16), $y)
    $y += 8

    # QTY   DESCRIPTION
    $g.DrawString('QTY', $fHeader, $brush, 18, $y)
    $descHdrRect = [System.Drawing.RectangleF]::new(110, $y, ($PAPER_WIDTH_PX - 140), 36)
    $g.DrawString('DESCRIPTION', $fHeader, $brush, $descHdrRect, $sfCenter)
    $y += 40

    # Dotted Divider
    $g.DrawLine($dashPen, 16, $y, ($PAPER_WIDTH_PX - 16), $y)
    $y += 10

    # Items
    foreach ($item in $items) {
      $qty = if ($item.quantity) { [int]$item.quantity } else { 1 }
      $nameUpper = (Sanitize-Ascii ([string]$item.name)).ToUpper()
      $notePart = if ($item.notes) { ' - ' + (Sanitize-Ascii ([string]$item.notes)).ToUpper() } else { ' -' }
      $label = "$nameUpper$notePart"

      $qtyRect = [System.Drawing.RectangleF]::new(18, $y, 52, 34)
      $g.DrawString([string]$qty, $fQty, $brush, $qtyRect, $sfCenter)

      $descBoxW = $PAPER_WIDTH_PX - 115
      $sz = $g.MeasureString($label, $fDesc, [int]$descBoxW, $sfLeft)
      $descRect = [System.Drawing.RectangleF]::new(96, $y, $descBoxW, ($sz.Height + 6))
      $g.DrawString($label, $fDesc, $brush, $descRect, $sfLeft)

      $y += [Math]::Max(34, ($sz.Height + 10))
    }

    if ($notes) {
      $noteText = "* Note: $notes"
      $nSz = $g.MeasureString($noteText, $fHeader, ($PAPER_WIDTH_PX - 36), $sfLeft)
      $nRect = [System.Drawing.RectangleF]::new(18, ($y + 2), ($PAPER_WIDTH_PX - 36), ($nSz.Height + 6))
      $g.DrawString($noteText, $fHeader, $brush, $nRect, $sfLeft)
      $y += $nSz.Height + 12
    }

    $y += 22
    # Short centered dashed divider
    $shortHalf = 100
    $cx = $PAPER_WIDTH_PX / 2
    $g.DrawLine($dashPen, ($cx - $shortHalf), $y, ($cx + $shortHalf), $y)
    $y += 14

    if ($data.isDuplicate -eq $true) {
      $dupRect = [System.Drawing.RectangleF]::new(0, $y, $PAPER_WIDTH_PX, 36)
      $g.DrawString('DUPLICATE', $fDup, $brush, $dupRect, $sfCenter)
      $y += 38
    }

    $y += 14
    $cropped = Crop-Bitmap $canvas ([int][Math]::Ceiling($y))
    try {
      return [KridhaRasterRenderer]::BitmapToEscPos($cropped, $false)
    } finally {
      $cropped.Dispose()
    }
  } finally {
    $g.Dispose()
    $canvas.Dispose()
  }
}

function Build-BillBytes($data) {
  $tokenNo = Get-TokenNo $data
  $billNo = Get-BillNo $data
  $dateTimeStr = Format-CompactDateTime $data.date $data.time $true

  $firmName = if ($data.cafeName) { (Sanitize-Ascii ([string]$data.cafeName)).Trim().ToUpper() } else { 'KRIDHA EMPIRE LLP' }
  $addressRaw = if ($data.cafeAddress) { (Sanitize-Ascii ([string]$data.cafeAddress)).Trim() } else { '51/54, Dharmanandan Farm, Dabholi Char Rasta, Ved Road, Surat' }
  $phoneNo = if ($data.cafePhone) { (Sanitize-Ascii ([string]$data.cafePhone)).Trim() } else { '9723442203' }
  $gstNo = if ($data.gstNumber) { (Sanitize-Ascii ([string]$data.gstNumber)).Trim() } else { '24ABCFK6606M1Z7' }

  $items = @($data.items)
  $canvasH = [Math]::Max(1200, 820 + ($items.Count * 90))
  $canvas = [System.Drawing.Bitmap]::new($PAPER_WIDTH_PX, $canvasH)
  $canvas.SetResolution(203, 203)
  $g = [System.Drawing.Graphics]::FromImage($canvas)

  try {
    $g.Clear([System.Drawing.Color]::White)
    $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit

    $brush = [System.Drawing.Brushes]::Black
    $linePen = [System.Drawing.Pen]::new([System.Drawing.Color]::Black, 1.5)

    # Outer left/right margins matching reference slip
    $boxL = 18
    $boxR = $PAPER_WIDTH_PX - 18
    $boxW = $boxR - $boxL
    $boxTop = 6

    $fToken   = [System.Drawing.Font]::new('Segoe UI', 14.5, [System.Drawing.FontStyle]::Bold)
    $fFirm    = [System.Drawing.Font]::new('Segoe UI', 11.5, [System.Drawing.FontStyle]::Bold)
    $fAddr    = [System.Drawing.Font]::new('Segoe UI', 8.5, [System.Drawing.FontStyle]::Regular)
    $fMeta    = [System.Drawing.Font]::new('Segoe UI', 8.8, [System.Drawing.FontStyle]::Regular)
    $fTblHdr  = [System.Drawing.Font]::new('Segoe UI', 9.2, [System.Drawing.FontStyle]::Bold)
    $fItem    = [System.Drawing.Font]::new('Segoe UI', 7.8, [System.Drawing.FontStyle]::Regular)
    $fSubTot  = [System.Drawing.Font]::new('Segoe UI', 10.2, [System.Drawing.FontStyle]::Bold)
    $fTax     = [System.Drawing.Font]::new('Segoe UI', 7.8, [System.Drawing.FontStyle]::Regular)
    $fNetTot  = [System.Drawing.Font]::new('Segoe UI', 11.8, [System.Drawing.FontStyle]::Bold)
    $fFooter  = [System.Drawing.Font]::new('Segoe UI', 9.2, [System.Drawing.FontStyle]::Bold)

    $sfCenter = [System.Drawing.StringFormat]::new()
    $sfCenter.Alignment = [System.Drawing.StringAlignment]::Center
    $sfLeft = [System.Drawing.StringFormat]::new()
    $sfLeft.Alignment = [System.Drawing.StringAlignment]::Near
    $sfRight = [System.Drawing.StringFormat]::new()
    $sfRight.Alignment = [System.Drawing.StringAlignment]::Far

    $y = $boxTop + 20.0

    # --- TOP BOX ---
    # 1. Token No : X
    $rToken = [System.Drawing.RectangleF]::new($boxL, $y, $boxW, 48)
    $g.DrawString("Token No : $tokenNo", $fToken, $brush, $rToken, $sfCenter)
    $y += 60

    # 2. KRIDHA EMPIRE LLP + Address + Phone
    $rFirm = [System.Drawing.RectangleF]::new(($boxL + 8), $y, ($boxW - 16), 40)
    $g.DrawString($firmName, $fFirm, $brush, $rFirm, $sfCenter)
    $y += 48

    if ($addressRaw) {
      $addrLines = [regex]::Replace($addressRaw, 'Farm,\s*', "Farm,`n") -split "`n"
      foreach ($al in $addrLines) {
        $trimAl = $al.Trim()
        if ($trimAl) {
          $sz = $g.MeasureString($trimAl, $fAddr, ($boxW - 24), $sfCenter)
          $rAl = [System.Drawing.RectangleF]::new(($boxL + 12), $y, ($boxW - 24), ($sz.Height + 2))
          $g.DrawString($trimAl, $fAddr, $brush, $rAl, $sfCenter)
          $y += $sz.Height + 2
        }
      }
    }
    if ($phoneNo) {
      $rPh = [System.Drawing.RectangleF]::new(($boxL + 12), ($y + 2), ($boxW - 24), 28)
      $g.DrawString("Phone No : $phoneNo", $fAddr, $brush, $rPh, $sfCenter)
      $y += 30
    }
    $y += 6

    # Divider under header
    $g.DrawLine($linePen, $boxL, $y, $boxR, $y)
    $y += 8

    # 3. GST NO (with generous bottom whitespace matching target layout)
    if ($gstNo) {
      $g.DrawString("GST NO : $gstNo", $fMeta, $brush, ($boxL + 10), $y)
      $y += 58
      $g.DrawLine($linePen, $boxL, $y, $boxR, $y)
      $y += 28
    } else {
      $y += 14
    }

    # 4. BILL : 8286    Date : 09-Dec-26 / 2:46PM (at bottom of top box, Date positioned cleanly)
    $g.DrawString("BILL : $billNo", $fMeta, $brush, ($boxL + 10), $y)
    $g.DrawString("Date :  $dateTimeStr", $fMeta, $brush, ($boxL + 175), $y)
    $y += 36

    # Close Top Box
    $topBoxH = $y - $boxTop
    $g.DrawRectangle($linePen, $boxL, $boxTop, $boxW, $topBoxH)

    # White gap between Top Box and Bottom Box
    $y += 24
    $botTop = $y
    $y += 6

    # --- BOTTOM BOX ---
    # 5. Table Header: DESCRIPTION   QT   RT.   AMT
    $colDescX = $boxL + 10
    $colDescW = 285
    $colQtR   = $boxL + 332
    $colRtR   = $boxL + 422
    $colAmtR  = $boxR - 12

    $g.DrawString('DESCRIPTION', $fTblHdr, $brush, [System.Drawing.RectangleF]::new($colDescX, $y, $colDescW, 34), $sfCenter)
    $g.DrawString('QT', $fTblHdr, $brush, [System.Drawing.RectangleF]::new(($colQtR - 50), $y, 50, 34), $sfRight)
    $g.DrawString('RT.', $fTblHdr, $brush, [System.Drawing.RectangleF]::new(($colRtR - 85), $y, 85, 34), $sfRight)
    $g.DrawString('AMT', $fTblHdr, $brush, [System.Drawing.RectangleF]::new(($colAmtR - 105), $y, 105, 34), $sfRight)
    $y += 34
    $g.DrawLine($linePen, $boxL, $y, $boxR, $y)
    $y += 10

    # 6. Item Rows
    $inclusiveSum = 0.0
    $taxableSum = 0.0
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

      $sz = $g.MeasureString($nameUpper, $fItem, $colDescW, $sfLeft)
      $g.DrawString($nameUpper, $fItem, $brush, [System.Drawing.RectangleF]::new($colDescX, $y, $colDescW, ($sz.Height + 4)), $sfLeft)
      $g.DrawString([string]$qty, $fItem, $brush, [System.Drawing.RectangleF]::new(($colQtR - 50), $y, 50, 30), $sfRight)
      $g.DrawString($rateStr, $fItem, $brush, [System.Drawing.RectangleF]::new(($colRtR - 85), $y, 85, 30), $sfRight)
      $g.DrawString($amtStr, $fItem, $brush, [System.Drawing.RectangleF]::new(($colAmtR - 105), $y, 105, 30), $sfRight)

      $y += [Math]::Max(38, ($sz.Height + 14))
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

    # 7. TOTAL + SGST + CGST
    $y += 6
    $g.DrawString('TOTAL', $fSubTot, $brush, ($boxL + 10), $y)
    $g.DrawString($taxableTotalStr, $fSubTot, $brush, [System.Drawing.RectangleF]::new(($colAmtR - 160), $y, 160, 34), $sfRight)
    $y += 38

    $g.DrawString("+SGST @ $taxableLabelStr", $fTax, $brush, ($boxL + 10), $y)
    $g.DrawString('2.5%', $fTax, $brush, [System.Drawing.RectangleF]::new(($boxL + 220), $y, 90, 26), $sfRight)
    $g.DrawString($sgstStr, $fTax, $brush, [System.Drawing.RectangleF]::new(($colAmtR - 130), $y, 130, 26), $sfRight)
    $y += 28

    $g.DrawString("+CGST @ $taxableLabelStr", $fTax, $brush, ($boxL + 10), $y)
    $g.DrawString('2.5%', $fTax, $brush, [System.Drawing.RectangleF]::new(($boxL + 220), $y, 90, 26), $sfRight)
    $g.DrawString($cgstStr, $fTax, $brush, [System.Drawing.RectangleF]::new(($colAmtR - 130), $y, 130, 26), $sfRight)
    $y += 34

    # Line before NET TOTAL
    $g.DrawLine($linePen, $boxL, $y, $boxR, $y)
    $y += 10

    # 8. NET TOTAL
    $g.DrawString('NET TOTAL', $fNetTot, $brush, ($boxL + 10), $y)
    $g.DrawString($netTotalStr, $fNetTot, $brush, [System.Drawing.RectangleF]::new(($colAmtR - 200), $y, 200, 42), $sfRight)
    $y += 44

    # Line before Footer
    $g.DrawLine($linePen, $boxL, $y, $boxR, $y)
    $y += 8

    # 9. Thank You...Visit Again
    $g.DrawString('Thank You...Visit Again', $fFooter, $brush, [System.Drawing.RectangleF]::new($boxL, $y, $boxW, 34), $sfCenter)
    $y += 38

    # Close Bottom Box
    $botBoxH = $y - $botTop
    $g.DrawRectangle($linePen, $boxL, $botTop, $boxW, $botBoxH)

    $finalH = [int][Math]::Ceiling($y + 10)
    $cropped = Crop-Bitmap $canvas $finalH
    try {
      $drawerKick = ($data.openCashDrawer -eq $true)
      return [KridhaRasterRenderer]::BitmapToEscPos($cropped, $drawerKick)
    } finally {
      $cropped.Dispose()
    }
  } finally {
    $g.Dispose()
    $canvas.Dispose()
  }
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
Write-Host '  203 DPI Exact Graphic Mode + Hardware Printer Beep Enabled' -ForegroundColor Green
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
      Write-JsonResponse $res 200 @{ status = 'online'; model = 'TVS RP 3200 LITE'; mode = '203dpi-raster-beep' }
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
      Write-Host "[TEST PRINT + BEEP] BILL -> $billTarget | KITCHEN -> $kotTarget" -ForegroundColor Green
      Write-JsonResponse $res 200 @{ success = $true; message = "Printed Test Bill ($billTarget) and Test KOT ($kotTarget) with beep!" }
      continue
    }

    if ($req.HttpMethod -eq 'POST' -and $path -eq '/print-kot') {
      $kitchenName = if ($payload -and $payload.kitchenPrinterName) { [string]$payload.kitchenPrinterName } else { 'KITCHEN' }
      $kotData = if ($payload -and $payload.kotData) { $payload.kotData } else { $payload }
      $kotBytes = Build-KotBytes $kotData
      $target = Send-RawToPrinter $kitchenName $kotBytes
      Write-Host "[KOT + BEEP] Printed on $target" -ForegroundColor Cyan
      Write-JsonResponse $res 200 @{ success = $true; message = "KOT printed on $target" }
      continue
    }

    if ($req.HttpMethod -eq 'POST' -and $path -eq '/print-bill') {
      $billName = if ($payload -and $payload.billPrinterName) { [string]$payload.billPrinterName } else { 'BILL' }
      $billData = if ($payload -and $payload.billData) { $payload.billData } else { $payload }
      $billBytes = Build-BillBytes $billData
      $target = Send-RawToPrinter $billName $billBytes
      Write-Host "[BILL + BEEP] Printed on $target" -ForegroundColor Yellow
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
      Write-Host "[PRINT BOTH + BEEP] $($msgs -join ' | ')" -ForegroundColor Green
      Write-JsonResponse $res 200 @{ success = $true; message = ($msgs -join ' | ') }
      continue
    }

    Write-JsonResponse $res 404 @{ success = $false; error = 'Endpoint not found' }
  } catch {
    Write-Host "[ERROR] $($_.Exception.Message)" -ForegroundColor Red
    Write-JsonResponse $res 500 @{ success = $false; error = $_.Exception.Message }
  }
}
