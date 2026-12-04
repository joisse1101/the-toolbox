# jois-protect.ps1: manage the private term list of the sensitive-info guard and scan paths with it.
# Works on Windows PowerShell 5.1 and later. Usually run through bin\jois-protect.cmd.
#
# Usage:
#   jois-protect list [--mask]                    show the entries by kind, or only the count per kind
#   jois-protect add <term> [--kind brand|identity|link]   add a term (a term starting with re: is a regular expression)
#   jois-protect remove <term> [--yes]            remove an entry; --yes is needed for a re: entry or the last entry
#   jois-protect check <path>                     scan a file or folder; prints file, line and kind, never the text
#   jois-protect doctor                           report setup problems and print one fix command each; changes nothing
#   jois-protect scan-staged                      scan the added lines of `git diff --cached` (used by the pre-commit hook)
#   jois-protect scan-message <file>              scan a commit message file (used by the commit-msg hook)
#
# Exit codes: 0 ok, 1 matches found / term not found / doctor found problems, 2 usage error, 3 refused (needs --yes, or the list path is in a git repo).
#
# The list path comes from the JOIS_PROTECT_TERMS variable, else ~/.claude/pii-terms.txt (see Protect-Common.ps1).
# doctor reads these variables so that tests never touch the real machine:
#   JOIS_PROTECT_PATH (the PATH string), JOIS_PROTECT_SETTINGS (settings.json), JOIS_PROTECT_GITHOOKS (git hooks folder),
#   JOIS_PROTECT_BIN (the bin folder that should be on PATH; default: bin\ of this checkout).

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'Protect-Common.ps1')

$KindNames = @('brand', 'identity', 'link')
$MaxScanBytes = 5MB

function Write-Err {
    param([string]$Message)
    [Console]::Error.WriteLine($Message)
}

function Stop-Script {
    param([string]$Message, [int]$Code)
    Write-Err $Message
    exit $Code
}

function Stop-Usage {
    param([string]$Message)
    Stop-Script ("jois-protect: $Message`nusage: jois-protect list [--mask] | add <term> [--kind brand|identity|link] | remove <term> [--yes] | check <path> | doctor | scan-staged | scan-message <file>") 2
}

# Splits arguments into positional values and flags. $ValueFlags take a value, $SwitchFlags do not; any other flag is a usage error.
function Read-Argument {
    param([string[]]$Items, [string[]]$ValueFlags = @(), [string[]]$SwitchFlags = @())
    $positional = @()
    $flags = @{}
    for ($i = 0; $i -lt $Items.Count; $i++) {
        $item = $Items[$i]
        if ($ValueFlags -contains $item) {
            if ($i + 1 -ge $Items.Count) { Stop-Usage "$item needs a value" }
            $i++
            $flags[$item] = $Items[$i]
        } elseif ($SwitchFlags -contains $item) {
            $flags[$item] = $true
        } elseif ($item.StartsWith('--')) {
            Stop-Usage "unknown option $item"
        } else {
            $positional += $item
        }
    }
    return @{ Positional = $positional; Flags = $flags }
}

# Parses one list line into Kind, Term (as stored, with any re: prefix) or $null for a blank or comment line.
function ConvertFrom-ListLine {
    param([string]$Line)
    $raw = $Line.TrimEnd("`r").TrimStart([char]0xFEFF)
    if (-not $raw.Trim() -or $raw.TrimStart().StartsWith('#')) { return $null }
    $kind = 'brand'
    $term = $raw
    $tab = $raw.IndexOf("`t")
    if ($tab -ge 0) {
        $kind = $raw.Substring(0, $tab).Trim().ToLowerInvariant()
        $term = $raw.Substring($tab + 1).Trim()
    }
    if (-not $term) { return $null }
    return [pscustomobject]@{ Kind = $kind; Term = $term }
}

