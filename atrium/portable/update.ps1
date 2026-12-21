#requires -Version 5.1
<#
.SYNOPSIS
    Maintain a per-user public Atrium installation. Automatic updates are opt-in.
.DESCRIPTION
    Atrium.cmd update checks the official stable release now. Atrium.cmd auto-on
    enables a daily background check on launch. Atrium.cmd auto-off disables it.
    Atrium.cmd rollback switches to the previous local application and disables
    background updates. Close the old application and reopen to use a new version.
    No scheduled task, service, or administrative privileges are needed.
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [ValidateSet('update','rollback','auto-on','auto-off','check')]
    [string]$Action
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$root = Join-Path $env:LOCALAPPDATA 'Atrium'
$enabled = Join-Path $root 'auto.enabled'
$last = Join-Path $root 'last-check.txt'
$current = Join-Path $root 'current.txt'
$previous = Join-Path $root 'previous.txt'
$lockFile = Join-Path $root 'install.lock'
$installer = Join-Path $root 'install.ps1'
$versions = Join-Path $root 'versions'

function Assert-RegularPath([string]$Path) {
    if (Test-Path -LiteralPath $Path) {
        if ((Get-Item -Force -LiteralPath $Path).Attributes -band [IO.FileAttributes]::ReparsePoint) {
            throw "Refusing redirected path $Path"
        }
    }
}

function Read-Version([string]$Pointer) {
    Assert-RegularPath $Pointer
    $id = [IO.File]::ReadAllText($Pointer).Trim()
    if ($id -cnotmatch '^[a-f0-9]{64}$') { throw "Invalid version in $Pointer" }
    $folder = Join-Path $versions $id
    Assert-RegularPath $folder
    Assert-RegularPath (Join-Path $folder 'site')
    foreach ($name in 'Atrium.exe','site\index.html') {
        $file = Join-Path $folder $name
        Assert-RegularPath $file
        if (-not [IO.File]::Exists($file)) { throw "Incomplete installation $id" }
    }
    return $id
}

foreach ($path in $root,$lockFile,$versions,$enabled,$last,$installer) {
    Assert-RegularPath $path
}
$lock = [IO.File]::Open($lockFile, [IO.FileMode]::OpenOrCreate, [IO.FileAccess]::ReadWrite, [IO.FileShare]::None)
try {
    if ($Action -eq 'auto-off') {
        [IO.File]::Delete($enabled)
        return
    }
    $installed = Read-Version $current
    if ($Action -eq 'auto-on') {
        [IO.File]::WriteAllText($enabled, 'Official stable releases only')
        return
    }
    if ($Action -eq 'rollback') {
        $restore = Read-Version $previous
        if ($installed -eq $restore) { throw 'No different version available.' }
        [IO.File]::Delete($enabled)
        # Atomically replace the active pointer. The backup permits toggling back.
        $backup = Join-Path $root ([IO.Path]::GetRandomFileName())
        [IO.File]::Replace($previous, $current, $backup)
        [IO.File]::Move($backup, $previous)
        Write-Output "Restored $restore. Automatic updates are off. Reopen Atrium."
        return
    }
    if ($Action -eq 'check') {
        if (-not [IO.File]::Exists($enabled)) { return }
        if ([IO.File]::Exists($last) -and [IO.File]::GetLastWriteTimeUtc($last) -gt [DateTime]::UtcNow.AddDays(-1)) {
            return
        }
        # Rate-limit failed checks too. An explicit update always bypasses this timer.
        [IO.File]::WriteAllText($last, [DateTime]::UtcNow.ToString('o'))
    }
} finally {
    $lock.Dispose()
}

# Release metadata supplies the expected digest. Never execute scripts or follow
# arbitrary asset URLs from that response. The installer uses its fixed endpoint,
# verifies both the release checksum file and this independent digest, and locks
# the current pointer before activating the verified package.
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$release = Invoke-RestMethod -Uri 'https://api.github.com/repos/jcalepos146/Atrium/releases/latest' -UserAgent 'Atrium-Windows-Updater' -TimeoutSec 20 -MaximumRedirection 0 -Headers @{
    Accept = 'application/vnd.github+json'
}
if ($release.draft -ne $false -or $release.prerelease -ne $false) { throw 'Expected a stable release.' }
$assets = @($release.assets | Where-Object { $_.name -ceq 'Atrium-Windows-x64.zip' })
if ($assets.Count -ne 1 -or $assets[0].digest -cnotmatch '^sha256:[a-f0-9]{64}$') {
    throw 'Missing or invalid official Windows release digest.'
}
$expected = $assets[0].digest.Substring(7)
if ($expected -eq $installed) {
    Write-Output 'Atrium is current.'
    return
}
if ($Action -eq 'check' -and -not [IO.File]::Exists($enabled)) { return }
& $installer -ExpectedSha256 $expected -OnlyIfCurrent $installed
if ((Read-Version $current) -ne $expected) { throw 'The new release was not activated.' }
Write-Output 'Update installed. Reopen Atrium to use it.'
