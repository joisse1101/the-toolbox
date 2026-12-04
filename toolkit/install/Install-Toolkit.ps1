<#
.SYNOPSIS
Copies the toolkit's skills, slash commands, rules and agents into an AI tool's folders (Claude Code by default).

.DESCRIPTION
Each folder under toolkit\skills\ is one skill. Each entry directly under toolkit\commands\ is one
command item: a folder (a namespace such as jois-git\, giving /jois-git:stage) or a single .md file (giving
/name). Each .md file directly under toolkit\rules\ is one rule (optionally with paths: frontmatter
limiting it to matching files). Each .md file directly under toolkit\agents\ is one agent. This script
copies them - one named item, or all of them - into the tool's global folders (e.g. ~/.claude/skills,
~/.claude/commands, ~/.claude/rules and ~/.claude/agents) or into a project's (<project>\.claude\...). Where each
tool reads them from lives in targets.json next to this script, so supporting another tool is a new
entry there, not new code.

A destination item that already exists and differs from the toolkit's copy is never overwritten
silently: it is reported as "differs" and skipped unless -Force is given. "Differs" is decided by a
hash over every file's relative path and content (computed by
install\Get-ItemHash.ps1). -List shows that state per item without changing
anything. -Uninstall removes only items that exist in the toolkit; anything else in the destination is
left alone. Nothing outside the skills, commands, rules and agents folders is touched, except the one
key CLAUDE_CODE_SUBAGENT_MODEL in the env object of Claude Code's settings.json (see below). Hooks and
every other setting are never touched. PATH is never written either: a full global install may print
a message with the command that adds the toolbox's bin\ folder to your user PATH, and you run it yourself.

On a full install (no -Skill, -Command, -Rule or -Agent), the installer then ensures
CLAUDE_CODE_SUBAGENT_MODEL is 'sonnet' in settings.json (~/.claude/settings.json globally,
<project>\.claude\settings.json for a project). That is the model a subagent with no model passed and
none pinned runs on. It creates the file or the env object when missing, keeps every other key, and
saves a backup (settings.json.bak-<time>) before it changes an existing file. It rewrites the file as
JSON, so whitespace changes. A file that is not valid JSON is left unchanged and the exit code is 1.
When the key holds another value, the installer shows both effects and asks; with nobody to ask it
skips and warns. It never sets CLAUDE_CODE_SUBAGENT_MODEL_FORCE. -Uninstall leaves the key alone and
names it, because the installer cannot tell its own value from one you chose.

A skill that carries a package.json (and its package-lock.json) gets `npm ci` run in its installed
folder when the installer installs or replaces it, never when it is up to date. A `node_modules`
folder is left out of the copy and of the hash. If `npm` is missing or `npm ci` fails, the skill's
files stay installed, the folder and the command are printed, the other items continue and the exit
code is 1. -NoPackages skips the step. -Force replaces the whole folder and reinstalls; -Uninstall
removes the whole folder, `node_modules` included.

Copy by hand instead if you prefer - see toolkit\README.md.

.PARAMETER Scope
'global' (default) or 'project'.

.PARAMETER Path
The project folder. Required with -Scope project.

.PARAMETER Skill
Name of one skill to act on. With -Skill, -Command, -Rule and/or -Agent, only the named items are acted on.

.PARAMETER Command
Name of one command item to act on: a folder name (jois-git) or a file name (review.md).

.PARAMETER Rule
Name of one rule to act on: a file name (jois-code-java.md).

.PARAMETER Agent
Name of one agent to act on: a file name (task-applier.md).

.PARAMETER Target
Which tool's entry in targets.json to use. Default 'claude-code'.

.PARAMETER List
Show each toolkit item's state at the destination (missing / up to date / differs) and exit. Items
that declare metadata.version also show it, and a differing item shows both the toolkit's and the
installed version.

.PARAMETER Uninstall
Remove the toolkit's items (or just the named ones) from the destination.

