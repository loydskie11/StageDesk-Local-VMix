param(
  [Parameter(Mandatory = $true)]
  [string]$InputPath,
  [Parameter(Mandatory = $true)]
  [string]$OutputDir,
  [int]$ExportWidth = 1920
)

$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

function Emit-Json($obj) {
  $json = $obj | ConvertTo-Json -Compress -Depth 6
  [Console]::Out.WriteLine($json)
  [Console]::Out.Flush()
}

$ppt = $null
$pres = $null
$hadExistingPpt = $false

try {
  if (-not (Test-Path -LiteralPath $InputPath)) {
    throw "PowerPoint file not found: $InputPath"
  }

  if (-not (Test-Path -LiteralPath $OutputDir)) {
    New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null
  }

  $existingProcs = Get-Process -Name "POWERPNT" -ErrorAction SilentlyContinue
  if ($existingProcs) {
    $hadExistingPpt = $true
  }

  $ppt = New-Object -ComObject PowerPoint.Application
  # MsoTriState: msoTrue = -1, msoFalse = 0
  $pres = $ppt.Presentations.Open($InputPath, -1, 0, 0)

  $total = [int]$pres.Slides.Count
  if ($total -le 0) {
    throw "Presentation contains no slides."
  }

  $slideW = [double]$pres.PageSetup.SlideWidth
  $slideH = [double]$pres.PageSetup.SlideHeight
  $ratio = if ($slideW -gt 0) { $slideH / $slideW } else { 9.0 / 16.0 }
  $exportHeight = [int][Math]::Max(360, [Math]::Round($ExportWidth * $ratio))

  Emit-Json @{ event = "start"; total = $total; width = $ExportWidth; height = $exportHeight }

  $slidesList = @()

  for ($i = 1; $i -le $total; $i++) {
    $slide = $pres.Slides.Item($i)
    $fileName = ("slide_{0:D3}.png" -f $i)
    $outFile = Join-Path $OutputDir $fileName
    $slide.Export($outFile, "PNG", $ExportWidth, $exportHeight)

    $title = ""
    try {
      if ($slide.Shapes.HasTitle -eq -1 -and $slide.Shapes.Title.HasTextFrame -eq -1) {
        $title = ($slide.Shapes.Title.TextFrame.TextRange.Text -replace "[\r\n\v]+", " ").Trim()
      }
    } catch {}

    $notes = ""
    try {
      if ($slide.HasNotesPage -eq -1) {
        foreach ($shape in $slide.NotesPage.Shapes) {
          if ($shape.PlaceholderFormat.Type -eq 2 -and $shape.HasTextFrame -eq -1) {
            $notes = ($shape.TextFrame.TextRange.Text -replace "\r", "`n").Trim()
            break
          }
        }
      }
    } catch {}

    $slidesList += @{
      index = $i
      imagePath = $outFile
      title = if ($title) { $title } else { "Slide $i" }
      notes = $notes
    }

    Emit-Json @{ event = "progress"; current = $i; total = $total }
  }

  $manifest = @{
    sourcePath = $InputPath
    slideCount = $total
    width = $ExportWidth
    height = $exportHeight
    exportedAt = (Get-Date).ToString("o")
    slides = $slidesList
  }
  $manifestPath = Join-Path $OutputDir "manifest.json"
  $manifestJson = $manifest | ConvertTo-Json -Depth 6
  [System.IO.File]::WriteAllText($manifestPath, $manifestJson, [System.Text.Encoding]::UTF8)

  Emit-Json @{ event = "done"; slideCount = $total; slides = $slidesList }
} catch {
  Emit-Json @{ event = "error"; message = $_.Exception.Message }
  exit 1
} finally {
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
