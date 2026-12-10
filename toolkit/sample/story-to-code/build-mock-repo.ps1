<#
.SYNOPSIS
Builds the story-to-code mock repo (default .scratch\mock-app\) at a chosen stage of the flow. It calls no model.

.DESCRIPTION
Copies the sample (app, wiki, CLAUDE.md) into the target folder (<repo>\.scratch\mock-app\ unless -Path says otherwise), makes it its own git repository on the
branch 'sample', installs the toolkit into it at project scope only, and runs `npm ci` there. With -Stage it then
applies the saved results of every stage up to the one named, in order (see README.md).

Everything it writes is under the target folder, which must lie inside <repo>\.scratch\. It never touches ~\.claude or any global toolkit folder,
and it starts no model session.

.PARAMETER Stage
One of: baseline, proposed, accepted, planned, built, validated, archived. Default: baseline.

.PARAMETER Scope
Only 'project' is accepted. The mock repo never gets a global install.

.PARAMETER Path
Folder to build in. Default: .scratch\mock-app. A relative path is resolved against the repo root. The script
stops, and creates and deletes nothing, unless the resolved folder lies inside <repo>\.scratch\ and is not
.scratch\ itself.

.PARAMETER Reset
Delete an existing target folder first. Without it the script stops when the folder exists.

.PARAMETER NoInstall
Skip the toolkit install and `npm ci` (used by the tests of the sample, which need neither).

.EXAMPLE
.\build-mock-repo.ps1 -Stage planned -Reset