function Get-ListEntry {
    param([string]$ListPath)
    $entries = @()
    if (-not (Test-Path -LiteralPath $ListPath -PathType Leaf)) { return $entries }
    foreach ($line in [System.IO.File]::ReadAllLines($ListPath)) {
        $entry = ConvertFrom-ListLine -Line $line
        if ($entry) { $entries += $entry }
    }
    return $entries
}

# Refuses to write the list inside a git repository, so a repo can never commit it. A path that git ignores (such as a fake list
# under .scratch/) is allowed: it cannot be committed, and the repository shows no new or changed file.
function Assert-ListWritable {
    param([string]$ListPath)
    $full = [System.IO.Path]::GetFullPath($ListPath)
    $dir = [System.IO.Path]::GetDirectoryName($full)
    while ($dir -and -not (Test-Path -LiteralPath $dir -PathType Container)) { $dir = [System.IO.Path]::GetDirectoryName($dir) }
    if (-not $dir) { return }
    if (-not (Get-Command git -ErrorAction SilentlyContinue)) { return }
    $saved = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        $inside = & git -C $dir rev-parse --is-inside-work-tree 2>$null
        if ($LASTEXITCODE -ne 0 -or "$inside".Trim() -ne 'true') { return }
        & git -C $dir check-ignore -q -- $full 2>$null
        $ignored = ($LASTEXITCODE -eq 0)
    } finally {
        $ErrorActionPreference = $saved
    }
    if (-not $ignored) {
        Stop-Script 'jois-protect: refusing to write the term list inside a git repository. Point JOIS_PROTECT_TERMS at a file outside every repo.' 3
    }
}

function Write-ListFile {
    param([string]$ListPath, [string[]]$Lines)
    $dir = Split-Path -Parent ([System.IO.Path]::GetFullPath($ListPath))
    if (-not (Test-Path -LiteralPath $dir -PathType Container)) { $null = New-Item -ItemType Directory -Path $dir }
    $text = if ($Lines.Count -gt 0) { ($Lines -join "`n") + "`n" } else { '' }
    [System.IO.File]::WriteAllText($ListPath, $text, (New-Object System.Text.UTF8Encoding($false)))
}

function Invoke-List {
    param([string[]]$Items, [string]$ListPath)
    $parsed = Read-Argument -Items $Items -SwitchFlags @('--mask')
    if ($parsed.Positional.Count -gt 0) { Stop-Usage 'list takes no term' }
    $entries = @(Get-ListEntry -ListPath $ListPath)
    if ($entries.Count -eq 0) { Write-Output 'The term list is empty or missing.'; return }
    foreach ($kind in ($entries | ForEach-Object { $_.Kind } | Sort-Object -Unique)) {
        $group = @($entries | Where-Object { $_.Kind -eq $kind })
        if ($parsed.Flags.ContainsKey('--mask')) {
            Write-Output ('{0}: {1}' -f $kind, $group.Count)
        } else {
            Write-Output ('{0} ({1})' -f $kind, $group.Count)
            foreach ($e in $group) { Write-Output ('  ' + $e.Term) }
        }
    }
}

function Invoke-Add {
    param([string[]]$Items, [string]$ListPath)
    $parsed = Read-Argument -Items $Items -ValueFlags @('--kind')
    if ($parsed.Positional.Count -ne 1) { Stop-Usage 'add needs exactly one term' }
    $term = $parsed.Positional[0].Trim()
    $kind = 'brand'
    if ($parsed.Flags.ContainsKey('--kind')) { $kind = $parsed.Flags['--kind'].ToLowerInvariant() }
    if (-not $term) { Stop-Usage 'the term is empty' }
    if ($term -match "[`t`r`n]") { Stop-Usage 'the term must not hold a tab or a line break' }
    if ($KindNames -notcontains $kind) { Stop-Usage "unknown kind '$kind' (use brand, identity or link)" }
    if ($term.StartsWith('re:')) {
        try { $null = [regex]::new($term.Substring(3)) } catch { Stop-Usage 'the regular expression after re: is not valid' }
    }
    Assert-ListWritable -ListPath $ListPath
    foreach ($e in (Get-ListEntry -ListPath $ListPath)) {
        if ($e.Term -eq $term) { Write-Output "The term already exists under kind $($e.Kind); the list is unchanged."; return }
    }
    $existing = @()
    if (Test-Path -LiteralPath $ListPath -PathType Leaf) { $existing = @([System.IO.File]::ReadAllLines($ListPath)) }
    Write-ListFile -ListPath $ListPath -Lines ($existing + ("$kind`t$term"))
    Write-Output "Added a $kind term."
}

