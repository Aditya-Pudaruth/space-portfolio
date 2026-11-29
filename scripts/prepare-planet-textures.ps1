#requires -Version 7.0
param([switch]$Download)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$sourceRoot = Join-Path $projectRoot '.asset-cache/solar-system'
$outputRoot = Join-Path $projectRoot 'public/textures/solar-system'
New-Item -ItemType Directory -Path $sourceRoot, $outputRoot -Force | Out-Null
Add-Type -AssemblyName System.Drawing

$surfaceNames = @('sun', 'earth_daymap', 'earth_clouds', 'mars', 'jupiter', 'saturn')
if ($Download) {
    $files = @($surfaceNames | ForEach-Object { '8k_' + $_ + '.jpg' }) + @('2k_earth_nightmap.jpg', '2k_neptune.jpg', '2k_moon.jpg', '2k_saturn_ring_alpha.png')
    foreach ($file in $files) {
        $target = Join-Path $sourceRoot $file
        if (!(Test-Path -LiteralPath $target)) {
            Invoke-WebRequest -Uri ('https://www.solarsystemscope.com/textures/download/' + $file) -OutFile ($target + '.download') -TimeoutSec 480
            Move-Item -LiteralPath ($target + '.download') -Destination $target
        }
    }
}

function Save-PlanetJpeg([System.Drawing.Image]$Source, [string]$Path, [int]$Width, [long]$Quality) {
    $height = [int]($Source.Height * $Width / $Source.Width)
    $bitmap = [System.Drawing.Bitmap]::new($Width, $height)
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    $attributes = [System.Drawing.Imaging.ImageAttributes]::new()
    $parameters = [System.Drawing.Imaging.EncoderParameters]::new(1)
    try {
        $graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
        $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
        $attributes.SetWrapMode([System.Drawing.Drawing2D.WrapMode]::TileFlipXY)
        $graphics.DrawImage($Source, [System.Drawing.Rectangle]::new(0, 0, $Width, $height), 0, 0, $Source.Width, $Source.Height, [System.Drawing.GraphicsUnit]::Pixel, $attributes)
        $parameters.Param[0] = [System.Drawing.Imaging.EncoderParameter]::new([System.Drawing.Imaging.Encoder]::Quality, $Quality)
        $encoder = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
        $bitmap.Save($Path, $encoder, $parameters)
    } finally {
        $parameters.Dispose(); $attributes.Dispose(); $graphics.Dispose(); $bitmap.Dispose()
    }
}

foreach ($name in $surfaceNames) {
    $source = [System.Drawing.Image]::FromFile((Join-Path $sourceRoot ('8k_' + $name + '.jpg')))
    try {
        Save-PlanetJpeg $source (Join-Path $outputRoot ('4k_' + $name + '.jpg')) 4096 89
        Save-PlanetJpeg $source (Join-Path $outputRoot ('2k_' + $name + '.jpg')) 2048 86
        Write-Output ($name + ': ' + $source.Width + 'x' + $source.Height + ' -> 4096x2048 and 2048x1024')
    } finally { $source.Dispose() }
}

# Derive artistic material masks from the color maps, not measured elevation.
$drawingReferences = [AppDomain]::CurrentDomain.GetAssemblies() | Where-Object { $_.GetName().Name -match '^System\.(Drawing|Private\.Windows)' } | Select-Object -ExpandProperty Location
Add-Type -ReferencedAssemblies $drawingReferences -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
public static class PlanetMaterialMasks {
    public static void Build(string input, string output, bool earth) {
        using (var image = new Bitmap(input)) {
            var rect = new Rectangle(0, 0, image.Width, image.Height);
            var data = image.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format24bppRgb);
            try {
                var bytes = new byte[data.Stride * image.Height];
                Marshal.Copy(data.Scan0, bytes, 0, bytes.Length);
                for (int y = 0; y < image.Height; y++) for (int x = 0; x < image.Width; x++) {
                    int i = y * data.Stride + x * 3;
                    double b = bytes[i], g = bytes[i + 1], r = bytes[i + 2];
                    double ocean = Math.Clamp((b - r * 1.1) / 40, 0, 1) * Math.Clamp((b - g * 1.05) / 22, 0, 1);
                    byte value = earth ? (byte)(240 - ocean * 170) : (byte)(90 + (r * 0.2126 + g * 0.7152 + b * 0.0722) * 0.4);
                    bytes[i] = bytes[i + 1] = bytes[i + 2] = value;
                }
                Marshal.Copy(bytes, 0, data.Scan0, bytes.Length);
            } finally { image.UnlockBits(data); }
            image.Save(output, ImageFormat.Jpeg);
        }
    }
}
'@
[PlanetMaterialMasks]::Build((Join-Path $outputRoot '2k_earth_daymap.jpg'), (Join-Path $outputRoot '2k_earth_roughness.jpg'), $true)
[PlanetMaterialMasks]::Build((Join-Path $outputRoot '2k_mars.jpg'), (Join-Path $outputRoot '2k_mars_relief.jpg'), $false)
foreach ($file in @('2k_earth_nightmap.jpg', '2k_neptune.jpg', '2k_moon.jpg', '2k_saturn_ring_alpha.png')) {
    Copy-Item -LiteralPath (Join-Path $sourceRoot $file) -Destination (Join-Path $outputRoot $file) -Force
}
Write-Output 'Prepared local planet textures.'