.PARAMETER Force
Overwrite a destination item that differs from the toolkit's copy.

.PARAMETER NoPackages
Skip `npm ci` for a skill that carries a package.json. The installer prints the skill folder and the
command to run by hand instead.

.PARAMETER NoSettings
Skip the settings.json step on a full install, list or uninstall run.

.PARAMETER SubagentModel
'Overwrite' or 'Skip': the answer when CLAUDE_CODE_SUBAGENT_MODEL already holds another value than
'sonnet'. Without it the installer asks, or skips with a warning when nobody can answer.

.PARAMETER Help
Show this help and exit (-h works too).

.EXAMPLE
.\Install-Toolkit.ps1
Install every toolkit skill, command, rule and agent globally.

.EXAMPLE
.\Install-Toolkit.ps1 -Scope project -Path C:\code\my-app -Rule jois-code-python.md -Command jois-git
Install one rule and one command namespace into a project.

.EXAMPLE
.\Install-Toolkit.ps1 -List
Show what is installed globally and whether it has drifted.
#>

[CmdletBinding()]
param(
    [ValidateSet('global', 'project')]
    [string]$Scope = 'global',
    [string]$Path,
    [string]$Skill,
    [string]$Command,
    [string]$Rule,
    [string]$Agent,
    [string]$Target = 'claude-code',
    [switch]$List,
    [switch]$Uninstall,
    [switch]$Force,
    [switch]$NoPackages,
    [switch]$NoSettings,
    [ValidateSet('Overwrite', 'Skip')]
    [string]$SubagentModel,
    [switch]$Help
)

$ErrorActionPreference = 'Stop'

if ($Help) {
    Get-Help $PSCommandPath -Detailed
    return
}

$toolkitRoot = Split-Path $PSScriptRoot -Parent

# One hash and version reader, so every caller computes the same hash for the same item.
$hashHelper = Join-Path $PSScriptRoot 'Get-ItemHash.ps1'
if (-not (Test-Path -LiteralPath $hashHelper)) { throw "Missing helper: $hashHelper" }
. $hashHelper

function Format-Version($Version) {
    if (-not $Version) { return 'none' }
    if ($Version.LastUpdated) { return '{0} ({1})' -f $Version.Version, $Version.LastUpdated }
    return $Version.Version
}

function Get-ItemState($Item) {
    if (-not (Test-Path -LiteralPath $Item.Dest)) { return 'missing' }
    if ((Get-ItemHash $Item.Source) -eq (Get-ItemHash $Item.Dest)) { return 'up to date' }
    return 'differs'
}

function Copy-ToolkitItem($Item) {
    # A folder is copied without its top-level node_modules (a developer may have run npm there);
    # a single file is copied as it is.
    if (-not (Get-Item -LiteralPath $Item.Source).PSIsContainer) {
        Copy-Item -LiteralPath $Item.Source -Destination $Item.Dest
        return
    }
    New-Item -ItemType Directory -Force -Path $Item.Dest | Out-Null
    Get-ChildItem -LiteralPath $Item.Source -Force |
        Where-Object { $_.Name -ne 'node_modules' } |
        ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination $Item.Dest -Recurse }
}

$script:packageFailures = 0

function Install-SkillPackages($Item) {
    # Runs `npm ci` in an installed skill folder that declares a package.json. A failure is
    # reported and counted, never thrown, so the other items still install.
    if ($Item.Kind -ne 'skill') { return }
    if (-not (Test-Path -LiteralPath (Join-Path $Item.Dest 'package.json'))) { return }
    $command = "npm ci (run in $($Item.Dest))"
    if ($NoPackages) {
        Write-Host "  skipped     packages for $($Item.Name): run npm ci in $($Item.Dest)"
        return
    }
    if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
        Write-Host "  FAILED      packages for $($Item.Name): npm was not found. Install Node.js, then run npm ci in $($Item.Dest)"
        $script:packageFailures++
        return
    }
    Push-Location -LiteralPath $Item.Dest
    try {
        & npm ci
        $code = $LASTEXITCODE
    }
    finally { Pop-Location }
    if ($code -ne 0) {
        Write-Host "  FAILED      packages for $($Item.Name): npm ci exited $code. Fix the cause, then run npm ci in $($Item.Dest)"
        $script:packageFailures++
    }
    else {
        Write-Host "  packages    $($Item.Name): $command"
    }
}

