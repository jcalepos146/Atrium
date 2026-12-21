#requires -Version 5.1
<#
.SYNOPSIS
Install the public Windows x64 release for this user, or remove its managed files.
.DESCRIPTION
Run .\install.ps1 to download the official archive and its SHA-256 sidecar.
For offline installation use -ArchivePath with a trusted ZIP and sibling .sha256.
Use -ExpectedSha256 for a separately pinned digest. Run .\install.ps1 -Uninstall
with the app closed to remove installed versions. Browser data remains untouched.
#>
[CmdletBinding(DefaultParameterSetName='Install')]
param(
    [Parameter(ParameterSetName='Install')][string]$ArchivePath,
    [Parameter(ParameterSetName='Install')][ValidatePattern('^[a-fA-F0-9]{64}$')][string]$ExpectedSha256,
    [Parameter(ParameterSetName='Install')][ValidatePattern('^[a-fA-F0-9]{64}$')][string]$OnlyIfCurrent,
    [Parameter(ParameterSetName='Remove', Mandatory=$true)][switch]$Uninstall
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
if ($env:OS -ne 'Windows_NT' -or -not [Environment]::Is64BitOperatingSystem) {
    throw 'Atrium requires a 64-bit Windows system.'
}
$root = Join-Path $env:LOCALAPPDATA 'Atrium'
$versions = Join-Path $root 'versions'
$owner = Join-Path $root '.atrium-portable'
$identity = 'jcalepos146/Atrium/portable-v1'
$managed = @('Atrium.cmd','install.ps1','update.ps1','current.txt','previous.txt',
             'auto.enabled','update-available.txt','last-check.txt')
$launcher = @'
@echo off
setlocal DisableDelayedExpansion
if /i "%~1"=="uninstall" goto remove
for %%A in (update rollback auto-on auto-off) do if /i "%~1"=="%%A" (
    "%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -File "%~dp0update.ps1" -Action %%A
    exit /b
)
if not "%~1"=="" if /i not "%~1"=="launch" exit /b 2
set "version="
set /p "version="<"%~dp0current.txt"
set version | "%SystemRoot%\System32\findstr.exe" /r /x "version=[0-9a-f][0-9a-f]*" >nul || exit /b 1
if not defined version exit /b 1
if exist "%~dp0auto.enabled" start "" /b "%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -File "%~dp0update.ps1" -Action check
"%~dp0versions\%version%\Atrium.exe" launch
exit /b
:remove
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -File "%~dp0install.ps1" -Uninstall
'@

function Assert-PlainPath([string]$Path) {
    if ([IO.File]::Exists($Path) -or [IO.Directory]::Exists($Path)) {
        if ([IO.File]::GetAttributes($Path) -band [IO.FileAttributes]::ReparsePoint) {
            throw "Refusing to modify a linked path: $Path"
        }
    }
}

function Set-ManagedFile([string]$Name, [byte[]]$Bytes) {
    $path = Join-Path $root $Name
    $temp = Join-Path $work $Name
    [IO.File]::WriteAllBytes($temp, $Bytes)
    if ([IO.File]::Exists($path)) {
        [IO.File]::Replace($temp, $path, (Join-Path $work "backup-$Name"))
    } else {
        [IO.File]::Move($temp, $path)
    }
}

function Remove-InstalledVersion([string]$Folder) {
    # Uninstall only files listed by this installer. Keep additions and external links.
    Assert-PlainPath $Folder
    $inventory = Join-Path $Folder '.atrium-files'
    if (-not [IO.File]::Exists($inventory)) { return }
    Assert-PlainPath $inventory
    $parents = @{}
    foreach ($name in [IO.File]::ReadAllLines($inventory)) {
        if ($name -match '(^|/)([.]{0,2}|[^/]*[ .])(/|$)|[:\\\x00-\x1f]') { throw 'Invalid installed path.' }
        $file = $Folder
        foreach ($part in $name.Split('/')) {
            $file = Join-Path $file $part
            Assert-PlainPath $file
            if ([IO.Directory]::Exists($file)) { $parents[$file] = $true }
        }
        if ([IO.File]::Exists($file)) { [IO.File]::Delete($file) }
    }
    foreach ($dir in ($parents.Keys | Sort-Object Length -Descending)) {
        if (-not [IO.Directory]::GetFileSystemEntries($dir).Length) { [IO.Directory]::Delete($dir) }
    }
    [IO.File]::Delete($inventory)
    if (-not [IO.Directory]::GetFileSystemEntries($Folder).Length) { [IO.Directory]::Delete($Folder) }
}

if ($Uninstall -and -not [IO.File]::Exists($owner)) { return }
Assert-PlainPath $root
[void][IO.Directory]::CreateDirectory($root)
$lockPath = Join-Path $root 'install.lock'
Assert-PlainPath $lockPath
$lock = [IO.File]::Open($lockPath,'OpenOrCreate','ReadWrite','None')
$work = Join-Path $root ([Guid]::NewGuid().ToString('N'))
try {
    Assert-PlainPath $owner
    Assert-PlainPath $versions
    foreach ($name in $managed) { Assert-PlainPath (Join-Path $root $name) }
    if ([IO.File]::Exists($owner)) {
        if ([IO.File]::ReadAllText($owner) -cne $identity) { throw 'Unknown installation marker.' }
    } else {
        foreach ($name in ($managed + 'versions')) {
            if (Test-Path -LiteralPath (Join-Path $root $name)) {
                throw 'Existing files conflict with this installation. No files were replaced.'
            }
        }
    }
    if ($Uninstall) {
        if ([IO.Directory]::Exists($versions)) {
            foreach ($dir in [IO.Directory]::GetDirectories($versions)) {
                if ([IO.Path]::GetFileName($dir) -cmatch '^[a-f0-9]{64}$') { Remove-InstalledVersion $dir }
            }
            if (-not [IO.Directory]::GetFileSystemEntries($versions).Length) { [IO.Directory]::Delete($versions) }
        }
        foreach ($name in $managed) { [IO.File]::Delete((Join-Path $root $name)) }
        if (-not [IO.Directory]::Exists($versions)) { [IO.File]::Delete($owner) }
        Write-Host 'Atrium removed. Personal files and browser data were kept.'
        return
    }
    $currentFile = Join-Path $root 'current.txt'
    $current = ''
    if ([IO.File]::Exists($currentFile)) {
        $current = [IO.File]::ReadAllText($currentFile).Trim()
        if ($current -cnotmatch '^[a-f0-9]{64}$') { throw 'Invalid active version.' }
    }
    if ($OnlyIfCurrent -and $current -ne $OnlyIfCurrent) { throw 'Active version changed. Update cancelled.' }
    [void][IO.Directory]::CreateDirectory($work)
    $zip = Join-Path $work 'package.zip'
    $sum = "$zip.sha256"
    if ($ArchivePath) {
        $source = (Get-Item -LiteralPath $ArchivePath).FullName
        [IO.File]::Copy($source, $zip)
        [IO.File]::Copy("$source.sha256", $sum)
    } else {
        $url = 'https://github.com/jcalepos146/Atrium/releases/latest/download/Atrium-Windows-x64.zip'
        [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
        Invoke-WebRequest -UseBasicParsing -Uri "$url.sha256" -OutFile $sum
        Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $zip
    }
    $digest = (Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash.ToLowerInvariant()
    if ([IO.File]::ReadAllText($sum).Trim() -notmatch '^([a-f0-9]{64})(?:[ \t]+\*?[^\r\n]+)?$') {
        throw 'Invalid checksum file.'
    }
    if ($Matches[1] -ne $digest -or ($ExpectedSha256 -and $digest -ne $ExpectedSha256)) {
        throw 'Release checksum mismatch.'
    }
    $target = Join-Path $versions $digest
    Assert-PlainPath $target
    if ([IO.Directory]::Exists($target)) {
        if (-not [IO.File]::Exists((Join-Path $target '.atrium-files'))) { throw 'Unmanaged version folder.' }
    } else {
        Add-Type -AssemblyName System.IO.Compression.FileSystem
        $payload = Join-Path $work 'payload'
        $archive = [IO.Compression.ZipFile]::OpenRead($zip)
        try {
            $names = [Collections.Generic.List[string]]::new()
            foreach ($entry in $archive.Entries) {
                $name = $entry.FullName.Replace('\','/')
                $directory = $name.EndsWith('/')
                if ($directory) { $name = $name.TrimEnd('/') }
                if ($name -match '(^|/)([.]{0,2}|[^/]*[ .])(/|$)|[:\\\x00-\x1f]' -or $name -eq '.atrium-files') {
                    throw "Unsafe ZIP entry: $name"
                }
                if (-not $directory) { $names.Add($name) }
            }
            foreach ($name in @('Atrium.exe','site/index.html','install.ps1','update.ps1')) {
                if (-not $names.Contains($name)) { throw "Missing release file: $name" }
            }
        } finally { $archive.Dispose() }
        [IO.Compression.ZipFile]::ExtractToDirectory($zip, $payload)
        [IO.File]::WriteAllLines((Join-Path $payload '.atrium-files'),$names.ToArray())
        if (-not [IO.File]::Exists($owner)) { [IO.File]::WriteAllText($owner,$identity) }
        [void][IO.Directory]::CreateDirectory($versions)
        [IO.Directory]::Move($payload, $target)
    }
    foreach ($name in @('install.ps1','update.ps1','Atrium.exe','site/index.html')) {
        $path = Join-Path $target $name
        Assert-PlainPath $path
        if (-not [IO.File]::Exists($path)) { throw "Incomplete version: $name" }
    }
    foreach ($name in @('install.ps1','update.ps1')) {
        Set-ManagedFile $name ([IO.File]::ReadAllBytes((Join-Path $target $name)))
    }
    Set-ManagedFile 'Atrium.cmd' ([Text.Encoding]::ASCII.GetBytes(($launcher -replace '\r?\n',"`r`n") + "`r`n"))
    if ($current -and $current -ne $digest) {
        Set-ManagedFile 'previous.txt' ([Text.Encoding]::ASCII.GetBytes($current))
    }
    Set-ManagedFile 'current.txt' ([Text.Encoding]::ASCII.GetBytes($digest))
    Write-Host "Installed Atrium. Launch with: & `"$root\Atrium.cmd`""
} finally {
    $lock.Dispose()
    if ([IO.Directory]::Exists($work)) { [IO.Directory]::Delete($work,$true) }
}
