Add-Type -AssemblyName System.Drawing

function Make-Icon {
    param([int]$size, [string]$path)
    $bmp = New-Object System.Drawing.Bitmap $size, $size
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.Clear([System.Drawing.Color]::Transparent)

    # Red rounded background
    $rect = New-Object System.Drawing.Rectangle 0, 0, $size, $size
    $radius = [Math]::Max([int]($size * 0.22), 2)
    $path2 = New-Object System.Drawing.Drawing2D.GraphicsPath
    $path2.AddArc($rect.X, $rect.Y, $radius, $radius, 180, 90)
    $path2.AddArc($rect.Right - $radius, $rect.Y, $radius, $radius, 270, 90)
    $path2.AddArc($rect.Right - $radius, $rect.Bottom - $radius, $radius, $radius, 0, 90)
    $path2.AddArc($rect.X, $rect.Bottom - $radius, $radius, $radius, 90, 90)
    $path2.CloseFigure()
    $brush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(196, 48, 43))
    $g.FillPath($brush, $path2)

    # White triangle (play)
    $cx = $size / 2.0
    $cy = $size / 2.0
    $triSize = $size * 0.32
    $pts = @(
        (New-Object System.Drawing.PointF ($cx - $triSize * 0.45), ($cy - $triSize * 0.6)),
        (New-Object System.Drawing.PointF ($cx - $triSize * 0.45), ($cy + $triSize * 0.6)),
        (New-Object System.Drawing.PointF ($cx + $triSize * 0.75), $cy)
    )
    $white = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::White)
    $g.FillPolygon($white, $pts)

    # Diagonal strikethrough
    $penWidth = [Math]::Max([int]($size * 0.09), 2)
    $pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::White), $penWidth
    $pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $m = $size * 0.18
    $g.DrawLine($pen, $m, ($size - $m), ($size - $m), $m)

    $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose()
    $bmp.Dispose()
}

$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
Make-Icon 16  (Join-Path $dir 'icon16.png')
Make-Icon 32  (Join-Path $dir 'icon32.png')
Make-Icon 48  (Join-Path $dir 'icon48.png')
Make-Icon 128 (Join-Path $dir 'icon128.png')
Write-Host 'Icons generated.'