function Invoke-Remove {
    param([string[]]$Items, [string]$ListPath)
    $parsed = Read-Argument -Items $Items -SwitchFlags @('--yes')
    if ($parsed.Positional.Count -ne 1) { Stop-Usage 'remove needs exactly one term' }
    $term = $parsed.Positional[0].Trim()
    $lines = @()
    if (Test-Path -LiteralPath $ListPath -PathType Leaf) { $lines = @([System.IO.File]::ReadAllLines($ListPath)) }
    $entryCount = @(Get-ListEntry -ListPath $ListPath).Count
    $kept = @()
    $removed = @()
    foreach ($line in $lines) {
        $entry = ConvertFrom-ListLine -Line $line
        if ($entry -and $entry.Term -eq $term) { $removed += $entry } else { $kept += $line }
    }
    if ($removed.Count -eq 0) { Stop-Script 'jois-protect: that term is not in the list.' 1 }
    $isRegex = $term.StartsWith('re:')
    $emptiesList = ($removed.Count -ge $entryCount)
    if (($isRegex -or $emptiesList) -and -not $parsed.Flags.ContainsKey('--yes')) {
        $why = if ($isRegex) { 'the entry is a regular expression' } else { 'it would empty the list' }
        Stop-Script "jois-protect: --yes is needed because $why. Nothing was removed." 3
    }
    Assert-ListWritable -ListPath $ListPath
    Write-ListFile -ListPath $ListPath -Lines $kept
    foreach ($r in $removed) { Write-Output ("Removed: {0}`t{1}" -f $r.Kind, $r.Term) }
}

function Get-ScanFile {
    param([string]$Path)
    if (Test-Path -LiteralPath $Path -PathType Leaf) { return @(Get-Item -LiteralPath $Path) }
    $skip = '[\\/](\.git|node_modules)[\\/]'
    return @(Get-ChildItem -LiteralPath $Path -Recurse -File -Force | Where-Object { $_.FullName -notmatch $skip })
}

function Invoke-Check {
    param([string[]]$Items, [string]$ListPath)
    $parsed = Read-Argument -Items $Items
    if ($parsed.Positional.Count -ne 1) { Stop-Usage 'check needs exactly one path' }
    $target = $parsed.Positional[0]
    if (-not (Test-Path -LiteralPath $target)) { Stop-Usage "the path does not exist: $target" }
    $count = 0
    foreach ($file in (Get-ScanFile -Path $target)) {
        if ($file.Length -gt $MaxScanBytes) { continue }
        $bytes = [System.IO.File]::ReadAllBytes($file.FullName)
        if ($bytes -contains 0) { continue }
        $text = [System.Text.Encoding]::UTF8.GetString($bytes)
        foreach ($m in (Find-ProtectMatch -Text $text -File $file.FullName -ListPath $ListPath)) {
            Write-Output ('{0}:{1} {2}' -f $m.File, $m.Line, $m.Kind)
            $count++
        }
    }
    if ($count -gt 0) { Stop-Script "jois-protect: $count match(es) found." 1 }
    Write-Output 'No matches.'
}

