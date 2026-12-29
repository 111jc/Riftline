param([switch]$Dist)
$ErrorActionPreference = "Stop"
Push-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
try {
    $desktop = '桌面版'
    $compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
    & $compiler /nologo /codepage:65001 /target:winexe /platform:x64 /optimize+ /out:'桌面版\断层行动.exe' /reference:System.Web.Extensions.dll /reference:System.dll /reference:System.Core.dll /reference:System.Drawing.dll /reference:System.Windows.Forms.dll /reference:'桌面版\Microsoft.Web.WebView2.Core.dll' /reference:'桌面版\Microsoft.Web.WebView2.WinForms.dll' 'tools\GameHost.cs' 'tools\ReleaseChannel.cs'
    if ($LASTEXITCODE -ne 0) {throw 'Launcher build failed'}
    $release = (Get-Content -LiteralPath package.json -Raw | ConvertFrom-Json).version
    $bundle = "断层行动-v$release-Windows.zip"
    if ($Dist) {
        $null = New-Item -ItemType Directory -Path 'dist' -Force
        $bundle = "dist\Riftline-v$release-Windows-x64.zip"
    }
    $files = @('断层行动.html','README.md','FIELD-CREDITS.md','WEAPON-CREDITS.md','PERFORMANCE.md','桌面版\断层行动.exe','桌面版\Microsoft.Web.WebView2.WinForms.dll','桌面版\Microsoft.Web.WebView2.Core.dll','桌面版\WebView2Loader.dll','桌面版\LICENSE.txt','桌面版\NOTICE.txt','桌面版\GitHub.txt','assets\ART.md','assets\cover.webp','UPDATE.md','LICENSE','THIRD_PARTY.md','third-party/retrofleshed.txt','third-party/three.txt','third-party/lucide.txt','third-party/ws.txt','MULTIPLAYER.md','SOURCE.md','V4.md','DUEL.md','third-party/noble-hashes.txt','third-party/quickjs.txt')
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $target = [System.IO.Path]::GetFullPath((Join-Path (Get-Location).Path $bundle))
    $fileStream=[System.IO.File]::Open($target,[System.IO.FileMode]::Create)
    $zip=[System.IO.Compression.ZipArchive]::new($fileStream, [System.IO.Compression.ZipArchiveMode]::Create, $false, [System.Text.Encoding]::UTF8)
    try {
        foreach ($f in $files) {
            $source=(Resolve-Path -LiteralPath $f).Path
            [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $source, $f.Replace('\','/'), [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
        }
    } finally {
        $zip.Dispose()
        $fileStream.Dispose()
    }
    if ($Dist) {
        Copy-Item -LiteralPath '断层行动.html' -Destination 'dist\Riftline.html' -Force
        $sums = foreach ($path in @($target, 'dist\Riftline.html')) {
            $digest = (Get-FileHash -Algorithm SHA256 -LiteralPath $path).Hash.ToLowerInvariant()
            $digest + '  ' + [System.IO.Path]::GetFileName($path)
        }
        [System.IO.File]::WriteAllLines((Join-Path (Get-Location).Path 'dist\SHA256SUMS.txt'), [string[]]$sums, [System.Text.UTF8Encoding]::new($false))
    }
    Get-Item -LiteralPath $target | Format-List Name,Length
} finally { Pop-Location }

