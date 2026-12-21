#requires -Version 5.1
# Run offline under Windows PowerShell. Use temporary app data and a synthetic release.
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
Add-Type -AssemblyName System.IO.Compression.FileSystem
$installer = (Resolve-Path (Join-Path $PSScriptRoot '..\..\install.ps1')).Path
$before = $env:LOCALAPPDATA
$test = Join-Path ([IO.Path]::GetTempPath()) ("Atrium test " + [Guid]::NewGuid().ToString('N'))
function Assert-Result([bool]$Condition, [string]$Message) {
    if (-not $Condition) { throw $Message }
}
function New-Package([string]$Label) {
    $zip = Join-Path $test "$Label.zip"
    [IO.File]::WriteAllText("$inputDir\site\index.html", $Label)
    [IO.Compression.ZipFile]::CreateFromDirectory($inputDir, $zip)
    $hash = (Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash.ToLowerInvariant()
    [IO.File]::WriteAllText("$zip.sha256", "$hash  $Label.zip")
    return $hash
}
function Assert-Rejected([scriptblock]$Operation, [string]$Message) {
    $rejected = $false
    try { & $Operation } catch { $rejected = $_.Exception.Message -like "*$Message*" }
    Assert-Result $rejected "Expected rejection containing '$Message'"
}
try {
    $env:LOCALAPPDATA = $test
    $root = Join-Path $test 'Atrium'
    $inputDir = Join-Path $test 'input'
    [void][IO.Directory]::CreateDirectory("$inputDir\site")
    [void][IO.Directory]::CreateDirectory($root)
    [IO.File]::WriteAllText("$root\notes.txt",'keep')
    [IO.File]::WriteAllText("$inputDir\update.ps1",'param($Action) Write-Output $Action')
    [IO.File]::Copy($installer,"$inputDir\install.ps1")
    [IO.File]::Copy("$env:SystemRoot\System32\where.exe","$inputDir\Atrium.exe")
    $v1 = New-Package 'first'
    $v2 = New-Package 'second'
    $null = New-Package 'corrupt'
    [IO.File]::AppendAllText("$test\corrupt.zip",'changed')
    Assert-Rejected { & $installer -ArchivePath "$test\corrupt.zip" } 'checksum mismatch'
    Assert-Result (-not (Test-Path "$root\current.txt")) 'Corrupt archive activated'
    & $installer -ArchivePath "$test\first.zip" -ExpectedSha256 $v1
    & $installer -ArchivePath "$test\first.zip"
    Assert-Result ([IO.File]::ReadAllText("$root\current.txt") -ceq $v1) 'Initial pointer'
    Assert-Rejected { & $installer -ArchivePath "$test\second.zip" -OnlyIfCurrent $v2 } 'version changed'
    Assert-Rejected { & $installer -ArchivePath "$test\second.zip" -ExpectedSha256 $v1 } 'checksum mismatch'
    Assert-Result ([IO.File]::ReadAllText("$root\current.txt") -ceq $v1) 'Rejected update changed pointer'
    & "$root\install.ps1" -ArchivePath "$test\second.zip" -OnlyIfCurrent $v1
    Assert-Result ([IO.File]::ReadAllText("$root\current.txt") -ceq $v2) 'Activation'
    Assert-Result ([IO.File]::ReadAllText("$root\previous.txt") -ceq $v1) 'Previous pointer'
    Assert-Result ([IO.File]::ReadAllText("$root\versions\$v1\site\index.html") -ceq 'first') 'Previous build overwritten'
    # where.exe looks up the launch argument in the working directory.
    [IO.File]::WriteAllText("$test\launch.cmd",'@exit /b 0')
    Push-Location $test
    try {
        $found = & "$root\Atrium.cmd" launch
        Assert-Result (($LASTEXITCODE -eq 0) -and ($found -contains "$test\launch.cmd")) 'Stable launcher'
        Assert-Result ((& "$root\Atrium.cmd" auto-on) -eq 'auto-on') 'Updater dispatch'
    } finally { Pop-Location }
    [IO.File]::WriteAllText("$root\versions\$v1\extra.txt",'keep')
    & "$root\install.ps1" -Uninstall
    Assert-Result (-not (Test-Path "$root\Atrium.cmd")) 'Launcher remains'
    Assert-Result (-not (Test-Path "$root\versions\$v2")) 'Managed files remain'
    Assert-Result (Test-Path "$root\versions\$v1\extra.txt") 'Extra file was removed'
    Assert-Result ([IO.File]::ReadAllText("$root\notes.txt") -ceq 'keep') 'Personal data lost'
    Write-Host 'Offline installer checks passed'
} finally {
    $env:LOCALAPPDATA = $before
    if ([IO.Directory]::Exists($test)) { [IO.Directory]::Delete($test,$true) }
}