# Runs git with UTF-8 output and returns its lines; a failed git command stops the script with its exit code.
function Get-GitLine {
    param([string[]]$GitArgs)
    $saved = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    $savedEncoding = [Console]::OutputEncoding
    try {
        [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
        $out = @(& git -c core.quotepath=false @GitArgs 2>$null)
        if ($LASTEXITCODE -ne 0) { Stop-Script "jois-protect: git $($GitArgs -join ' ') failed." 2 }
        return $out
    } finally {
        [Console]::OutputEncoding = $savedEncoding
        $ErrorActionPreference = $saved
    }
}

# Reads a unified diff with no context and returns one object per file with the added lines keyed by their line number in the new file.
function ConvertFrom-DiffAddedLine {
    param([string[]]$DiffLines)
    $files = [ordered]@{}
    $current = $null
    $inHeader = $false
    $newLine = 0
    foreach ($line in $DiffLines) {
        if ($line.StartsWith('diff --git ')) { $inHeader = $true; $current = $null; continue }
        if ($inHeader) {
            if ($line.StartsWith('+++ b/')) {
                $current = $line.Substring(6)
                if (-not $files.Contains($current)) { $files[$current] = @{} }
            } elseif ($line -match '^@@ -\d+(?:,\d+)? \+(\d+)') {
                $inHeader = $false
                $newLine = [int]$Matches[1]
            }
            continue
        }
        if ($line -match '^@@ -\d+(?:,\d+)? \+(\d+)') { $newLine = [int]$Matches[1]; continue }
        if (-not $current) { continue }
        if ($line.StartsWith('+')) { $files[$current][$newLine] = $line.Substring(1); $newLine++ }
    }
    return $files
}

# Scans only the added lines of the staged diff. A removed line is never read, so cleaning up an earlier leak is not blocked.
function Invoke-ScanStaged {
    param([string[]]$Items, [string]$ListPath)
    $parsed = Read-Argument -Items $Items
    if ($parsed.Positional.Count -gt 0) { Stop-Usage 'scan-staged takes no argument' }
    $diff = Get-GitLine -GitArgs @('diff', '--cached', '--no-color', '--no-ext-diff', '-U0', '--diff-filter=ACMR')
    $files = ConvertFrom-DiffAddedLine -DiffLines $diff
    $count = 0
    foreach ($name in $files.Keys) {
        $added = $files[$name]
        if ($added.Count -eq 0) { continue }
        # Keep the real line numbers: put each added line at its place and leave the other lines empty.
        $last = ($added.Keys | Measure-Object -Maximum).Maximum
        $slots = @(for ($n = 1; $n -le $last; $n++) { if ($added.ContainsKey($n)) { $added[$n] } else { '' } })
        foreach ($m in (Find-ProtectMatch -Text ($slots -join "`n") -File $name -ListPath $ListPath)) {
            Write-Output ('{0}:{1} {2}' -f $m.File, $m.Line, $m.Kind)
            $count++
        }
    }
    if ($count -gt 0) { Stop-Script "jois-protect: $count match(es) in the staged changes. Replace each with an approved placeholder or move the real value to a git-ignored file." 1 }
}

# Scans a commit message file. Comment lines are blanked, because git drops them from the message.
function Invoke-ScanMessage {
    param([string[]]$Items, [string]$ListPath)
    $parsed = Read-Argument -Items $Items
    if ($parsed.Positional.Count -ne 1) { Stop-Usage 'scan-message needs exactly one file' }
    $file = $parsed.Positional[0]
    if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { Stop-Usage "the file does not exist: $file" }
    $lines = @([System.IO.File]::ReadAllLines($file) | ForEach-Object { if ($_.StartsWith('#')) { '' } else { $_ } })
    $count = 0
    foreach ($m in (Find-ProtectMatch -Text ($lines -join "`n") -File $file -ListPath $ListPath)) {
        Write-Output ('{0}:{1} {2}' -f $m.File, $m.Line, $m.Kind)
        $count++
    }
    if ($count -gt 0) { Stop-Script "jois-protect: $count match(es) in the commit message. Reword it with approved placeholders." 1 }
}

function Get-EnvOrDefault {
    param([string]$Name, [string]$Default)
    $value = [Environment]::GetEnvironmentVariable($Name)
    if ($value) { return $value }
    return $Default
}

function Test-HookWiring {
    param([string]$SettingsPath)
    if (-not (Test-Path -LiteralPath $SettingsPath -PathType Leaf)) { return $false }
    try { $json = Get-Content -LiteralPath $SettingsPath -Raw | ConvertFrom-Json } catch { return $false }
    $hooksProp = $json.PSObject.Properties['hooks']
    if (-not $hooksProp) { return $false }
    $preProp = $hooksProp.Value.PSObject.Properties['PreToolUse']
    if (-not $preProp) { return $false }
    foreach ($group in @($preProp.Value)) {
        $inner = $group.PSObject.Properties['hooks']
        if (-not $inner) { continue }
        foreach ($hook in @($inner.Value)) {
            $cmd = $hook.PSObject.Properties['command']
            if ($cmd -and "$($cmd.Value)" -match 'hook-write') { return $true }
        }
    }
    return $false
}

function Get-GitHooksDir {
    $override = [Environment]::GetEnvironmentVariable('JOIS_PROTECT_GITHOOKS')
    if ($override) { return $override }
    if (-not (Get-Command git -ErrorAction SilentlyContinue)) { return $null }
    $saved = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        $out = & git rev-parse --git-path hooks 2>$null
        if ($LASTEXITCODE -ne 0 -or -not $out) { return $null }
        return [System.IO.Path]::GetFullPath("$out".Trim())
    } finally {
        $ErrorActionPreference = $saved
    }
}