# The one key the installer sets in the tool's settings file. It is the default model for a subagent
# that has no model passed and none pinned. The force variable is never set: it would override the
# model pinned in an agent file, such as test-runner's haiku.
$settingKey = 'CLAUDE_CODE_SUBAGENT_MODEL'
$settingValue = 'sonnet'
$script:settingsFailed = $false

function Read-SettingsFile([string]$File) {
    # Returns the parsed settings object (an empty one for a missing or blank file). Throws a message
    # that names the file when the file is not a JSON object.
    if (-not (Test-Path -LiteralPath $File)) { return [pscustomobject]@{} }
    $raw = Get-Content -LiteralPath $File -Raw
    if ([string]::IsNullOrWhiteSpace($raw)) { return [pscustomobject]@{} }
    try { $parsed = $raw | ConvertFrom-Json }
    catch { throw "$File is not valid JSON: $($_.Exception.Message)" }
    if ($parsed -isnot [pscustomobject]) { throw "$File is not a JSON object." }
    return $parsed
}

function Get-SettingState($Settings) {
    # Returns @{ State = 'missing' | 'up to date' | 'differs'; Current = <value or $null> }.
    $envProp = $Settings.PSObject.Properties['env']
    if (-not $envProp -or $envProp.Value -isnot [pscustomobject]) { return @{ State = 'missing'; Current = $null } }
    $prop = $envProp.Value.PSObject.Properties[$settingKey]
    if (-not $prop) { return @{ State = 'missing'; Current = $null } }
    if ([string]$prop.Value -eq $settingValue) { return @{ State = 'up to date'; Current = $prop.Value } }
    return @{ State = 'differs'; Current = $prop.Value }
}

function Read-SubagentChoice($Current, [string]$File) {
    # Returns 'Overwrite', 'Skip', or $null when nobody can answer (no console, or input at its end).
    Write-Host ''
    Write-Host "  WARNING     $File already sets $settingKey to '$Current'."
    Write-Host "              Overwrite: replaces '$Current' with '$settingValue', so a subagent with no model passed or pinned runs on Sonnet."
    Write-Host "              Skip: keeps '$Current', so such a subagent keeps its current default."
    try { $answer = Read-Host "  Overwrite $settingKey with '$settingValue'? [o]verwrite / [s]kip (default skip)" }
    catch { return $null }
    if ($null -eq $answer) { return $null }
    if ($answer.Trim().ToLower().StartsWith('o')) { return 'Overwrite' }
    return 'Skip'
}

