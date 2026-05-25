
$ErrorActionPreference = "Stop"
$scriptPath = Split-Path -Parent $MyInvocation.MyCommand.Path
$soPath = Join-Path $scriptPath "apk_decompiled\lib\arm64-v8a\libapp.so"
$outputPath = Join-Path $scriptPath "app_strings.txt"
$searchPath = Join-Path $scriptPath "search_results.txt"

Write-Host "正在读取文件: $soPath" -ForegroundColor Green

if (-not (Test-Path $soPath)) {
    Write-Host "文件不存在！" -ForegroundColor Red
    exit 1
}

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

Write-Host "提取了 $($result.Count) 个字符串" -ForegroundColor Green

# 保存到文件
$result | Out-File -FilePath $outputPath -Encoding UTF8
Write-Host "已保存到: $outputPath" -ForegroundColor Yellow

# 搜索关键词
Write-Host ""
Write-Host "=== 搜索结果 ===" -ForegroundColor Cyan
$keywords = @("profit", "share", "cost", "nav", "change", "calc", "fund", "holding", "daily", "Fund", "Holding")

$searchResults = @()
foreach ($s in $result) {
    $found = $false
    foreach ($kw in $keywords) {
        if ($s.ToLower().Contains($kw.ToLower())) {
            $found = $true
            break
        }
    }
    if ($found) {
        Write-Host $s
        $searchResults += $s
    }
}

# 保存搜索结果到单独文件
$searchResults | Out-File -FilePath $searchPath -Encoding UTF8
Write-Host ""
Write-Host "搜索结果已保存到: $searchPath" -ForegroundColor Yellow

