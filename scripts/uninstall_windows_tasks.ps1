<#
.SYNOPSIS
  一键卸载读书选题雷达的 Windows 计划任务。
#>
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
foreach ($name in @('ReadingTopicRadar-Daily', 'ReadingTopicRadar-Weekly')) {
    if (Get-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue) {
        Unregister-ScheduledTask -TaskName $name -Confirm:$false
        Write-Host "已卸载计划任务: $name" -ForegroundColor Yellow
    } else {
        Write-Host "未找到计划任务: $name" -ForegroundColor DarkGray
    }
}
