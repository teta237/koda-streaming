$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$env:Path = "$env:JAVA_HOME\bin;" + $env:Path

Set-Location "C:\Users\DELL\.gemini\antigravity\scratch\swimming-app\mobile"
Write-Output "Building Vite production web assets..."
npm run build

Write-Output "Syncing Capacitor assets..."
npx cap sync android

Set-Location "C:\Users\DELL\.gemini\antigravity\scratch\swimming-app\mobile\android"
Write-Output "JAVA_HOME is $env:JAVA_HOME"
& .\gradlew.bat assembleDebug

if ($LASTEXITCODE -eq 0) {
    Write-Output "BUILD SUCCESSFUL! Copying APK..."
    $apkSrc = "C:\Users\DELL\.gemini\antigravity\scratch\swimming-app\mobile\android\app\build\outputs\apk\debug\app-debug.apk"
    $apkDst = "C:\Users\DELL\.gemini\antigravity\scratch\swimming-app\MovieBox-Pro-v2.9.0.apk"
    $apkDstLatest = "C:\Users\DELL\.gemini\antigravity\scratch\swimming-app\MovieBox-Pro.apk"
    $apkDstArtifact = "C:\Users\DELL\.gemini\antigravity\brain\533ae8b7-7647-4322-a82b-2eca465bb26c\MovieBox-Pro-v2.9.0.apk"
    Copy-Item $apkSrc $apkDst -Force
    Copy-Item $apkSrc $apkDstLatest -Force
    Copy-Item $apkSrc $apkDstArtifact -Force
    $file = Get-Item $apkDst
    Write-Output "Copied to $apkDst and $apkDstArtifact (Size: $($file.Length) bytes, Time: $($file.LastWriteTime))"
} else {
    Write-Output "BUILD FAILED with exit code $LASTEXITCODE"
}
