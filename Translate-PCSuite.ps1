<#
  AiKu_PCSuite - translate vivo PC Suite (Chinese-ROM version) straight from the original Chinese, interactive or CLI.
  This file lives in the project root, next to Translate-PCSuite.cmd; the shortcuts are in script\.

  What it does:
    1. If neither -Language nor -Restore is passed, shows an interactive key-press menu:
         [1] Tiếng Việt (vi_VN)
         [2] English (en_US)
         [3] Restore original (Chinese)
    2. Finds PC Suite, closes it (and Remote PC, Phone Mirroring, PC Mode, VClaw) and verifies processes exited.
    3. Backs up the ORIGINAL files once per PC Suite version (backup\v<version>\ in the main folder);
       VClaw updates on its own, so its archive is backed up whenever the installed copy is an original.
    4. Builds the translated files from those originals with patches\<language>\*.patch.json.
    5. Installs them, sets config.ini, restarts PC Suite.
  Progress is printed on screen only (no log file).
  Maintainer guide: AGENTS.md

  Usage (double-click Translate-PCSuite.cmd or a shortcut in script\, or run in PowerShell):
    .\Translate-PCSuite.ps1                        Interactive key-press menu
    .\Translate-PCSuite.ps1 -Language vi_VN        Vietnamese (skip menu)
    .\Translate-PCSuite.ps1 -Language en_US        English (skip menu)
    .\Translate-PCSuite.ps1 -Restore               put the original Chinese files back
    .\Translate-PCSuite.ps1 -BuildOnly             only build into build\<language>\ (no install, no admin)
    .\Translate-PCSuite.ps1 -InstallDir "D:\Programs\pcsuite"   custom PC Suite folder
    .\Translate-PCSuite.ps1 -BackupDir "path"      custom original backup folder
  Encoding: UTF-8 WITH a BOM. Windows PowerShell 5.1 reads a BOM-less file with the ANSI code page, which would
  garble every non-ASCII character (e.g. the Vietnamese menu label).
#>
[CmdletBinding()]
param(
  [string]$Language = "en_US",
  [string]$InstallDir = "",
  [string]$BackupDir = "",
  [switch]$Restore,
  [switch]$BuildOnly,
  [string]$UserAppData = $env:APPDATA,
  [switch]$NoPause
)
$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch {}
# The script sits in the project root; every project path (patches, tools, backup, build) is relative to it.
$Root  = Split-Path -Parent $MyInvocation.MyCommand.Path

