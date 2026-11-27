Add-Type -AssemblyName System.Drawing
$srcPath = 'C:\Users\DELL\.gemini\antigravity\scratch\swimming-app\mobile\public\ref_moviebox.jpg'
$outDir = 'C:\Users\DELL\.gemini\antigravity\scratch\swimming-app\mobile\public\posters'
$backofficePosters = 'C:\Users\DELL\.gemini\antigravity\scratch\swimming-app\backoffice\public\posters'

$srcBmp = New-Object System.Drawing.Bitmap($srcPath)

function Crop-Image($x, $y, $w, $h, $name) {
    $rect = New-Object System.Drawing.Rectangle($x, $y, $w, $h)
    $targetBmp = New-Object System.Drawing.Bitmap($w, $h)
    $g = [System.Drawing.Graphics]::FromImage($targetBmp)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $destRect = New-Object System.Drawing.Rectangle(0, 0, $w, $h)
    $g.DrawImage($srcBmp, $destRect, $rect, [System.Drawing.GraphicsUnit]::Pixel)
    $g.Dispose()
    
    $outFile1 = Join-Path $outDir $name
    $outFile2 = Join-Path $backofficePosters $name
    $targetBmp.Save($outFile1, [System.Drawing.Imaging.ImageFormat]::Jpeg)
    $targetBmp.Save($outFile2, [System.Drawing.Imaging.ImageFormat]::Jpeg)
    $targetBmp.Dispose()
    Write-Output "Saved: $name ($w x $h)"
}

# 1. Hero background:
Crop-Image 0 0 342 195 "hero_bladerunner.jpg"

# 2. Trending Series Posters (Y=326 cleanly below 'Trending Series' title):
# Poster 1: Blade Runner 2099
Crop-Image 8 326 96 138 "poster_bladerunner2099.jpg"

# Poster 2: The Remarried Empress
Crop-Image 118 326 96 138 "poster_remarried_empress.jpg"

# Poster 3: Love in Disguise
Crop-Image 228 326 96 138 "poster_love_in_disguise.jpg"

$srcBmp.Dispose()
Write-Output "Recrop complete!"
