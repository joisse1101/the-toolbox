# Protect-Common.ps1: the one matching function of the sensitive-info guard.
# Dot-source it (. .\Protect-Common.ps1), then call Find-ProtectMatch. Works on Windows PowerShell 5.1 and later.
#
# Find-ProtectMatch -Text <string> -File <name> [-ListPath <path>]
#   returns one object per match with File, Line and Kind. It never returns the matched text or the list entry.
#   Kinds: link, path, secret (built-in patterns) and brand, identity, link (private term list).
#
# The private term list is one entry per line, written as kind<TAB>term. Kind is brand, identity or link.
# A term that starts with "re:" is a regular expression. Blank lines and lines that start with # are ignored.
# The list path comes from -ListPath, then the JOIS_PROTECT_TERMS variable, then ~/.claude/pii-terms.txt.

$script:ProtectRoot = $PSScriptRoot
$script:ProtectNoticeShown = $false

function Get-ProtectListPath {
    param([string]$ListPath)
    Set-StrictMode -Version Latest
    if ($ListPath) { return $ListPath }
    if ($env:JOIS_PROTECT_TERMS) { return $env:JOIS_PROTECT_TERMS }
    return (Join-Path (Join-Path $HOME '.claude') 'pii-terms.txt')
}

function Get-ProtectPlaceholderName {
    Set-StrictMode -Version Latest
    $file = Join-Path $script:ProtectRoot 'placeholder-names.txt'
    $names = @('public', 'default', 'default user', 'all users', 'you', 'user', 'username', 'name', 'yourname')
    if (Test-Path -LiteralPath $file) {
        foreach ($line in [System.IO.File]::ReadAllLines($file)) {
            $t = $line.Trim()
            if ($t -and -not $t.StartsWith('#')) { $names += $t.ToLowerInvariant() }
        }
    }
    return $names
}

function Get-ProtectTerm {
    # Returns the list entries as objects with Kind, Term and IsRegex. A missing list gives a one-time stderr notice.
    param([string]$ListPath)
    Set-StrictMode -Version Latest
    $path = Get-ProtectListPath -ListPath $ListPath
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) {
        if (-not $script:ProtectNoticeShown) {
            $script:ProtectNoticeShown = $true
            [Console]::Error.WriteLine('protect: the private term list does not exist, so only the built-in patterns apply.')
        }
        return @()
    }
    $entries = @()
    foreach ($line in [System.IO.File]::ReadAllLines($path)) {
        $raw = $line.TrimEnd("`r").TrimStart([char]0xFEFF)
        if (-not $raw.Trim() -or $raw.TrimStart().StartsWith('#')) { continue }
        $kind = 'brand'
        $term = $raw
        $tab = $raw.IndexOf("`t")
        if ($tab -ge 0) {
            $kind = $raw.Substring(0, $tab).Trim().ToLowerInvariant()
            $term = $raw.Substring($tab + 1).Trim()
        }
        if (-not $term) { continue }
        $isRegex = $term.StartsWith('re:')
        if ($isRegex) { $term = $term.Substring(3) }
        if (-not $term) { continue }
        $entries += [pscustomobject]@{ Kind = $kind; Term = $term; IsRegex = $isRegex }
    }
    return $entries
}

function Find-ProtectMatch {
    param(
        [Parameter(Mandatory = $true)][AllowEmptyString()][string]$Text,
        [string]$File = '',
        [string]$ListPath
    )
    Set-StrictMode -Version Latest
    $ci =[System.Text.RegularExpressions.RegexOptions]::IgnoreCase
    $placeholderNames = Get-ProtectPlaceholderName
    $terms = Get-ProtectTerm -ListPath $ListPath

    # Pre-build the list patterns once; an invalid regex entry is skipped.
    $listPatterns = @()
    foreach ($e in $terms) {
        $pattern = if ($e.IsRegex) { $e.Term } else { '(?<!\w)' + [regex]::Escape($e.Term) + '(?!\w)' }
        try { $null = [regex]::new($pattern, $ci) } catch { continue }
        $listPatterns += [pscustomobject]@{ Kind = $e.Kind; Pattern = $pattern }
    }

    $linkRe = 'claude\.ai/(?:code/)?(?:artifact|artifacts|design|canvas)/([A-Za-z0-9_-]+)'
    $winPathRe = '(?<![A-Za-z0-9])[A-Za-z]:\\{1,2}Users\\{1,2}([^\\/\s"''`<>|*?:]+)'
    $unixPathRe = '(?<![\w.:/\\-])/(?:Users|home)/([A-Za-z0-9._-]+)'
    $secretRes = @(
        '-----BEGIN (?:[A-Z]+ )?PRIVATE KEY'
        '\bAKIA[0-9A-Z]{16}\b'
        '\bgh[pousr]_[A-Za-z0-9]{30,}'
        '\bsk-[A-Za-z0-9_-]{20,}'
        '\bxox[baprs]-[A-Za-z0-9-]{10,}'
        '\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis|amqp)://[^\s:/@]+:[^\s@]+@'
    )

    $found = @()
    $lines = $Text -split "\r?\n"
    for ($i = 0; $i -lt $lines.Count; $i++) {
        $line = $lines[$i]
        $kinds = @()

        foreach ($m in [regex]::Matches($line, $linkRe, $ci)) {
            if (-not $m.Groups[1].Value.StartsWith('mock', [System.StringComparison]::OrdinalIgnoreCase)) { $kinds += 'link' }
        }
        foreach ($re in @($winPathRe, $unixPathRe)) {
            foreach ($m in [regex]::Matches($line, $re, $ci)) {
                if ($placeholderNames -notcontains $m.Groups[1].Value.ToLowerInvariant()) { $kinds += 'path' }
            }
        }
        foreach ($re in $secretRes) {
            if ([regex]::IsMatch($line, $re)) { $kinds += 'secret' }
        }
        foreach ($lp in $listPatterns) {
            if ([regex]::IsMatch($line, $lp.Pattern, $ci)) { $kinds += $lp.Kind }
        }

        foreach ($k in ($kinds | Select-Object -Unique)) {
            $found += [pscustomobject]@{ File = $File; Line = $i + 1; Kind = $k }
        }
    }
    return $found
}