# Reports setup problems with one fix command each. It prints only and never changes PATH, settings.json or a hook.
function Invoke-Doctor {
    param([string[]]$Items, [string]$ListPath)
    $parsed = Read-Argument -Items $Items
    if ($parsed.Positional.Count -gt 0) { Stop-Usage 'doctor takes no argument' }
    function Write-Problem {
        param([string]$Problem, [string]$Fix)
        $script:DoctorProblems++
        Write-Output "problem: $Problem"
        Write-Output "fix: $Fix"
    }
    $script:DoctorProblems = 0

    $toolkitRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
    $binDir = (Get-EnvOrDefault 'JOIS_PROTECT_BIN' (Join-Path $toolkitRoot 'bin')).TrimEnd('\', '/')
    $pathString = Get-EnvOrDefault 'JOIS_PROTECT_PATH' $env:PATH
    $entries = @($pathString -split ';' | Where-Object { $_ } | ForEach-Object { $_.Trim().TrimEnd('\', '/') })
    $worktreeRe = '[\\/]\.trees[\\/][^\\/]+'
    # The last .trees\<name> segment is the worktree; removing it gives the main checkout's path.
    $mainOf = { param($p) [regex]::Replace($p, '^(.*)[\\/]\.trees[\\/][^\\/]+(.*)$', '$1$2') }
    $binIsOverride = [bool][Environment]::GetEnvironmentVariable('JOIS_PROTECT_BIN')

    $addFix = { param($dir) "[Environment]::SetEnvironmentVariable('Path', [Environment]::GetEnvironmentVariable('Path', 'User') + ';$dir', 'User')" }
    # JOIS_PROTECT_BIN names the intended bin folder, so it is never reported as a worktree path.
    $worktreeEntries = @($entries | Where-Object {
            $_ -match $worktreeRe -and (Split-Path -Leaf $_) -eq 'bin' -and -not ($binIsOverride -and $_ -ieq $binDir)
        })
    $hasBin = (@($entries | Where-Object { $_ -ieq $binDir }).Count -gt 0) -and ($binIsOverride -or ($binDir -notmatch $worktreeRe))
    $mainBin = if (-not $binIsOverride -and $binDir -match $worktreeRe) { & $mainOf $binDir } else { $binDir }

    foreach ($entry in $worktreeEntries) {
        $main = & $mainOf $entry
        $fix = if ($hasBin) {
            "[Environment]::SetEnvironmentVariable('Path', (([Environment]::GetEnvironmentVariable('Path', 'User') -split ';' | Where-Object { `$_ -ne '$entry' }) -join ';'), 'User')"
        } else {
            & $addFix $main
        }
        Write-Problem "the PATH entry '$entry' is a folder under a .trees worktree, which may be deleted. Use the main checkout's bin\ instead: $main" $fix
    }
    if (-not $hasBin -and $worktreeEntries.Count -eq 0) {
        Write-Problem "bin\ is not on PATH, so jois-protect runs only from its own folder: $mainBin" (& $addFix $mainBin)
    } elseif ($hasBin) {
        Write-Output "ok: bin\ is on PATH ($binDir)"
    }

    if (Test-Path -LiteralPath $ListPath -PathType Leaf) {
        Write-Output 'ok: the term list exists'
    } else {
        Write-Problem 'the private term list does not exist, so only the built-in patterns apply.' 'jois-protect add "<term>" --kind brand'
    }

    $settings = Get-EnvOrDefault 'JOIS_PROTECT_SETTINGS' (Join-Path (Join-Path $HOME '.claude') 'settings.json')
    if (Test-HookWiring -SettingsPath $settings) {
        Write-Output 'ok: the Claude PreToolUse hook is wired'
    } else {
        $hookScript = Join-Path $toolkitRoot 'toolkit\protect\hook-write.ps1'
        $snippet = '{"hooks":{"PreToolUse":[{"matcher":"Write|Edit|MultiEdit","hooks":[{"type":"command","command":"powershell.exe -NoProfile -ExecutionPolicy Bypass -File ' + ($hookScript -replace '\\', '\\') + '"}]}]}}'
        Write-Problem "no PreToolUse hook that runs hook-write is in $settings" "merge this into $settings : $snippet"
    }

    $hooksDir = Get-GitHooksDir
    if (-not $hooksDir) {
        Write-Output 'skipped: not inside a git repository, so the git hooks were not checked'
    } else {
        $missing = @('pre-commit', 'commit-msg' | Where-Object { -not (Test-Path -LiteralPath (Join-Path $hooksDir $_) -PathType Leaf) })
        if ($missing.Count -eq 0) {
            Write-Output 'ok: the git pre-commit and commit-msg hooks are present'
        } else {
            $src = Join-Path $toolkitRoot 'toolkit\protect\hooks'
            $copies = ($missing | ForEach-Object { "Copy-Item '$(Join-Path $src $_)' '$hooksDir'" }) -join '; '
            Write-Problem "the git hook(s) missing in ${hooksDir}: $($missing -join ', ')" $copies
        }
    }

    if ($script:DoctorProblems -gt 0) {
        Write-Output "$($script:DoctorProblems) problem(s) found. Nothing was changed; run the fix commands yourself."
        exit 1
    }
    Write-Output 'No problems found.'
}

$command = if ($args.Count -gt 0) { [string]$args[0] } else { '' }
$rest = @($args | Select-Object -Skip 1 | ForEach-Object { [string]$_ })
$listPath = Get-ProtectListPath
switch ($command) {
    'list' { Invoke-List -Items $rest -ListPath $listPath }
    'add' { Invoke-Add -Items $rest -ListPath $listPath }
    'remove' { Invoke-Remove -Items $rest -ListPath $listPath }
    'check' { Invoke-Check -Items $rest -ListPath $listPath }
    'doctor' { Invoke-Doctor -Items $rest -ListPath $listPath }
    'scan-staged' { Invoke-ScanStaged -Items $rest -ListPath $listPath }
    'scan-message' { Invoke-ScanMessage -Items $rest -ListPath $listPath }
    '' { Stop-Usage 'a command is needed' }
    default { Stop-Usage "unknown command '$command'" }
}
