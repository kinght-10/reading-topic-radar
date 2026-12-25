<#
.SYNOPSIS
  一键注册 Windows 任务计划程序：每日 21:00 零 Token 采集 + 每周六 06:00 全量采集与简报。
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts/install_windows_tasks.ps1
  powershell -ExecutionPolicy Bypass -File scripts/install_windows_tasks.ps1 -Push
#>
[CmdletBinding()]
param(
    [string]$DailyTime = '21:00',
    [string]$WeeklyTime = '06:00',
    [int]$ScanLimit = 66,
    [switch]$Push,
    [switch]$SkipDailyBuild
)

$ErrorActionPreference = 'Stop'
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$Runner = Join-Path $RepoRoot 'scripts\run_radar_task.ps1'

$psExe = if (Get-Command pwsh -ErrorAction SilentlyContinue) { 'pwsh.exe' } else { 'powershell.exe' }
$pushFlag = if ($Push) { ' -Push' } else { '' }
$dailyBuildFlag = if ($SkipDailyBuild) { '' } else { ' -Build' }

$settings = New-ScheduledTaskSettingsSet `
    -StartWhenAvailable `
    -AllowStartIfOnBatteries `
    -DontStopIfGoingOnBatteries `
    -ExecutionTimeLimit (New-TimeSpan -Minutes 45) `
    -MultipleInstances IgnoreNew

$dailyArgs = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$Runner`" -Mode daily$dailyBuildFlag$pushFlag"
$dailyAction = New-ScheduledTaskAction -Execute $psExe -Argument $dailyArgs -WorkingDirectory $RepoRoot
$dailyTrigger = New-ScheduledTaskTrigger -Daily -At $DailyTime

Register-ScheduledTask `
    -TaskName 'ReadingTopicRadar-Daily' `
    -Action $dailyAction `
    -Trigger $dailyTrigger `
    -Settings $settings `
    -Description '读书选题雷达：每日零 Token 采集与周榜刷新' `
    -Force | Out-Null

$weeklyArgs = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$Runner`" -Mode weekly -ScanLimit $ScanLimit -Build$pushFlag"
$weeklyAction = New-ScheduledTaskAction -Execute $psExe -Argument $weeklyArgs -WorkingDirectory $RepoRoot
$weeklyTrigger = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Saturday -At $WeeklyTime

Register-ScheduledTask `
    -TaskName 'ReadingTopicRadar-Weekly' `
    -Action $weeklyAction `
    -Trigger $weeklyTrigger `
    -Settings $settings `
    -Description '读书选题雷达：每周全量采集、审阅简报与网页更新' `
    -Force | Out-Null

Write-Host '已注册以下 Windows 计划任务：' -ForegroundColor Green
Write-Host "  1. ReadingTopicRadar-Daily  -> 每天 $DailyTime (Build=$(-not $SkipDailyBuild), Push=$Push)"
Write-Host "  2. ReadingTopicRadar-Weekly -> 每周六 $WeeklyTime (ScanLimit=$ScanLimit, Build=True, Push=$Push)"
Write-Host '提示：若电脑休眠错过时间，唤醒后会自动补跑（StartWhenAvailable）。'
