#Requires -RunAsAdministrator
# Prepares Windows for the webhost VM: installs QEMU for its qemu-img, turns on Hyper-V, lets the
# current user manage VMs without elevation, and keeps the computer from sleeping. Restart after it.
$ErrorActionPreference = 'Stop'

$logDir = Join-Path (Split-Path $PSScriptRoot) 'logs'
New-Item -ItemType Directory -Force $logDir | Out-Null
Start-Transcript -Path (Join-Path $logDir '1-prepare-host.log') -Force

try {
  if (-not (Test-Path 'C:\Program Files\qemu\qemu-img.exe')) {
    winget install --id SoftwareFreedomConservancy.QEMU -e --silent --accept-source-agreements --accept-package-agreements
    if ($LASTEXITCODE -ne 0) { throw "winget could not install QEMU: exit code $LASTEXITCODE" }
  }

  Enable-WindowsOptionalFeature -Online -FeatureName Microsoft-Hyper-V-All -All -NoRestart | Out-Null

  # S-1-5-32-578 is the Hyper-V Administrators group, whose name depends on the Windows language
  $hyperVAdmins = Get-LocalGroup -SID 'S-1-5-32-578'
  $userName = [Security.Principal.WindowsIdentity]::GetCurrent().Name
  try {
    Add-LocalGroupMember -Group $hyperVAdmins -Member $userName
  } catch [Microsoft.PowerShell.Commands.MemberExistsException] {}

  powercfg /change standby-timeout-ac 0
  powercfg /change hibernate-timeout-ac 0

  'Done. Restart Windows to finish turning on Hyper-V.'
} finally {
  Stop-Transcript
}