# User-given folders become absolute without a trailing backslash: the elevated window starts in System32, so a
# relative path would point elsewhere there.
function Resolve-UserPath([string]$p) {
  if (-not $p) { return $p }
  $full = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($p)
  if ($full.Length -gt 3) { $full = $full.TrimEnd('\') }
  return $full
}
$InstallDir  = Resolve-UserPath $InstallDir
$BackupDir   = Resolve-UserPath $BackupDir
$UserAppData = Resolve-UserPath $UserAppData

# Screen only: plain progress (phases + what changed). No log file is written.
function Write-Step($msg) { Write-Host $msg }
function Write-Phase([int]$n, [int]$total, [string]$title) {
  Write-Host ''
  Write-Host ("[{0}/{1}] {2}" -f $n, $total, $title)
}
function Write-Item([string]$label, [string]$value) {
  Write-Host ("      {0} {1} {2}" -f $label, ('.' * [Math]::Max(2, 22 - $label.Length)), $value)
}
function Stop-Script($msg) {
  Write-Step "ERROR: $msg"
  if (-not $NoPause) { Read-Host 'Press Enter to close' | Out-Null }
  exit 1
}
# language.json: the "codes" map is keyed by the original code literals, which differ only in case ("zh-CN", "zh-cn").
# Windows PowerShell's ConvertFrom-Json rejects such keys, and this script does not need the map: drop it before parsing.
function Read-LanguageJson([string]$file) {
  $raw = [IO.File]::ReadAllText($file, [Text.Encoding]::UTF8)
  # also drop the comma before it when "codes" is the last property ({..., "codes": {...}}): 5.1 rejects ", }"
  $raw = [regex]::Replace($raw, '"codes"\s*:\s*\{[^{}]*\}\s*,|,\s*"codes"\s*:\s*\{[^{}]*\}|"codes"\s*:\s*\{[^{}]*\}', '')
  return ($raw | ConvertFrom-Json)
}

function Read-MenuKey {
  if (-not [Console]::IsInputRedirected) {
    try {
      while ($true) {
        $k = [Console]::ReadKey($true)
        if ($k.Key -eq [ConsoleKey]::Escape) { Write-Host 'Q'; return 'q' }
        $c = ([string]$k.KeyChar).ToLowerInvariant()
        if ($c -match '^[0-9a-z]$') { Write-Host $c; return $c }
      }
    } catch {}
  }
  $line = Read-Host 'Enter choice'
  if ($null -eq $line) { return 'q' }
  return $line.Trim().ToLowerInvariant()
}

# ---------- always run as administrator (asked once, before the menu) ----------
# Installing and restoring write into Program Files, so the script asks for UAC right at the start.
# -BuildOnly only writes into this folder and stays unelevated (used by the test suite).
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $BuildOnly -and -not $isAdmin) {
  Write-Host 'Asking for administrator rights...'
  $argList = @('-NoProfile','-ExecutionPolicy','Bypass','-File',"`"$($MyInvocation.MyCommand.Path)`"")
  # Quote a value for the command line; a final backslash is doubled so it cannot escape the closing quote ("C:\").
  function ConvertTo-Arg([string]$v) { if ($v.EndsWith('\')) { $v += '\' }; return "`"$v`"" }
  # Forward only what the user passed (with the resolved paths), so the elevated window still shows the menu
  # when no mode was given.
  foreach ($kv in $PSBoundParameters.GetEnumerator()) {
    if ($kv.Key -eq 'UserAppData') { continue }
    if ($kv.Value -is [System.Management.Automation.SwitchParameter]) { if ($kv.Value) { $argList += "-$($kv.Key)" } }
    else { $argList += @("-$($kv.Key)", (ConvertTo-Arg (Get-Variable -Name $kv.Key -ValueOnly))) }
  }
  # Keep the signed-in user's AppData (an elevated prompt may run under another admin account).
  $argList += @('-UserAppData', (ConvertTo-Arg $UserAppData))
  try { Start-Process powershell.exe -Verb RunAs -ArgumentList $argList -Wait } catch { Stop-Script 'Administrator permission was not granted.' }
  exit 0
}

# ---------- interactive key-press menu when no explicit mode was passed ----------
if (-not $PSBoundParameters.ContainsKey('Language') -and -not $Restore) {
  $patchesRoot = Join-Path $Root 'patches'
  $extraLocales = @()
  if (Test-Path $patchesRoot) {
    $extraLocales = @(Get-ChildItem $patchesRoot -Directory | Where-Object {
      ($_.Name -notin @('vi_VN','en_US')) -and (Test-Path (Join-Path $_.FullName 'language.json'))
    } | Sort-Object Name | ForEach-Object { $_.Name })
  }
  $viLabel = 'Tiếng Việt'
  $menuMap = @{}
  Write-Host ''
  Write-Host '========================================'
  Write-Host '  AiKu_PCSuite - Language Switcher'
  Write-Host '========================================'
  if (Test-Path (Join-Path $patchesRoot 'vi_VN\language.json')) {
    $menuMap['1'] = @{ action = 'lang'; locale = 'vi_VN' }
    Write-Host "  [1] $viLabel"
  }
  if (Test-Path (Join-Path $patchesRoot 'en_US\language.json')) {
    $menuMap['2'] = @{ action = 'lang'; locale = 'en_US' }
    Write-Host '  [2] English'
  }
  $idx = 3
  foreach ($loc in $extraLocales) {
    $m = Read-LanguageJson (Join-Path $patchesRoot "$loc\language.json")
    $menuMap["$idx"] = @{ action = 'lang'; locale = $loc }
    Write-Host ("  [{0}] {1} ({2})" -f $idx, $m.name, $loc)
    $idx++
  }
  $restoreKey = "$idx"
  if (-not $BuildOnly) {
    $menuMap[$restoreKey] = @{ action = 'restore' }
    Write-Host ("  [{0}] Restore original (Chinese)" -f $restoreKey)
  }
  Write-Host '  [Q] Quit'
  Write-Host '----------------------------------------'
  $validKeys = (($menuMap.Keys | Sort-Object { [int]$_ }) + 'Q') -join ' / '
  while ($true) {
    Write-Host -NoNewline "Press key [$validKeys]: "
    $choice = Read-MenuKey
    if ($choice -eq 'q') { Write-Host 'Cancelled.'; exit 0 }
    if ($menuMap.ContainsKey($choice)) {
      $picked = $menuMap[$choice]
      if ($picked.action -eq 'restore') { $Restore = $true }
      else { $Language = $picked.locale }
      break
    }
    Write-Host "Invalid key '$choice'. Please press $validKeys."
  }
  Write-Host ''
}

# ---------- language ----------
$PatchDir = Join-Path $Root "patches\$Language"
$MetaFile = Join-Path $PatchDir 'language.json'
if (-not $Restore) {
  if (-not (Test-Path $MetaFile)) {
    # Only folders with a language.json can be installed (patches\zh_CN is the Chinese master, not a language).
    $avail = (Get-ChildItem (Join-Path $Root 'patches') -Directory | Where-Object { Test-Path (Join-Path $_.FullName 'language.json') } | ForEach-Object { $_.Name }) -join ', '
    Stop-Script "Unknown language '$Language'. Available: $avail"
  }
  $Meta = Read-LanguageJson $MetaFile
}

# ---------- locate PC Suite ----------
function Find-PCSuite {
  if ($InstallDir -and (Test-Path (Join-Path $InstallDir 'pcsuite.exe'))) { return (Resolve-Path $InstallDir).Path }
  $keys = 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*','HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*','HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*'
  foreach ($k in $keys) {
    foreach ($e in (Get-ItemProperty $k -ErrorAction SilentlyContinue)) {
      $loc = $e.InstallLocation
      if (-not $loc -and $e.UninstallString) { $loc = Split-Path -Parent ($e.UninstallString -replace '"','') }
      if ($loc -and (Test-Path (Join-Path $loc 'pcsuite.exe'))) { return $loc.TrimEnd('\') }
    }
  }
  foreach ($d in @("${env:ProgramFiles(x86)}\pcsuite", "$env:ProgramFiles\pcsuite", "${env:ProgramFiles(x86)}\vivo\pcsuite", "$env:ProgramFiles\vivo\pcsuite")) {
    if (Test-Path (Join-Path $d 'pcsuite.exe')) { return $d }
  }
  return $null
}
$App = Find-PCSuite
if (-not $App) { Stop-Script 'PC Suite (pcsuite.exe) not found. Run again with -InstallDir "<folder that contains pcsuite.exe>".' }


$Node    = Join-Path $App 'pcsuite.exe'
$Version = (Get-Item $Node).VersionInfo.FileVersion
# Original backups live in the MAIN project folder, one folder per PC Suite version: backup\v<version>\.
# A copy inside build-tests\<name>\ uses the main folder's backups instead of keeping its own.
$MainRoot = $Root
$walk = $Root
while ($walk) {
  if ((Split-Path -Leaf $walk) -eq 'build-tests') { $MainRoot = Split-Path -Parent $walk; break }
  $walk = Split-Path -Parent $walk
}
$Backup  = if ($BackupDir) { $BackupDir } else { Join-Path $MainRoot "backup\v$Version" }
$BackupName = if ($Backup -like (Join-Path $MainRoot '*')) { $Backup.Substring($MainRoot.Length).TrimStart('\') } else { $Backup }
$Build   = Join-Path $Root "build\$Language"
# Archive list mirrors tools/archives.js plus the two Qt windows (Phone Mirroring, PC Mode), which get a language byte patch
$Files   = @(
  @{ name = 'app.asar';             label = 'PC Suite';        path = Join-Path $App 'resources\app.asar';             patch = Join-Path $PatchDir 'app.patch.json' },
  @{ name = 'vivoControl_app.asar'; label = 'Remote PC';       path = Join-Path $App 'vivoControl\resources\app.asar'; patch = Join-Path $PatchDir 'vivoControl.patch.json' },
  @{ name = 'vivoScreen.exe';       label = 'Phone Mirroring'; path = Join-Path $App 'vivoScreen\vivoScreen.exe';      patch = $null },
  @{ name = 'PCMode.exe';           label = 'PC Mode';         path = Join-Path $App 'vivoScreen\PCMode.exe';          patch = $null },
  @{ name = 'VClaw_app.asar';       label = 'VClaw';           path = Join-Path $App 'VClaw\resources\app.asar';       patch = Join-Path $PatchDir 'vclaw.patch.json'; check = 'vclaw' }
)
$Config = Join-Path $UserAppData 'pcsuite\config.ini'
Write-Step "PC Suite $Version  ($App)"

function Invoke-Node([string[]]$a) {
  # runs PC Suite's own Electron as Node.js (no separate Node install needed)
  $ErrorActionPreference = 'Continue'
  $env:ELECTRON_RUN_AS_NODE = '1'
  $o = & $Node @a 2>&1 | ForEach-Object { "$_" }
  $code = $LASTEXITCODE
  Remove-Item Env:\ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
  return @{ out = ($o -join "`n"); code = $code }
}
# Translating or restoring replaces files that PC Suite keeps open, so every PC Suite process is force-closed first.
function Close-PCSuite([switch]$Quiet) {
  $names = @('pcsuite','vivocontrol','vivoScreen','PCMode','pc_toast','VClaw')
  $running = @(Get-Process -Name $names -ErrorAction SilentlyContinue)
  if (-not $Quiet) {
    if ($running.Count -eq 0) { Write-Item 'PC Suite' 'not running' }
    else {
      $list = ($running | Group-Object ProcessName | ForEach-Object { if ($_.Count -gt 1) { "$($_.Name) x$($_.Count)" } else { $_.Name } }) -join ', '
      Write-Item 'Force-closed' $list
    }
  }
  foreach ($n in $names) { Get-Process -Name $n -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue }
  $deadline = (Get-Date).AddSeconds(10)
  do {
    $alive = @(Get-Process -Name $names -ErrorAction SilentlyContinue)
    if ($alive.Count -eq 0) { return }
    Start-Sleep -Milliseconds 300
  } while ((Get-Date) -lt $deadline)
  $left = ($alive | ForEach-Object { "$($_.ProcessName)($($_.Id))" }) -join ', '
  Stop-Script "Could not close running processes: $left. Close them in Task Manager and retry."
}
function Start-PCSuite { try { Start-Process explorer.exe "`"$Node`"" } catch { Start-Process $Node } }   # via Explorer = not elevated
function Set-ConfigLanguage([string]$id, [string]$tag) {
  if (-not (Test-Path $Config)) { Write-Item 'Language setting' "skipped (config.ini not found)"; return }
  $t = [IO.File]::ReadAllText($Config)
  if ($t -match 'LanguageID=\d+') { $t = $t -replace 'LanguageID=\d+', "LanguageID=$id" }
  if ($t -match 'LanguageTag=\S+') { $t = $t -replace 'LanguageTag=\S+', "LanguageTag=$tag" }
  [IO.File]::WriteAllText($Config, $t, (New-Object Text.UTF8Encoding($false)))
  Write-Item 'Language setting' "$id / $tag (config.ini)"
}
function Get-ArchiveState($f, [string]$file) { return (Invoke-Node @((Join-Path $Root 'tools\check.js'), $file, $f.check)).out.Trim() }
# VClaw updates on its own, so after a PC Suite update its original may only be in an older backup\v<version>\.
# Returns the newest such copy that is still an original, or $null (only for the default backup location).
function Find-OlderOriginal($f) {
  if ($BackupDir) { return $null }
  $older = @(Get-ChildItem (Join-Path $MainRoot 'backup') -Directory -ErrorAction SilentlyContinue | ForEach-Object { Join-Path $_.FullName $f.name } |
    Where-Object { (Test-Path $_) -and ((Split-Path -Parent $_) -ne $Backup) } | Sort-Object { (Get-Item $_).LastWriteTime } -Descending)
  foreach ($c in $older) { if ((Get-ArchiveState $f $c) -eq 'original') { return $c } }
  return $null
}

# ---------- restore ----------
if ($Restore) {
  if (-not (Test-Path $Backup)) { Stop-Script "No backup for version $Version in $Backup" }
  Write-Phase 1 3 'Closing PC Suite'
  Close-PCSuite
  Write-Phase 2 3 'Restoring the original Chinese files'
  foreach ($f in $Files) {
    $b = Join-Path $Backup $f.name
    if ($f.check) {
      # VClaw: never overwrite an installed copy that is already an original (it may be a newer release than the backup)
      if (-not (Test-Path $f.path)) { continue }
      if ((Get-ArchiveState $f $f.path) -eq 'original') { Write-Item $f.label 'already original'; continue }
      if (-not (Test-Path $b)) { $b = Find-OlderOriginal $f }
      if (-not $b) { Write-Item $f.label 'no original backup - left as is'; continue }
    }
    if (Test-Path $b) { Copy-Item $b $f.path -Force; Write-Item $f.label 'original restored' }
  }
  Write-Phase 3 3 'Settings'
  # Only the language keys go back (the rest of config.ini may have changed since the backup was taken).
  $origId = '2052'; $origTag = 'zh_CN'
  $bc = Join-Path $Backup 'config.ini'
  if (Test-Path $bc) {
    $bt = [IO.File]::ReadAllText($bc)
    $mId = [regex]::Match($bt, 'LanguageID=(\d+)'); $mTag = [regex]::Match($bt, 'LanguageTag=(\S+)')
    if ($mId.Success -and $mTag.Success) { $origId = $mId.Groups[1].Value; $origTag = $mTag.Groups[1].Value }
  }
  Set-ConfigLanguage $origId $origTag
  Start-PCSuite
  Write-Item 'PC Suite' 'started'
  Write-Host ''
  Write-Step 'DONE - original Chinese PC Suite restored.'
  if (-not $NoPause) { Read-Host 'Press Enter to close' | Out-Null }
  exit 0
}
Write-Step "Language: $($Meta.locale)"
$Total = if ($BuildOnly) { 1 } else { 5 }

# ---------- back up originals (once per version, never back up already-translated files) ----------
if (-not $BuildOnly) {
  Write-Phase 1 $Total 'Closing PC Suite'
  Close-PCSuite
  Write-Phase 2 $Total 'Checking the original backup'
}
$savedSomething = $false
$needBaseBackup = $false
foreach ($f in ($Files | Where-Object { -not $_.check })) {
  if ((Test-Path $f.path) -and -not (Test-Path (Join-Path $Backup $f.name))) { $needBaseBackup = $true; break }
}
if ($needBaseBackup) {
  $state = (Invoke-Node @((Join-Path $Root 'tools\check.js'), $Files[0].path)).out.Trim()
  if ($state -eq 'translated' -and -not (Test-Path (Join-Path $Backup 'app.asar'))) {
    Stop-Script "The installed files are already translated but there is no original backup for $Version. Reinstall PC Suite, then run this again."
  }
  # translated install, partial backup: the installed copies of the missing files may be translated too, and the backup
  # must only ever hold vivo's originals, so copy nothing
  if ($state -eq 'translated') {
    $missing = @($Files | Where-Object { -not $_.check -and (Test-Path $_.path) -and -not (Test-Path (Join-Path $Backup $_.name)) } | ForEach-Object { $_.name })
    Stop-Script "The installed files are already translated and $BackupName has no original of: $($missing -join ', '). Reinstall PC Suite, then run this again."
  }
  New-Item -ItemType Directory -Force $Backup | Out-Null
  foreach ($f in ($Files | Where-Object { -not $_.check })) {
    $b = Join-Path $Backup $f.name
    if ((Test-Path $f.path) -and -not (Test-Path $b)) { Copy-Item $f.path $b -Force }
  }
  if ((Test-Path $Config) -and -not (Test-Path (Join-Path $Backup 'config.ini'))) { Copy-Item $Config (Join-Path $Backup 'config.ini') -Force }
  Write-Item 'Originals' "saved to $BackupName"
  $savedSomething = $true
}
# VClaw updates on its own (not with PC Suite): back it up whenever the installed copy is an original
foreach ($f in ($Files | Where-Object { $_.check })) {
  if (-not (Test-Path $f.path)) { continue }
  $state = Get-ArchiveState $f $f.path
  $b = Join-Path $Backup $f.name
  if ($state -eq 'original') {
    if (-not (Test-Path $b) -or (Get-FileHash $b).Hash -ne (Get-FileHash $f.path).Hash) {
      New-Item -ItemType Directory -Force $Backup | Out-Null
      Copy-Item $f.path $b -Force
      Write-Item $f.label 'original saved'
      $savedSomething = $true
    }
  } elseif (-not (Test-Path $b)) {
    $old = Find-OlderOriginal $f
    if ($old) {
      New-Item -ItemType Directory -Force $Backup | Out-Null
      Copy-Item $old $b -Force
      Write-Item $f.label ("original copied from " + (Split-Path -Leaf (Split-Path -Parent $old)))
      $savedSomething = $true
    } else { Write-Item $f.label 'already modified, no original - skipped' }
  }
}
if (-not $BuildOnly -and -not $savedSomething) { Write-Item 'Originals' "already saved ($BackupName)" }

# Phone Mirroring (vivoScreen.exe) and PC Mode (PCMode.exe) are Qt windows sharing one LanguageManager, which loads
# :/translations/win/<code>.qm compiled into the exe for about 60 languages. The Chinese build always uses its default
# "zh-CN" (followed by the fallback "en-US"); replace that default with language.json -> vivoScreen (same length,
# e.g. en-US, vi-VN). A code without a built-in .qm falls back to en-US here; the app itself also falls back to en-US
# if a translation cannot be loaded. An exe without exactly one default is copied unchanged.
function Set-QtLanguage([string]$src, [string]$dst, [string]$label) {
  $b = [IO.File]::ReadAllBytes($src)
  $code = [string]$Meta.vivoScreen
  if ($code -notmatch '^[a-z]{2}-[A-Z]{2}$') { $code = 'en-US' }
  $qm = [Text.Encoding]::BigEndianUnicode.GetBytes("$code.qm")   # Qt resource names are UTF-16BE
  $hasQm = $false; for ($i = 0; $i -le $b.Length - $qm.Length; $i++) { if ($b[$i] -ne $qm[0] -or $b[$i+1] -ne $qm[1]) { continue }; $ok = $true; for ($j = 2; $j -lt $qm.Length; $j++) { if ($b[$i+$j] -ne $qm[$j]) { $ok = $false; break } }; if ($ok) { $hasQm = $true; break } }
  if (-not $hasQm) { Write-Item $label "no built-in $code translation - using en-US"; $code = 'en-US' }
  $pat = [Text.Encoding]::ASCII.GetBytes('zh-CN') + [byte[]](0,0,0) + [Text.Encoding]::ASCII.GetBytes('en-US')
  $hits = @(); for ($i = 0; $i -le $b.Length - $pat.Length; $i++) { if ($b[$i] -ne 0x7A) { continue }; $ok = $true; for ($j = 1; $j -lt $pat.Length; $j++) { if ($b[$i+$j] -ne $pat[$j]) { $ok = $false; break } }; if ($ok) { $hits += $i } }
  if ($hits.Count -eq 1) { $cb = [Text.Encoding]::ASCII.GetBytes($code); for ($j = 0; $j -lt 5; $j++) { $b[$hits[0]+$j] = $cb[$j] }; [IO.File]::WriteAllBytes($dst, $b); Write-Item $label "language set to $code" }
  else { Write-Item $label "language default not found ($($hits.Count) matches) - unchanged"; Copy-Item $src $dst -Force }
}

# ---------- build translated files from the originals ----------
Write-Phase $(if ($BuildOnly) { 1 } else { 3 }) $Total 'Building translated files'
New-Item -ItemType Directory -Force $Build | Out-Null
foreach ($f in $Files) {
  $src = Join-Path $Backup $f.name; $dst = Join-Path $Build $f.name
  if (-not (Test-Path $src)) { Write-Item $f.label $(if (Test-Path $f.path) { 'skipped (no original backup)' } else { 'skipped (not installed)' }); continue }
  if ($f.patch) {
    if (-not (Test-Path $f.patch)) { Write-Item $f.label "skipped (no patch for $Language)"; Copy-Item $src $dst -Force; continue }
    $r = Invoke-Node @((Join-Path $Root 'tools\patcher.js'), $src, $f.patch, $dst)
    if ($r.code -ne 0) { Stop-Script "building $($f.name) failed: $($r.out)" }
    $rep = $r.out | ConvertFrom-Json
    # missingFiles: patched files absent from this version (e.g. renamed VClaw bundles) - their changes are lost too
    $miss = @($rep.missingFiles)
    Write-Item $f.label ("{0} changes applied, {1} not found{2}{3}" -f $rep.applied, $rep.skipped,
      $(if ($miss.Count) { ", $($miss.Count) files missing: " + ($miss -join '; ') } else { '' }),
      $(if ($rep.revertedFiles.Count) { ", left untranslated: " + ($rep.revertedFiles -join '; ') } else { '' }))
    if ($rep.fuzzyFiles -gt 0) { Write-Step "      note: this PC Suite version differs from the one the patch was made for, so changes were matched by surrounding text" }
  } else {
    Set-QtLanguage $src $dst $f.label
  }
}
if ($BuildOnly) { Write-Host ''; Write-Step "DONE - translated files are in $Build (not installed)."; if (-not $NoPause) { Read-Host 'Press Enter to close' | Out-Null }; exit 0 }

# ---------- install ----------
Write-Phase 4 $Total 'Installing'
Close-PCSuite -Quiet
foreach ($f in $Files) {
  $dst = Join-Path $Build $f.name
  if (-not (Test-Path $dst)) { continue }
  Copy-Item $dst $f.path -Force
  if ((Get-FileHash $dst).Hash -ne (Get-FileHash $f.path).Hash) { Stop-Script "copy check failed for $($f.name)" }
  Write-Item $f.label 'installed'
}
Write-Phase 5 $Total 'Settings'
Set-ConfigLanguage $Meta.configIni.LanguageID $Meta.configIni.LanguageTag
Start-PCSuite
Write-Item 'PC Suite' 'started'
Write-Host ''
Write-Step "DONE - PC Suite is now in $($Meta.locale). (If it does not open, end all pcsuite.exe in Task Manager and start it again.)"
if (-not $NoPause) { Read-Host 'Press Enter to close' | Out-Null }
