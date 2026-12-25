<#
.SYNOPSIS
  读书选题雷达本机定时任务执行脚本（供 Windows 任务计划程序或手动调用）。
.EXAMPLE
  pwsh -File scripts/run_radar_task.ps1 -Mode daily -Build
  pwsh -File scripts/run_radar_task.ps1 -Mode weekly -Build -Push
#>
[CmdletBinding()]
param(
    [ValidateSet('daily', 'weekly')]
    [string]$Mode = 'daily',
    [switch]$Build,
    [switch]$Push,
    [int]$ScanLimit = 66,
    [string]$PythonVersion = '3.11'
)

$ErrorActionPreference = 'Continue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$env:PYTHONUTF8 = '1'
$env:PYTHONIOENCODING = 'utf-8'

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$WorkDir = Join-Path $RepoRoot 'work'
New-Item -ItemType Directory -Force -Path $WorkDir | Out-Null
$LogFile = Join-Path $WorkDir ("task_{0}.log" -f $Mode)

function Write-Log {
    param([string]$Message)
    $line = "[{0}] {1}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $Message
    $line | Tee-Object -FilePath $LogFile -Append
}

function Resolve-Python {
    if (Get-Command py -ErrorAction SilentlyContinue) {
        return @{ Exe = 'py'; Prefix = @("-$PythonVersion", '-X', 'utf8') }
    }
    if (Get-Command python -ErrorAction SilentlyContinue) {
        return @{ Exe = 'python'; Prefix = @('-X', 'utf8') }
    }
    throw '未找到 Python（需要 py -3.11 或 python 在 PATH 中）'
}

Push-Location $RepoRoot
try {
    $py = Resolve-Python
    Write-Log "=== 开始执行 $Mode 任务 (Build=$Build, Push=$Push, ScanLimit=$ScanLimit) ==="

    if ($Mode -eq 'daily') {
        $collectArgs = $py.Prefix + @('outputs/radar/daily_collect.py')
    } else {
        $collectArgs = $py.Prefix + @('outputs/radar/pipeline.py', '--collect', '--scan-limit', "$ScanLimit", '--digest')
    }

    & $py.Exe @collectArgs 2>&1 | Tee-Object -FilePath $LogFile -Append
    $collectExit = $LASTEXITCODE
    Write-Log "采集阶段完成，退出码: $collectExit"

    $buildExit = 0
    if ($Build -or $Push) {
        $buildArgs = $py.Prefix + @('outputs/radar/pipeline.py', '--build')
        if ($Push) { $buildArgs += '--push' }
        & $py.Exe @buildArgs 2>&1 | Tee-Object -FilePath $LogFile -Append
        $buildExit = $LASTEXITCODE
        Write-Log "构建/推送阶段完成，退出码: $buildExit"
    }

    if ($collectExit -ne 0 -and $buildExit -ne 0) {
        Write-Log "任务异常结束 (collect=$collectExit, build=$buildExit)"
        exit 1
    }
    Write-Log "=== $Mode 任务结束 ==="
    exit $buildExit
} finally {
    Pop-Location
}
