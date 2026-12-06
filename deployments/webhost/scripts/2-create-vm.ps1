#Requires -RunAsAdministrator
# Creates the webhost VM in Hyper-V from Ubuntu's cloud image and the files in cloud-init/, on its
# own switch with NAT, and starts it. Run it once, after 1-prepare-host.ps1 and a restart.
$ErrorActionPreference = 'Stop'

$vmName = 'webhost'
$vmRoot = 'D:\HyperV'
$cpuCount = 4
$memoryBytes = 12GB
$diskBytes = 80GB
$switchName = 'webhost-nat'
$hostIp = '192.168.100.1'
$subnet = '192.168.100.0/24'

$imageUrl = 'https://cloud-images.ubuntu.com/releases/26.04/release/ubuntu-26.04-server-cloudimg-amd64.img'

$projectDir = Split-Path $PSScriptRoot
$cloudInitDir = Join-Path $projectDir 'cloud-init'
$image = Join-Path $projectDir '.cache\ubuntu-26.04-server-cloudimg-amd64.img'
$qemuImg = 'C:\Program Files\qemu\qemu-img.exe'
$publicKeyPath = Join-Path $env:USERPROFILE '.ssh\webhost_ed25519.pub'
$vmDir = Join-Path $vmRoot $vmName
$systemDisk = Join-Path $vmDir "$vmName.vhdx"
$seedDisk = Join-Path $vmDir "$vmName-seed.vhdx"

# cloud-init needs UTF-8 without a byte order mark, which Set-Content in Windows PowerShell adds
function Write-UnixTextFile($path, $text) {
  [IO.File]::WriteAllText($path, $text.Replace("`r`n", "`n"), (New-Object Text.UTF8Encoding $false))
}

function Read-TextFile($path) {
  Get-Content -Raw -Encoding UTF8 $path
}

$logDir = Join-Path $projectDir 'logs'
New-Item -ItemType Directory -Force $logDir | Out-Null
Start-Transcript -Path (Join-Path $logDir '2-create-vm.log') -Force

