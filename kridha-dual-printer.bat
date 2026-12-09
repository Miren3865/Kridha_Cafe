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

function Draw-At($g, [string]$text, $font, [float]$x, [float]$yc, [float]$w, [string]$align) {
  $sf = [System.Drawing.StringFormat]::new()
  $sf.LineAlignment = [System.Drawing.StringAlignment]::Center
  $sf.FormatFlags = [System.Drawing.StringFormatFlags]::NoWrap
  if ($align -eq 'C') { $sf.Alignment = [System.Drawing.StringAlignment]::Center }
  elseif ($align -eq 'R') { $sf.Alignment = [System.Drawing.StringAlignment]::Far }
  else { $sf.Alignment = [System.Drawing.StringAlignment]::Near }
  $rect = [System.Drawing.RectangleF]::new($x, ($yc - 26), $w, 52)
  $g.DrawString($text, $font, [System.Drawing.Brushes]::Black, $rect, $sf)
  $sf.Dispose()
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
  $canvasH = [Math]::Max(1300, 980 + ($items.Count * 100))
  $canvas = [System.Drawing.Bitmap]::new($PAPER_WIDTH_PX, $canvasH)
  $canvas.SetResolution(203, 203)
  $g = [System.Drawing.Graphics]::FromImage($canvas)

  try {
    $g.Clear([System.Drawing.Color]::White)
    $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit

    $linePen = [System.Drawing.Pen]::new([System.Drawing.Color]::Black, 2)

    # Box margins: shifted left (printer origin offset) so left/right margins are equal like the reference slip
    $boxL = 6
    $boxR = 546
    $boxW = $boxR - $boxL
    $T = 8   # top of first box

    $fToken   = [System.Drawing.Font]::new('Segoe UI', 18, [System.Drawing.FontStyle]::Bold)
    $fFirm    = [System.Drawing.Font]::new('Segoe UI', 16.5, [System.Drawing.FontStyle]::Bold)
    $fAddr    = [System.Drawing.Font]::new('Segoe UI', 10.2, [System.Drawing.FontStyle]::Regular)
    $fMeta    = [System.Drawing.Font]::new('Segoe UI', 9.5, [System.Drawing.FontStyle]::Regular)
    $fMetaB   = [System.Drawing.Font]::new('Segoe UI', 9.5, [System.Drawing.FontStyle]::Bold)
    $fTblHdr  = [System.Drawing.Font]::new('Segoe UI', 11, [System.Drawing.FontStyle]::Bold)
    $fItem    = [System.Drawing.Font]::new('Segoe UI', 7.8, [System.Drawing.FontStyle]::Regular)
    $fSubTot  = [System.Drawing.Font]::new('Segoe UI', 10.4, [System.Drawing.FontStyle]::Bold)
    $fTax     = [System.Drawing.Font]::new('Segoe UI', 6.6, [System.Drawing.FontStyle]::Regular)
    $fNetTot  = [System.Drawing.Font]::new('Segoe UI', 12.8, [System.Drawing.FontStyle]::Bold)
    $fFooter  = [System.Drawing.Font]::new('Segoe UI', 9, [System.Drawing.FontStyle]::Bold)

    # ---------- BOX 1: TOKEN ----------
    Draw-At $g "Token No : $tokenNo" $fToken $boxL ($T + 42) $boxW 'C'
    $g.DrawRectangle($linePen, $boxL, $T, $boxW, 84)

    # ---------- BOX 2: FIRM DETAILS ----------
    $B2 = $T + 98
    Draw-At $g $firmName $fFirm $boxL ($B2 + 42) $boxW 'C'

    $addrLines = @([regex]::Replace($addressRaw, 'Farm,\s*', "Farm,`n") -split "`n" | ForEach-Object { $_.Trim() } | Where-Object { $_ })
    $ay = $B2 + 104
    foreach ($al in $addrLines) {
      Draw-At $g $al $fAddr $boxL $ay $boxW 'C'
      $ay += 42
    }
    if ($phoneNo) { Draw-At $g "Phone No : $phoneNo" $fAddr $boxL ($B2 + 190) $boxW 'C' }

    $g.DrawLine($linePen, $boxL, ($B2 + 218), $boxR, ($B2 + 218))
    if ($gstNo) { Draw-At $g "GST NO : $gstNo" $fMeta ($boxL + 12) ($B2 + 247) 400 'L' }
    $g.DrawLine($linePen, $boxL, ($B2 + 284), $boxR, ($B2 + 284))

    Draw-At $g 'BILL :' $fMetaB ($boxL + 12) ($B2 + 320) 120 'L'
    Draw-At $g $billNo $fMeta ($boxL + 96) ($B2 + 320) 120 'L'
    Draw-At $g "Date :  $dateTimeStr" $fMeta ($boxL + 189) ($B2 + 320) 340 'L'

    $g.DrawRectangle($linePen, $boxL, $B2, $boxW, 356)

    # ---------- BOTTOM BOX ----------
    $bT = $T + 478
    $hdrY = $bT + 21
    $colQtC  = $boxL + 301
    $colRtR  = $boxL + 392
    $colAmtR = $boxL + 529

    Draw-At $g 'DESCRIPTION' $fTblHdr $boxL $hdrY 270 'C'
    Draw-At $g 'QT'  $fTblHdr ($boxL + 221) $hdrY 100 'R'
    Draw-At $g 'RT.' $fTblHdr ($boxL + 296) $hdrY 100 'R'
    Draw-At $g 'AMT' $fTblHdr ($boxL + 404) $hdrY 100 'R'
    $y = $bT + 43
    $g.DrawLine($linePen, $boxL, $y, $boxR, $y)
    $y += 6

    $inclusiveSum = 0.0
    $taxableSum = 0.0
    $lineH = $g.MeasureString('Ag', $fItem).Height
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

      $nameW = 288
      $sz = $g.MeasureString($nameUpper, $fItem, $nameW, [System.Drawing.StringFormat]::GenericDefault)
      $cy = $y + 14
      $sfN = [System.Drawing.StringFormat]::new()
      $sfN.Alignment = [System.Drawing.StringAlignment]::Near
      $g.DrawString($nameUpper, $fItem, [System.Drawing.Brushes]::Black, [System.Drawing.RectangleF]::new(($boxL + 4), ($cy - ($lineH / 2)), $nameW, ($sz.Height + 4)), $sfN)
      $sfN.Dispose()
      Draw-At $g ([string]$qty) $fItem ($colQtC - 30) $cy 60 'C'
      Draw-At $g $rateStr $fItem ($colRtR - 100) $cy 100 'R'
      Draw-At $g $amtStr $fItem ($colAmtR - 120) $cy 120 'R'

      $y += [Math]::Max(28, ($sz.Height + 12))
    }

    # line between items and TOTAL
    $y += 6
    $g.DrawLine($linePen, $boxL, $y, $boxR, $y)

    $taxableTotal = [Math]::Round($taxableSum, 2)
    $sgst = [Math]::Round($taxableTotal * 0.025, 2)
    $cgst = [Math]::Round($taxableTotal * 0.025, 2)
    $netTotal = if ($null -ne $data.total -and [double]$data.total -gt 0) { [double]$data.total } else { $inclusiveSum }

    $taxableTotalStr = $taxableTotal.ToString('0.00', [System.Globalization.CultureInfo]::InvariantCulture)
    $taxableLabelStr = $taxableTotal.ToString('0.0', [System.Globalization.CultureInfo]::InvariantCulture)
    $sgstStr = $sgst.ToString('0.00', [System.Globalization.CultureInfo]::InvariantCulture)
    $cgstStr = $cgst.ToString('0.00', [System.Globalization.CultureInfo]::InvariantCulture)
    $netTotalStr = $netTotal.ToString('0.00', [System.Globalization.CultureInfo]::InvariantCulture)

    # TOTAL / SGST / CGST
    $yc = $y + 28
    Draw-At $g 'TOTAL' $fSubTot ($boxL + 6) $yc 200 'L'
    Draw-At $g $taxableTotalStr $fSubTot ($colAmtR - 200) $yc 200 'R'

    $yc += 35
    Draw-At $g "+SGST @ $taxableLabelStr" $fTax ($boxL + 6) $yc 250 'L'
    Draw-At $g '2.5%' $fTax ($boxL + 243) $yc 100 'R'
    Draw-At $g $sgstStr $fTax ($colAmtR - 150) $yc 150 'R'

    $yc += 34
    Draw-At $g "+CGST @ $taxableLabelStr" $fTax ($boxL + 6) $yc 250 'L'
    Draw-At $g '2.5%' $fTax ($boxL + 243) $yc 100 'R'
    Draw-At $g $cgstStr $fTax ($colAmtR - 150) $yc 150 'R'

    $y = $yc + 20
    $g.DrawLine($linePen, $boxL, $y, $boxR, $y)

    # NET TOTAL
    $yc = $y + 23
    Draw-At $g 'NET TOTAL' $fNetTot ($boxL + 6) $yc 300 'L'
    Draw-At $g $netTotalStr $fNetTot ($colAmtR - 190) $yc 200 'R'

    $y = $yc + 24
    $g.DrawLine($linePen, $boxL, $y, $boxR, $y)

    # Thank You...Visit Again
    $yc = $y + 27
    Draw-At $g 'Thank You...Visit Again' $fFooter $boxL $yc $boxW 'C'
    $y = $yc + 24

    $g.DrawRectangle($linePen, $boxL, $bT, $boxW, ($y - $bT))

    $finalH = [int][Math]::Ceiling($y + 12)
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
