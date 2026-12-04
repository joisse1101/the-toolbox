# hook-write.ps1: the Claude PreToolUse hook of the sensitive-info guard, for Write, Edit and MultiEdit.
# Works on Windows PowerShell 5.1 and later.
#
# Claude Code passes the call as JSON on standard input (tool_name, tool_input, cwd). The hook scans the text that would be written
# (content, new_string, or each edits[].new_string) with Find-ProtectMatch.
#   - A target path that git ignores is allowed, because real values the rule moves out of tracked files need somewhere to live.
#   - A match exits 2 and writes file, line and kind plus the rewrite instruction to standard error. It never prints matched text.
#   - A clean call adds no output and exits 0.
# The list path comes from JOIS_PROTECT_TERMS, else ~/.claude/pii-terms.txt (see Protect-Common.ps1).

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'Protect-Common.ps1')

function Read-StdinText {
    $reader = New-Object System.IO.StreamReader([Console]::OpenStandardInput(), (New-Object System.Text.UTF8Encoding($false)))
    try { return $reader.ReadToEnd() } finally { $reader.Dispose() }
}

function Get-ExistingFolder {
    param([string]$Path)
    $dir = [System.IO.Path]::GetDirectoryName($Path)
    while ($dir -and -not (Test-Path -LiteralPath $dir -PathType Container)) { $dir = [System.IO.Path]::GetDirectoryName($dir) }
    return $dir
}

# True when git ignores the target. A target outside any repository, or git missing, is not ignored.
function Test-GitIgnored {
    param([string]$FullPath)
    $dir = Get-ExistingFolder -Path $FullPath
    if (-not $dir) { return $false }
    if (-not (Get-Command git -ErrorAction SilentlyContinue)) { return $false }
    $saved = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        & git -C $dir check-ignore -q -- $FullPath 2>$null
        return ($LASTEXITCODE -eq 0)
    } finally {
        $ErrorActionPreference = $saved
    }
}

function Get-InputProperty {
    param($Object, [string]$Name)
    if ($null -eq $Object) { return $null }
    $prop = $Object.PSObject.Properties[$Name]
    if ($prop) { return $prop.Value }
    return $null
}

try {
    $call = (Read-StdinText) | ConvertFrom-Json
} catch {
    [Console]::Error.WriteLine('protect: the hook could not read the call JSON, so nothing was checked.')
    exit 0
}

$toolInput = Get-InputProperty $call 'tool_input'
$filePath = [string](Get-InputProperty $toolInput 'file_path')
$texts = @()
foreach ($name in @('content', 'new_string')) {
    $value = Get-InputProperty $toolInput $name
    if ($null -ne $value) { $texts += [string]$value }
}
foreach ($edit in @(Get-InputProperty $toolInput 'edits')) {
    $value = Get-InputProperty $edit 'new_string'
    if ($null -ne $value) { $texts += [string]$value }
}
if ($texts.Count -eq 0) { exit 0 }

$fullPath = $filePath
if ($filePath) {
    $base = [string](Get-InputProperty $call 'cwd')
    if (-not $base) { $base = (Get-Location).Path }
    $fullPath = if ([System.IO.Path]::IsPathRooted($filePath)) { [System.IO.Path]::GetFullPath($filePath) } else { [System.IO.Path]::GetFullPath((Join-Path $base $filePath)) }
    if (Test-GitIgnored -FullPath $fullPath) { exit 0 }
}

$found = @()
foreach ($text in $texts) {
    $found += @(Find-ProtectMatch -Text $text -File $fullPath)
}
if ($found.Count -eq 0) { exit 0 }

$err = [Console]::Error
$err.WriteLine('protect: the text to write holds sensitive information, so the write was blocked. Nothing was written.')
foreach ($m in $found) { $err.WriteLine(('{0}:{1} {2}' -f $m.File, $m.Line, $m.Kind)) }
$err.WriteLine('Rewrite it as the rule jois-env-protect-sensitive says: replace each flagged value with an approved placeholder (an id that starts with mock, the domain example.com, a generic path such as C:\Users\<you>\, or a fake name), or move the real value to a git-ignored file. In your reply, say what was replaced and never repeat the value.')
exit 2