function Set-SubagentModelSetting {
    $file = Resolve-DestRoot 'settings'
    try { $settings = Read-SettingsFile $file }
    catch {
        Write-Host "  FAILED      settings: $($_.Exception.Message) Left unchanged; fix the file, then re-run."
        $script:settingsFailed = $true
        return
    }
    $info = Get-SettingState $settings
    if ($info.State -eq 'up to date') {
        Write-Host "  up to date  settings $settingKey in $file"
        return
    }
    if ($info.State -eq 'differs') {
        $choice = $SubagentModel
        if (-not $choice) { $choice = Read-SubagentChoice $info.Current $file }
        if (-not $choice) {
            Write-Host "  WARNING     settings: $file sets $settingKey to '$($info.Current)'; left unchanged because nobody could be asked. Re-run with -SubagentModel Overwrite to replace it."
            return
        }
        if ($choice -eq 'Skip') {
            Write-Host "  skipped     settings $settingKey stays '$($info.Current)' in $file"
            return
        }
    }
    $envProp = $settings.PSObject.Properties['env']
    if (-not $envProp) {
        $settings | Add-Member -NotePropertyName env -NotePropertyValue ([pscustomobject]@{})
    }
    elseif ($envProp.Value -isnot [pscustomobject]) {
        Write-Host "  FAILED      settings: the env value in $file is not an object. Left unchanged; fix the file, then re-run."
        $script:settingsFailed = $true
        return
    }
    $settings.env | Add-Member -NotePropertyName $settingKey -NotePropertyValue $settingValue -Force
    if (Test-Path -LiteralPath $file) {
        $backup = "$file.bak-$(Get-Date -Format 'yyyyMMddHHmmss')"
        Copy-Item -LiteralPath $file -Destination $backup
        Write-Host "  backup      $backup"
    }
    else {
        New-Item -ItemType Directory -Force -Path (Split-Path $file -Parent) | Out-Null
    }
    $json = $settings | ConvertTo-Json -Depth 100
    [System.IO.File]::WriteAllText($file, $json + [Environment]::NewLine, (New-Object System.Text.UTF8Encoding($false)))
    Write-Host "  set         settings $settingKey=$settingValue in $file"
}

