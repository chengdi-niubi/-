
$ErrorActionPreference = "Stop"
$scriptPath = Split-Path -Parent $MyInvocation.MyCommand.Path
$inPath = Join-Path $scriptPath "all_strings.txt"
$outPath = Join-Path $scriptPath "calculation_strings.txt"

$lines = Get-Content $inPath
$writer = New-Object System.IO.StreamWriter($outPath)

$keywords = @(
    "profit", "holding", "share", "cost", "nav", "change", "calculate", 
    "daily", "fund", "amount", "value", "return", "yield", 
    "estimate", "actual", "gross", "net", "investment", 
    "purchase", "position", "portfolio", "asset"
)

foreach ($line in $lines) {
    $found = $false
    foreach ($kw in $keywords) {
        if ($line.ToLower().Contains($kw.ToLower())) {
            $found = $true
            break
        }
    }
    if ($found) {
        $writer.WriteLine($line)
    }
}

$writer.Close()

Write-Host "已保存找到的计算相关字符串到 $($outPath)" -ForegroundColor Green

