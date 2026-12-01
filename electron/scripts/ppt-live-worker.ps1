param(
  [Parameter(Mandatory = $true)]
  [string]$InputPath,
  [int]$StartSlide = 1
)

$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
[Console]::InputEncoding = [System.Text.Encoding]::UTF8

Add-Type @"
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class Win32Helper {
  public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

  [DllImport("user32.dll")]
  public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);

  [DllImport("user32.dll")]
  public static extern bool IsWindowVisible(IntPtr hWnd);

  [DllImport("user32.dll", SetLastError = true)]
  public static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);

  [DllImport("user32.dll", CharSet = CharSet.Unicode)]
  public static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);

  public static IntPtr FindSlideShowHwnd(string hint, out string foundTitle) {
    IntPtr match = IntPtr.Zero;
    string titleOut = "";
    string hintLower = (hint ?? "").ToLowerInvariant();
    EnumWindows((hWnd, lParam) => {
      if (!IsWindowVisible(hWnd)) return true;
      var sb = new StringBuilder(512);
      GetWindowText(hWnd, sb, sb.Capacity);
      string title = sb.ToString();
      if (string.IsNullOrEmpty(title)) return true;
      string lower = title.ToLowerInvariant();
      if (lower.Contains("powerpoint slide show")) {
        if (string.IsNullOrEmpty(hintLower) || lower.Contains(hintLower)) {
          match = hWnd;
          titleOut = title;
          return false;
        }
        if (match == IntPtr.Zero) {
          match = hWnd;
          titleOut = title;
        }
      }
      return true;
    }, IntPtr.Zero);
    foundTitle = titleOut;
    return match;
  }

  public static readonly IntPtr HWND_BOTTOM = new IntPtr(1);
  public const uint SWP_NOSIZE = 0x0001;
  public const uint SWP_NOMOVE = 0x0002;
  public const uint SWP_NOACTIVATE = 0x0010;
}
"@

function Emit-Json($obj) {
  $json = $obj | ConvertTo-Json -Compress -Depth 6
  [Console]::Out.WriteLine($json)
  [Console]::Out.Flush()
}

$ppt = $null
$pres = $null
$ssw = $null
$hadExistingPpt = $false