try {
  if (Get-VM -Name $vmName -ErrorAction SilentlyContinue) {
    throw "The VM '$vmName' already exists. Remove it in Hyper-V Manager to create it again."
  }
  # A key created in this elevated session would belong to the Administrators group, not to you
  if (-not (Test-Path $publicKeyPath)) {
    throw "The SSH key $publicKeyPath is missing. Create it in a terminal without elevation: " +
      "ssh-keygen -t ed25519 -f `"$($publicKeyPath -replace '\.pub$')`" -N '`"`"' -C webhost"
  }

  if (-not (Test-Path $image)) {
    'Downloading the Ubuntu image...'
    New-Item -ItemType Directory -Force (Split-Path $image) | Out-Null
    $ProgressPreference = 'SilentlyContinue'
    Invoke-WebRequest -UseBasicParsing $imageUrl -OutFile "$image.part"
    $checksumsFile = Join-Path (Split-Path $image) 'SHA256SUMS'
    Invoke-WebRequest -UseBasicParsing ($imageUrl -replace '[^/]+$', 'SHA256SUMS') -OutFile $checksumsFile
    $imageName = Split-Path $image -Leaf
    $expectedHash = ((Get-Content $checksumsFile) -match " \*?$([regex]::Escape($imageName))$" -split ' ')[0]
    $actualHash = (Get-FileHash "$image.part" -Algorithm SHA256).Hash.ToLower()
    if ($expectedHash -ne $actualHash) {
      throw "The downloaded image's checksum $actualHash differs from Ubuntu's $expectedHash"
    }
    Move-Item "$image.part" $image
  }

  New-Item -ItemType Directory -Force $vmDir | Out-Null
  Remove-Item $systemDisk, $seedDisk -ErrorAction SilentlyContinue

  'Converting the Ubuntu image to VHDX...'
  & $qemuImg convert -p -f qcow2 -O vhdx -o subformat=dynamic $image $systemDisk
  if ($LASTEXITCODE -ne 0) { throw "qemu-img could not convert the image: exit code $LASTEXITCODE" }
  # Hyper-V refuses sparse disk files, and qemu-img on Windows writes one
  fsutil sparse setflag $systemDisk 0 | Out-Null
  Resize-VHD -Path $systemDisk -SizeBytes $diskBytes

  'Writing the cloud-init files to the seed disk...'
  $publicKey = (Read-TextFile $publicKeyPath).Trim()
  $userData = (Read-TextFile (Join-Path $cloudInitDir 'user-data.yaml')).Replace('__SSH_PUBLIC_KEY__', $publicKey)
  New-VHD -Path $seedDisk -SizeBytes 64MB -Fixed | Out-Null
  $diskNumber = (Mount-VHD -Path $seedDisk -Passthru | Get-Disk).Number
  try {
    Initialize-Disk -Number $diskNumber -PartitionStyle MBR
    $partition = New-Partition -DiskNumber $diskNumber -UseMaximumSize
    # cloud-init reads its files at first boot from a volume labelled CIDATA
    Format-Volume -Partition $partition -FileSystem FAT32 -NewFileSystemLabel CIDATA -Confirm:$false | Out-Null
    $partition | Add-PartitionAccessPath -AssignDriveLetter
    $driveLetter = (Get-Partition -DiskNumber $diskNumber -PartitionNumber $partition.PartitionNumber).DriveLetter
    Write-UnixTextFile "${driveLetter}:\user-data" $userData
    Write-UnixTextFile "${driveLetter}:\meta-data" (Read-TextFile (Join-Path $cloudInitDir 'meta-data.yaml'))
    Write-UnixTextFile "${driveLetter}:\network-config" (Read-TextFile (Join-Path $cloudInitDir 'network-config.yaml'))
  } finally {
    Dismount-VHD -Path $seedDisk
  }

  'Creating the switch and the NAT...'
  if (-not (Get-VMSwitch -Name $switchName -ErrorAction SilentlyContinue)) {
    New-VMSwitch -Name $switchName -SwitchType Internal | Out-Null
  }
  $hostAdapter = Get-NetAdapter -Name "vEthernet ($switchName)"
  if (-not (Get-NetIPAddress -InterfaceIndex $hostAdapter.ifIndex -IPAddress $hostIp -ErrorAction SilentlyContinue)) {
    New-NetIPAddress -InterfaceIndex $hostAdapter.ifIndex -IPAddress $hostIp -PrefixLength 24 | Out-Null
  }
  if (-not (Get-NetNat -Name $switchName -ErrorAction SilentlyContinue)) {
    New-NetNat -Name $switchName -InternalIPInterfaceAddressPrefix $subnet | Out-Null
  }

  'Creating the VM...'
  New-VM -Name $vmName -Generation 2 -MemoryStartupBytes $memoryBytes -VHDPath $systemDisk -SwitchName $switchName -Path $vmRoot | Out-Null
  Set-VMMemory -VMName $vmName -DynamicMemoryEnabled $false
  Set-VMProcessor -VMName $vmName -Count $cpuCount
  # Ubuntu boots through a shim that the Microsoft UEFI CA signed, not Microsoft's Windows key
  Set-VMFirmware -VMName $vmName -EnableSecureBoot On -SecureBootTemplate MicrosoftUEFICertificateAuthority -FirstBootDevice (Get-VMHardDiskDrive -VMName $vmName)
  Add-VMHardDiskDrive -VMName $vmName -Path $seedDisk
  Set-VM -Name $vmName -AutomaticStartAction Start -AutomaticStartDelay 30 -AutomaticStopAction ShutDown -CheckpointType Production -AutomaticCheckpointsEnabled $false

  # The VM reaches the internet through the NAT, but not the home network or any other private
  # network. The most specific range wins, so its own subnet stays open.
  foreach ($privateRange in '10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16') {
    Add-VMNetworkAdapterAcl -VMName $vmName -RemoteIPAddress $privateRange -Direction Both -Action Deny
  }
  Add-VMNetworkAdapterAcl -VMName $vmName -RemoteIPAddress $subnet -Direction Both -Action Allow

  Start-VM -Name $vmName
  "Done. The VM is starting at 192.168.100.10; cloud-init needs a few minutes to set it up."
} finally {
  Stop-Transcript
}