function Format-PathEntry([string]$Entry) {
    # One PATH entry in a form that compares equal across case, variables and a trailing slash.
    $expanded = [Environment]::ExpandEnvironmentVariables($Entry.Trim().Trim('"'))
    return $expanded.TrimEnd('\', '/').ToLowerInvariant()
}

function Write-BinPathMessage {
    # Prints how to put the toolbox's bin\ folder on the user's PATH. It only prints: PATH is never
    # changed. JOIS_PROTECT_PATH replaces the PATH string to check, the same override `jois-protect doctor` reads.
    $binPath = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..\bin'))
    $pathString = $env:JOIS_PROTECT_PATH
    if ($null -eq $pathString) {
        $pathString = [Environment]::GetEnvironmentVariable('Path', 'User') + ';' + [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + $env:Path
    }
    $wanted = Format-PathEntry $binPath
    $onPath = @($pathString -split ';' | Where-Object { $_.Trim() } | ForEach-Object { Format-PathEntry $_ }) -contains $wanted
    if ($onPath) { return }

    $quoted = $binPath.Replace("'", "''")
    Write-Host ''
    Write-Host 'The jois-protect command is not on your PATH yet. The installer does not change PATH. To add this folder to your user PATH, run:'
    Write-Host "  bin folder: $binPath"
    Write-Host "  [Environment]::SetEnvironmentVariable('Path', [Environment]::GetEnvironmentVariable('Path', 'User') + ';$quoted', 'User')"
    if ($binPath -match '^(.*)[\\/]\.trees[\\/][^\\/]+([\\/].*)?$') {
        $mainBin = $Matches[1] + $Matches[2]
        Write-Host "  WARNING     this checkout is a worktree under .trees and may be deleted. Use the main checkout's bin folder instead: $mainBin"
    }
    Write-Host 'Then open a new terminal and run: jois-protect doctor'
}

# Available items per kind. A skill is a folder holding a SKILL.md; a command item is any folder or
# .md file directly under toolkit\commands.
$skillsRoot = Join-Path $toolkitRoot 'skills'
$commandsRoot = Join-Path $toolkitRoot 'commands'
$rulesRoot = Join-Path $toolkitRoot 'rules'
$agentsRoot = Join-Path $toolkitRoot 'agents'
$availableSkills = @()
if (Test-Path -LiteralPath $skillsRoot) {
    $availableSkills = @(Get-ChildItem -LiteralPath $skillsRoot -Directory |
        Where-Object { Test-Path -LiteralPath (Join-Path $_.FullName 'SKILL.md') } |
        ForEach-Object Name)
}
$availableCommands = @()
if (Test-Path -LiteralPath $commandsRoot) {
    $availableCommands = @(Get-ChildItem -LiteralPath $commandsRoot |
        Where-Object { $_.PSIsContainer -or $_.Extension -eq '.md' } |
        ForEach-Object Name)
}
$availableRules = @()
if (Test-Path -LiteralPath $rulesRoot) {
    $availableRules = @(Get-ChildItem -LiteralPath $rulesRoot -File -Filter *.md | ForEach-Object Name)
}
$availableAgents = @()
if (Test-Path -LiteralPath $agentsRoot) {
    $availableAgents = @(Get-ChildItem -LiteralPath $agentsRoot -File -Filter *.md | ForEach-Object Name)
}

if ($Skill -and $availableSkills -notcontains $Skill) {
    throw "Unknown skill '$Skill'. Available skills: $($availableSkills -join ', ')"
}
if ($Command -and $availableCommands -notcontains $Command) {
    throw "Unknown command '$Command'. Available commands: $($availableCommands -join ', ')"
}
if ($Rule -and $availableRules -notcontains $Rule) {
    throw "Unknown rule '$Rule'. Available rules: $($availableRules -join ', ')"
}
if ($Agent -and $availableAgents -notcontains $Agent) {
    throw "Unknown agent '$Agent'. Available agents: $($availableAgents -join ', ')"
}

# The settings step belongs to a full run only: naming an item never reaches the settings file.
$fullRun = -not ($Skill -or $Command -or $Rule -or $Agent)
$settingsStep = $fullRun -and -not $NoSettings

if (-not $fullRun) {
    $skillNames = @(if ($Skill) { $Skill })
    $commandNames = @(if ($Command) { $Command })
    $ruleNames = @(if ($Rule) { $Rule })
    $agentNames = @(if ($Agent) { $Agent })
}
else {
    $skillNames = $availableSkills
    $commandNames = $availableCommands
    $ruleNames = $availableRules
    $agentNames = $availableAgents
}

# Destinations, from targets.json.
$targets = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'targets.json') -Raw | ConvertFrom-Json
$entry = $targets.$Target
if (-not $entry) {
    $known = ($targets.PSObject.Properties.Name) -join ', '
    throw "Unknown target '$Target'. Known targets: $known"
}

function Resolve-DestRoot([string]$Kind) {
    $setting = $entry.$Kind
    if (-not $setting) { throw "Target '$Target' has no '$Kind' entry in targets.json." }
    if ($Scope -eq 'global') {
        $rel = [string]$setting.global
        if ($rel.StartsWith('~')) { $rel = Join-Path $HOME $rel.Substring(1).TrimStart('/', '\') }
        return $rel
    }
    if (-not $Path) { throw "-Scope project needs -Path <project folder>." }
    if (-not (Test-Path -LiteralPath $Path -PathType Container)) { throw "Project folder not found: $Path" }
    return Join-Path (Resolve-Path -LiteralPath $Path).Path ([string]$setting.project)
}

$items = @()
if ($skillNames.Count -gt 0) {
    $destRoot = Resolve-DestRoot 'skills'
    $items += $skillNames | ForEach-Object {
        [pscustomobject]@{ Kind = 'skill'; Name = $_; Source = Join-Path $skillsRoot $_; Dest = Join-Path $destRoot $_; DestRoot = $destRoot }
    }
}
if ($commandNames.Count -gt 0) {
    $destRoot = Resolve-DestRoot 'commands'
    $items += $commandNames | ForEach-Object {
        [pscustomobject]@{ Kind = 'command'; Name = $_; Source = Join-Path $commandsRoot $_; Dest = Join-Path $destRoot $_; DestRoot = $destRoot }
    }
}
if ($ruleNames.Count -gt 0) {
    $destRoot = Resolve-DestRoot 'rules'
    $items += $ruleNames | ForEach-Object {
        [pscustomobject]@{ Kind = 'rule'; Name = $_; Source = Join-Path $rulesRoot $_; Dest = Join-Path $destRoot $_; DestRoot = $destRoot }
    }
}
if ($agentNames.Count -gt 0) {
    $destRoot = Resolve-DestRoot 'agents'
    $items += $agentNames | ForEach-Object {
        [pscustomobject]@{ Kind = 'agent'; Name = $_; Source = Join-Path $agentsRoot $_; Dest = Join-Path $destRoot $_; DestRoot = $destRoot }
    }
}

Write-Host "Target: $Target ($Scope)"
foreach ($root in ($items | ForEach-Object DestRoot | Select-Object -Unique)) { Write-Host "  -> $root" }

if ($List) {
    foreach ($item in $items) {
        $state = Get-ItemState $item
        $toolkitVersion = Get-ItemVersion $item.Source
        $installedVersion = if ($state -eq 'missing') { $null } else { Get-ItemVersion $item.Dest }
        $versions = if ($state -eq 'differs' -and ($toolkitVersion -or $installedVersion)) {
            'toolkit {0}, installed {1}' -f (Format-Version $toolkitVersion), (Format-Version $installedVersion)
        }
        elseif ($toolkitVersion) { Format-Version $toolkitVersion }
        else { '' }
        Write-Host ("  {0,-8} {1,-30} {2,-11} {3}" -f $item.Kind, $item.Name, $state, $versions)
    }
    if ($settingsStep) {
        $file = Resolve-DestRoot 'settings'
        try {
            $info = Get-SettingState (Read-SettingsFile $file)
            $detail = if ($info.State -eq 'differs') { "current value '$($info.Current)'" } else { '' }
            Write-Host ("  {0,-8} {1,-30} {2,-11} {3}" -f 'setting', $settingKey, $info.State, $detail)
        }
        catch { Write-Host ("  {0,-8} {1,-30} {2}" -f 'setting', $settingKey, "unreadable: $($_.Exception.Message)") }
    }
    return
}

if ($Uninstall) {
    foreach ($item in $items) {
        if (Test-Path -LiteralPath $item.Dest) {
            Remove-Item -LiteralPath $item.Dest -Recurse -Force
            Write-Host ("  removed     {0} {1}" -f $item.Kind, $item.Name)
        }
        else {
            Write-Host ("  not present {0} {1}" -f $item.Kind, $item.Name)
        }
    }
    if ($fullRun) {
        Write-Host "  settings    left unchanged: remove $settingKey from the env block of $(Resolve-DestRoot 'settings') by hand if you want it gone"
    }
    return
}

foreach ($item in $items) {
    $label = '{0} {1}' -f $item.Kind, $item.Name
    switch (Get-ItemState $item) {
        'up to date' { Write-Host "  up to date  $label" }
        'differs' {
            if ($Force) {
                Remove-Item -LiteralPath $item.Dest -Recurse -Force
                Copy-ToolkitItem $item
                Write-Host "  overwritten $label"
                Install-SkillPackages $item
            }
            else {
                Write-Host "  differs     $label (left unchanged; re-run with -Force to overwrite)"
            }
        }
        'missing' {
            New-Item -ItemType Directory -Force -Path $item.DestRoot | Out-Null
            Copy-ToolkitItem $item
            Write-Host "  installed   $label"
            Install-SkillPackages $item
        }
    }
}

if ($settingsStep) { Set-SubagentModelSetting }

if ($script:packageFailures -gt 0) {
    Write-Host "$($script:packageFailures) skill(s) need their packages installed (see FAILED above)."
}
if ($fullRun -and $Scope -eq 'global') { Write-BinPathMessage }

if ($script:packageFailures -gt 0 -or $script:settingsFailed) { exit 1 }
