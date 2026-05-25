
$ErrorActionPreference = "Stop"
$scriptPath = Split-Path -Parent $MyInvocation.MyCommand.Path
$soPath = Join-Path $scriptPath "apk_decompiled\lib\arm64-v8a\libapp.so"

Write-Host "正在读取文件..." -ForegroundColor Green

$bytes = [System.IO.File]::ReadAllBytes($soPath)
Write-Host "文件大小: $($bytes.Length) 字节" -ForegroundColor Yellow

$result = @()
$currentStr = ""

for ($i = 0; $i -lt $bytes.Length; $i++) {
    $b = $bytes[$i]
    if ($b -ge 32 -and $b -le 126) {
        $currentStr += [char]$b
    } else {
        if ($currentStr.Length -ge 4) {
            $result += $currentStr
        }
        $currentStr = ""
    }
}

if ($currentStr.Length -ge 4) {
    $result += $currentStr
}

Write-Host ""
Write-Host "=== 所有包含'profit'的字符串 ===" -ForegroundColor Cyan
foreach ($s in $result) {
    if ($s.ToLower().Contains("profit")) {
        Write-Host $s
    }
}

Write-Host ""
Write-Host "=== 所有包含'holding'的字符串 ===" -ForegroundColor Cyan
foreach ($s in $result) {
    if ($s.ToLower().Contains("holding")) {
        Write-Host $s
    }
}

Write-Host ""
Write-Host "=== 所有包含'share'的字符串 ===" -ForegroundColor Cyan
foreach ($s in $result) {
    if ($s.ToLower().Contains("share")) {
        Write-Host $s
    }
}

Write-Host ""
Write-Host "=== 所有包含'cost'的字符串 ===" -ForegroundColor Cyan
foreach ($s in $result) {
    if ($s.ToLower().Contains("cost")) {
        Write-Host $s
    }
}

Write-Host ""
Write-Host "=== 所有包含'nav'的字符串 ===" -ForegroundColor Cyan
foreach ($s in $result) {
    if ($s.ToLower().Contains("nav")) {
        Write-Host $s
    }
}

Write-Host ""
Write-Host "=== 所有包含'change'的字符串 ===" -ForegroundColor Cyan
foreach ($s in $result) {
    if ($s.ToLower().Contains("change")) {
        Write-Host $s
    }
}

Write-Host ""
Write-Host "=== 所有包含'daily'的字符串 ===" -ForegroundColor Cyan
foreach ($s in $result) {
    if ($s.ToLower().Contains("daily")) {
        Write-Host $s
    }
}

Write-Host ""
Write-Host "=== 所有包含'calculate'或'calc'的字符串 ===" -ForegroundColor Cyan
foreach ($s in $result) {
    if ($s.ToLower().Contains("calculate") -or $s.ToLower().Contains("calc")) {
        Write-Host $s
    }
}

Write-Host ""
Write-Host "=== 所有包含'fund'的字符串（前100个） ===" -ForegroundColor Cyan
$count = 0
foreach ($s in $result) {
    if ($s.ToLower().Contains("fund")) {
        Write-Host $s
        $count++
        if ($count -ge 100) {
            break
        }
    }
}

