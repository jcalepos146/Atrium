#requires -Version 5.1
# Run from an ordinary Windows PowerShell shell. No network or real install needed.
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$scriptFile = Join-Path $PSScriptRoot 'update.ps1'
$original = $env:LOCALAPPDATA
$work = Join-Path ([IO.Path]::GetTempPath()) ([IO.Path]::GetRandomFileName())
$env:LOCALAPPDATA = $work
$homeDir = Join-Path $work 'Atrium'
$first = 'a' * 64
$second = 'b' * 64
$pointer = Join-Path $homeDir 'current.txt'
$old = Join-Path $homeDir 'previous.txt'
$marker = Join-Path $homeDir 'auto.enabled'
$mockState = @{ requests = 0 }
$mockState.digest = 'sha256:' + $second
$mockState.preview = $false
function Invoke-RestMethod {
    param($Uri, $Headers, $UserAgent, $TimeoutSec, $MaximumRedirection)
    if ($Uri -cne 'https://api.github.com/repos/jcalepos146/Atrium/releases/latest') { throw 'Unexpected endpoint' }
    $mockState.requests++
    return @{ draft = $false; prerelease = $mockState.preview; assets = @(
        @{ name = 'Atrium-Windows-x64.zip'; digest = $mockState.digest }
    ) }
}
function Assert-True([bool]$Value, [string]$Message) {
    if (-not $Value) { throw $Message }
}
function Assert-Fails([string]$Action, [string]$Expected) {
    try { & $scriptFile -Action $Action } catch {
        if ($_.Exception.Message -like "*$Expected*") { return }
        throw
    }
    throw "Expected failure for $Action"
}
try {
    foreach ($id in $first,$second) {
        $dir = Join-Path $homeDir "versions\$id"
        [void][IO.Directory]::CreateDirectory((Join-Path $dir 'site'))
        [IO.File]::WriteAllText((Join-Path $dir 'site\index.html'), 'html')
        [IO.File]::WriteAllText((Join-Path $dir 'Atrium.exe'), 'dummy')
    }
    [IO.File]::WriteAllText($pointer, $first)
    [IO.File]::WriteAllText((Join-Path $homeDir 'notes.txt'), 'kept')
    [IO.File]::WriteAllText((Join-Path $homeDir 'install.ps1'), @'
param($ExpectedSha256, $OnlyIfCurrent)
$live = Join-Path $PSScriptRoot 'current.txt'
if ([IO.File]::ReadAllText($live) -ne $OnlyIfCurrent) { throw 'Stale' }
if ($ExpectedSha256 -ne ('b' * 64)) { throw 'Unpinned' }
[IO.File]::WriteAllText((Join-Path $PSScriptRoot 'previous.txt'), $OnlyIfCurrent)
[IO.File]::WriteAllText($live, $ExpectedSha256)
'@)
    & $scriptFile -Action check
    Assert-True ($mockState.requests -eq 0) 'Network check without opt-in'
    & $scriptFile -Action auto-on
    & $scriptFile -Action check
    & $scriptFile -Action check
    Assert-True ($mockState.requests -eq 1) 'Daily rate limit'
    Assert-True ([IO.File]::ReadAllText($pointer) -eq $second) 'New version missing'
    & $scriptFile -Action update
    Assert-True ($mockState.requests -eq 2) 'Manual check blocked'
    & $scriptFile -Action rollback
    Assert-True ([IO.File]::ReadAllText($pointer) -eq $first) 'Rollback failed'
    Assert-True ([IO.File]::ReadAllText($old) -eq $second) 'Backup failed'
    Assert-True (-not [IO.File]::Exists($marker)) 'Automatic updates not disabled'
    & $scriptFile -Action auto-on
    & $scriptFile -Action auto-off
    Assert-True (-not [IO.File]::Exists($marker)) 'Opt-out failed'
    $mockState.preview = $true
    Assert-Fails update 'stable release'
    $mockState.preview = $false
    $mockState.digest = 'sha256:bad'
    Assert-Fails update 'digest'
    [IO.File]::WriteAllText($old, '..\outside')
    Assert-Fails rollback 'Invalid version'
    [IO.File]::WriteAllText($old, ('c' * 64))
    Assert-Fails rollback 'Incomplete installation'
    Assert-True ([IO.File]::ReadAllText($pointer) -eq $first) 'Failure changed active version'
    Assert-True ([IO.File]::ReadAllText((Join-Path $homeDir 'notes.txt')) -eq 'kept') 'Notes changed'
    Write-Output 'Windows update and rollback tests passed.'
} finally {
    $env:LOCALAPPDATA = $original
    if ([IO.Directory]::Exists($work)) { [IO.Directory]::Delete($work, $true) }
}