try {
  if (-not (Test-Path -LiteralPath $InputPath)) {
    throw "PowerPoint file not found: $InputPath"
  }

  $existingProcs = Get-Process -Name "POWERPNT" -ErrorAction SilentlyContinue
  if ($existingProcs) {
    $hadExistingPpt = $true
  }

  $ppt = New-Object -ComObject PowerPoint.Application
  # Open presentation read-only without editor window taking focus
  $pres = $ppt.Presentations.Open($InputPath, -1, 0, 0)
  $total = [int]$pres.Slides.Count
  if ($total -le 0) {
    throw "Presentation has no slides."
  }

  # ppShowTypeWindow = 2 ("Browsed by an individual (window)")
  $pres.SlideShowSettings.ShowType = 2
  $pres.SlideShowSettings.ShowScrollbar = 0
  $pres.SlideShowSettings.ShowWithAnimation = -1
  $pres.SlideShowSettings.ShowWithNarration = -1
  $pres.SlideShowSettings.LoopUntilStopped = 0
  $pres.SlideShowSettings.AdvanceMode = 1 # ppSlideShowManualAdvance

  $ssw = $pres.SlideShowSettings.Run()
  # Size cleanly to 16:9 (~1280x720 in points at 96dpi -> 960x540)
  try {
    $ssw.Left = 20
    $ssw.Top = 20
    $ssw.Width = 960
    $ssw.Height = 540
  } catch {}

  $fileBase = [System.IO.Path]::GetFileNameWithoutExtension($InputPath)
  $caption = ""
  $hwnd = [IntPtr]::Zero
  for ($a = 0; $a -lt 8; $a++) {
    $foundTitle = ""
    $hwnd = [Win32Helper]::FindSlideShowHwnd($fileBase, [ref]$foundTitle)
    if ($hwnd -ne [IntPtr]::Zero) {
      $caption = $foundTitle
      break
    }
    Start-Sleep -Milliseconds 120
  }

  # Send slideshow window behind StageDesk without minimizing so Windows DWM keeps rendering
  try {
    if ($hwnd -ne [IntPtr]::Zero) {
      [void][Win32Helper]::SetWindowPos($hwnd, [Win32Helper]::HWND_BOTTOM, 0, 0, 0, 0, [Win32Helper]::SWP_NOMOVE -bor [Win32Helper]::SWP_NOSIZE -bor [Win32Helper]::SWP_NOACTIVATE)
    }
  } catch {}

  $clampedStart = [Math]::Max(1, [Math]::Min($StartSlide, $total))
  if ($clampedStart -gt 1) {
    try { $ssw.View.GotoSlide($clampedStart) } catch {}
  }

  $currentSlide = $clampedStart
  try { $currentSlide = [int]$ssw.View.CurrentShowPosition } catch {}

  Emit-Json @{
    event = "ready"
    caption = $caption
    fileName = [System.IO.Path]::GetFileName($InputPath)
    currentSlide = $currentSlide
    totalSlides = $total
  }

  while ($true) {
    $line = [Console]::In.ReadLine()
    if ($null -eq $line) { break }
    $line = $line.Trim()
    if ($line -eq "") { continue }

    try {
      $msg = $line | ConvertFrom-Json
      $cmd = [string]$msg.cmd
      $reqId = $msg.reqId

      if ($cmd -eq "quit") {
        Emit-Json @{ event = "response"; reqId = $reqId; ok = $true; quitting = $true }
        break
      }

      if ($cmd -eq "next") {
        try { $ssw.View.Next() } catch {}
      } elseif ($cmd -eq "prev") {
        try { $ssw.View.Previous() } catch {}
      } elseif ($cmd -eq "goto") {
        $target = [Math]::Max(1, [Math]::Min([int]$msg.slide, $total))
        try { $ssw.View.GotoSlide($target) } catch {}
      }

      # Keep it behind StageDesk after commands
      try {
        if ($hwnd -ne [IntPtr]::Zero) {
          [void][Win32Helper]::SetWindowPos($hwnd, [Win32Helper]::HWND_BOTTOM, 0, 0, 0, 0, [Win32Helper]::SWP_NOMOVE -bor [Win32Helper]::SWP_NOSIZE -bor [Win32Helper]::SWP_NOACTIVATE)
        }
      } catch {}

      $pos = $currentSlide
      try { $pos = [int]$ssw.View.CurrentShowPosition } catch {}
      $currentSlide = $pos

      Emit-Json @{
        event = "response"
        reqId = $reqId
        ok = $true
        currentSlide = $currentSlide
        totalSlides = $total
      }
    } catch {
      Emit-Json @{
        event = "response"
        reqId = if ($msg) { $msg.reqId } else { $null }
        ok = $false
        error = $_.Exception.Message
      }
    }
  }
} catch {
  Emit-Json @{ event = "error"; message = $_.Exception.Message }
  exit 1
} finally {
  if ($ssw -ne $null) {
    try { $ssw.View.Exit() } catch {}
    try { [void][System.Runtime.Interopservices.Marshal]::ReleaseComObject($ssw) } catch {}
  }
  if ($pres -ne $null) {
    try { $pres.Close() } catch {}
    try { [void][System.Runtime.Interopservices.Marshal]::ReleaseComObject($pres) } catch {}
  }
  if ($ppt -ne $null) {
    try {
      if (-not $hadExistingPpt -and $ppt.Presentations.Count -eq 0) {
        $ppt.Quit()
      }
    } catch {}
    try { [void][System.Runtime.Interopservices.Marshal]::ReleaseComObject($ppt) } catch {}
  }
  [GC]::Collect()
  [GC]::WaitForPendingFinalizers()
}