.EXAMPLE
.\build-mock-repo.ps1 -Stage baseline -Path .scratch/benchmark/t1
#>
[CmdletBinding()]
param(
    [string]$Stage = 'baseline',
    [string]$Scope = 'project',
    [string]$Path = '.scratch/mock-app',
    [switch]$Reset,
    [switch]$NoInstall
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$Stages = @('baseline', 'proposed', 'accepted', 'designed', 'planned', 'built', 'validated', 'archived')
$SampleDir = $PSScriptRoot
$RepoRoot = (Resolve-Path (Join-Path $SampleDir '..\..\..')).Path
$Branch = 'sample'

function Stop-Script([string]$Message) {
    [Console]::Error.WriteLine($Message)
    exit 1
}

function Invoke-Native([string]$What, [scriptblock]$Command) {
    & $Command
    if ($LASTEXITCODE -ne 0) { Stop-Script "$What failed (exit code $LASTEXITCODE)." }
}

if ($Scope -ne 'project') {
    Stop-Script "The mock repo is installed at project scope only; '-Scope $Scope' is refused."
}
if ($Stages -notcontains $Stage) {
    Stop-Script ("Unknown stage '$Stage'. Valid stages, in order: " + ($Stages -join ', ') + '.')
}
$upTo = [array]::IndexOf($Stages, $Stage)

# A relative -Path is taken from the repo root. The trailing separator keeps '.scratchy' out, and '.scratch' itself is refused.
$Mock = [System.IO.Path]::GetFullPath([System.IO.Path]::Combine($RepoRoot, $Path)).TrimEnd('\', '/')
$ScratchRoot = Join-Path $RepoRoot '.scratch'
# Use the platform's separator: a literal '\' refuses every path on Linux, where CI runs this script with pwsh.
if (-not $Mock.StartsWith($ScratchRoot + [System.IO.Path]::DirectorySeparatorChar, [System.StringComparison]::OrdinalIgnoreCase)) {
    Stop-Script "Refusing -Path '$Path': it resolves to $Mock, which is not a folder inside $ScratchRoot. Nothing was changed."
}

if (Test-Path -LiteralPath $Mock) {
    if (-not $Reset) {
        Stop-Script "$Mock already exists. Nothing was changed. Pass -Reset to delete it and build again."
    }
    Remove-Item -LiteralPath $Mock -Recurse -Force
}

# Copy the sample's own files, never an installed or built folder.
New-Item -ItemType Directory -Path $Mock | Out-Null
Copy-Item -LiteralPath (Join-Path $SampleDir 'CLAUDE.md') -Destination $Mock
Copy-Item -LiteralPath (Join-Path $SampleDir 'wiki') -Destination (Join-Path $Mock 'wiki') -Recurse
New-Item -ItemType Directory -Path (Join-Path $Mock 'app') | Out-Null
Get-ChildItem -LiteralPath (Join-Path $SampleDir 'app') -Force |
    Where-Object { $_.Name -notin @('node_modules', 'dist', 'audio') } |
    ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination (Join-Path $Mock 'app') -Recurse }
# The docs checker, which /jois-code:archive runs, comes from the toolkit's docs templates, as /jois-init:docs would copy it.
New-Item -ItemType Directory -Path (Join-Path $Mock 'scripts') | Out-Null
foreach ($name in @('check_docs.py', 'build_wiki.py')) {
    Copy-Item -LiteralPath (Join-Path $RepoRoot "toolkit\skills\jois-init-docs-templates\scripts\$name") -Destination (Join-Path $Mock 'scripts')
}
# The data folder and the installed toolkit are local to this machine, so git ignores them.
Set-Content -LiteralPath (Join-Path $Mock '.gitignore') -Value @('.claude/', '.plans/', '.scratch/', 'node_modules/', '__pycache__/') -Encoding ascii

Push-Location $Mock
try {
    Invoke-Native 'git init' { git init -q -b $Branch }
    # Local identity, so the commits of the build do not depend on the machine's git settings.
    Invoke-Native 'git config' { git config user.name 'Sample Builder' }
    Invoke-Native 'git config' { git config user.email 'sample@example.invalid' }
    Invoke-Native 'git add' { git add -A }
    Invoke-Native 'git commit' { git commit -q -m 'chore: add the habit and focus tracker' }

    if (-not $NoInstall) {
        & (Join-Path $RepoRoot 'toolkit\install\Install-Toolkit.ps1') -Scope project -Path $Mock
        if ($LASTEXITCODE -ne 0) { Stop-Script 'The toolkit install failed.' }
        Push-Location (Join-Path $Mock 'app')
        try { Invoke-Native 'npm ci' { npm ci } } finally { Pop-Location }
    }

    for ($i = 1; $i -le $upTo; $i++) {
        $name = $Stages[$i]
        $dir = Join-Path $SampleDir "stages\$name"
        if (-not (Test-Path -LiteralPath $dir)) { Stop-Script "The saved stage '$name' is missing: $dir" }
        $patch = Join-Path $dir 'built.patch'
        if (Test-Path -LiteralPath $patch) {
            Invoke-Native 'git am' { git am --quiet $patch }
        }
        Get-ChildItem -LiteralPath $dir -Force | Where-Object { $_.Name -ne 'built.patch' } |
            ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination $Mock -Recurse -Force }
        # The patch adds wiki/Streaks.md and a Home link but no sidebar line, and the docs checker fails a page the sidebar does not list.
        # The archived stage lists it in the same form, so add that line here, in a commit of its own, to keep the working tree clean.
        if ($name -eq 'built') {
            $sidebar = Join-Path (Join-Path $Mock 'wiki') '_Sidebar.md'
            $sidebarText = [System.IO.File]::ReadAllText($sidebar)
            if ($sidebarText -notmatch 'Streaks\.md') {
                $eol = if ($sidebarText.Contains("`r`n")) { "`r`n" } else { "`n" }
                $sidebarText = $sidebarText.Replace('- [Future Releases](Future-Releases.md)', "- [Streaks](Streaks.md)$eol- [Future Releases](Future-Releases.md)")
                [System.IO.File]::WriteAllText($sidebar, $sidebarText, (New-Object System.Text.UTF8Encoding($false)))
                Invoke-Native 'git add' { git add wiki/_Sidebar.md }
                Invoke-Native 'git commit' { git commit -q -m 'docs(wiki): list the Streaks page in the sidebar' }
            }
        }
        # Rebuilding with git am gives the commits new ids, so the commit the saved review and validation name is in no rebuilt repo.
        # Point both at HEAD, which is the code they describe: .plans/ is git-ignored, and the archive stage adds only a wiki commit.
        foreach ($record in @(@{ File = 'review.md'; Label = 'Reviewed commit' }, @{ File = 'validation.md'; Label = 'Tested commit' })) {
            $head = (git rev-parse HEAD).Trim()
            Get-ChildItem -LiteralPath (Join-Path $Mock '.plans') -Recurse -Filter $record.File -ErrorAction SilentlyContinue | ForEach-Object {
                $text = [System.IO.File]::ReadAllText($_.FullName)
                $fixed = [regex]::Replace($text, "(?m)^($($record.Label): )[0-9a-f]{40}(?=\r?$)", "`${1}$head")
                if ($fixed -ne $text) { [System.IO.File]::WriteAllText($_.FullName, $fixed, (New-Object System.Text.UTF8Encoding($false))) }
            }
        }
        # Wiki pages are tracked, so the archive stage commits them as the flow would.
        if ($name -eq 'archived') {
            Invoke-Native 'git add' { git add wiki }
            git diff --cached --quiet
            if ($LASTEXITCODE -ne 0) { Invoke-Native 'git commit' { git commit -q -m 'docs(wiki): archive the slice' } }
        }
    }
}
finally {
    Pop-Location
}

Write-Host "Built $Mock at stage '$Stage' on branch '$Branch'."
Write-Host "Start Claude in that folder: cd $Mock; claude"
