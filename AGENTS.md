# AGENTS.md — AiKu_PCSuite maintainer guide

The technical reference for anyone, AI assistant or human, who maintains this project: updating the patches for a new
vivo release, adding a language, fixing a translation, or changing the install script. Read it completely before
changing anything. User documentation lives in [README.md](README.md) / [README.vi.md](README.vi.md); the short rule
sheet for Claude Code is [CLAUDE.md](CLAUDE.md).

**What the project is.** vivo PC Suite (vivo办公套件) has two editions. Phones on vivo's Chinese ROM pair only with the
Chinese edition, which ships in Chinese only. AiKu_PCSuite translates that Chinese edition and its companion apps
(Remote PC, VClaw, Phone Mirroring, PC Mode) into English and Vietnamese without touching anything that pairing depends
on.

**The standard is the original Chinese.** Every language is translated directly from vivo's Chinese text. English is
never an intermediary: no dictionary is keyed by English, no language is built from another language's build, and
English is never shown to a translator as the meaning of a Chinese text.

**Contents**
1. [Ground rules](#1-ground-rules)
2. [Environment and the user's starting point](#2-environment-and-the-users-starting-point)
3. [Repository layout](#3-repository-layout)
4. [Architecture](#4-architecture)
5. [How each component chooses its language](#5-how-each-component-chooses-its-language)
6. [The translation layer (`tools/render.js`, `tools/lang.js`)](#6-the-translation-layer-toolsrenderjs-toolslangjs)
7. [Workflows](#7-workflows)
8. [Verification checklist](#8-verification-checklist)
9. [Known limitations and intentional Chinese](#9-known-limitations-and-intentional-chinese)
10. [Pitfalls](#10-pitfalls)

---

## 1. Ground rules

| Rule | Why |
|---|---|
| **Never commit or push** unless the user explicitly asks. | The user reviews every change. |
| **Never change `IS_EXPORT`** (`window.__buildConfig__.IS_EXPORT`, `resources/build-config.json`). | It selects the phone ecosystem; flipping it breaks the connection to Chinese-ROM phones. |
| **Never translate** AI prompts sent to servers, AI keyword lists, compare keys, ids, event names, folder paths (`/DCIM/...`), log / telemetry strings, server error codes, test data, RRULE values (`WEEKLY`, `MO`), country codes. | These are data, not UI. Translating them breaks features. When unsure, leave the literal unmarked (it stays Chinese). |
| **Translate from Chinese only.** Dictionaries are keyed by the original Chinese text; another language's dictionary, patch or build is never a source. | English as a pivot is what made the old Vietnamese drift from the Chinese meaning. |
| **Say what it does, in plain words.** Every translation describes the function exactly as it works, feature names included (§7.5). | User decision for every language. |
| **Never let a marker reach an installable patch or the screen.** | The invisible markers (U+FDD0 / U+FDD1 / U+FDD2) belong to the Chinese master only; `make-lang.js` fails when one is left. |
| **Never commit vivo files** (`/backup/`, `build/`, `*.asar`, `*.exe`) or `/build-tests/`. | Proprietary and large (`app.asar` ~348 MB, `VClaw_app.asar` ~207 MB, over GitHub's 100 MB file limit). `.gitignore` already excludes them; users and the E2E tests create `backup\v<version>\` and `build\` locally. |
| **Keep `Translate-PCSuite.ps1` in UTF-8 with a BOM and the `.cmd` files in UTF-8 without a BOM (non-ASCII only after `chcp 65001`).** | Windows PowerShell 5.1 reads a BOM-less script with the ANSI code page; cmd reads a batch file with the console code page, and a BOM breaks its first line. |
| **Every edited JavaScript file must stay valid.** | All tools syntax-check their output (`tools/jscheck.js`); a file that fails is left untranslated so the app still starts. |
| **Ask before installing.** Installing needs one UAC approval and closes the user's running vivo apps; `-BuildOnly` needs neither. | The user may be in the middle of using PC Suite or a phone connection. |

## 2. Environment and the user's starting point

### What the user has before running the script

The script only translates what is already installed, and it backs up the files it finds the first time. The README
therefore asks users to do this first, in this order:

1. Download PC Suite from vivo's official site, [pc.vivo.com](https://pc.vivo.com/) (button **下载Windows版**), and install
   it, by default in `C:\Program Files (x86)\pcsuite`.
2. Open PC Suite and sign in with the vivo account used on the phone (the sign-in screen is Chinese at this point).
3. Connect the phone once and check that it works, so a later problem can be told apart from a translation problem.
4. Install VClaw and open it once if they use it. Anything installed after the script ran stays Chinese until the
   script runs again.

Consequences for maintainers: the first backup must be taken from an untranslated install (the script refuses to back
up translated files, §4 Backups); the fix for "already translated but no backup" is a reinstall from pc.vivo.com; and the
vivo account page and other server content stay Chinese (§9).

### Machine and tools

- Windows 10/11 with PC Suite in `C:\Program Files (x86)\pcsuite` (`-InstallDir` for another folder; other folders are
  also detected). VClaw, if installed, is in `...\pcsuite\VClaw`; Phone Mirroring and PC Mode are in
  `...\pcsuite\vivoScreen`.
- No Node.js installation is needed: PC Suite's Electron binary runs the tools.
  ```powershell
  $env:ELECTRON_RUN_AS_NODE=1; & "C:\Program Files (x86)\pcsuite\pcsuite.exe" tools\<tool>.js <args>
  ```
  Git Bash: `ELECTRON_RUN_AS_NODE=1 "/c/Program Files (x86)/pcsuite/pcsuite.exe" tools/<tool>.js <args>`
- The JavaScript tokenizer/parser (acorn) is loaded from PC Suite's own `app.asar`
  (`node_modules/terser/node_modules/acorn`).
- Installing needs administrator rights (one UAC prompt); building (`-BuildOnly`) does not.

### The install script

`Translate-PCSuite.ps1` (project root) does, in order: show a key-press menu if neither `-Language` nor `-Restore` is
given (`[1]` Tiếng Việt, `[2]` English, `[3]` Restore original); find PC Suite; close PC Suite, Remote PC, Phone
Mirroring, PC Mode, VClaw and `pc_toast` and check that they exited; back up the originals (§4); build from
`patches\<language>\`; install; set `config.ini`; restart PC Suite. Output goes to the console only; no log file is
written.

| Option | Effect |
|---|---|
| `-Language <xx_YY>` | Skip the menu and install that language (any `patches\<locale>` with a `language.json`). |
| `-Restore` | Put the backed-up original files back. |
| `-BuildOnly` | Build into `build\<language>\` only: no install, no UAC, running apps untouched. Still creates the backup. |
| `-InstallDir <path>` / `-BackupDir <path>` | Custom PC Suite folder / custom backup folder. |
| `-NoPause` | Do not wait for a key at the end (tests, automation). |
| `-UserAppData <path>` | Folder that holds `pcsuite\config.ini` (default `%APPDATA%`). The script passes it on when it restarts itself as administrator, so the signed-in user's `config.ini` is changed, not the administrator's. |

Each component prints one result line, e.g. `PC Suite ...... <N> changes applied, 0 not found`. The run ends with
`Finished.` or `Finished with errors - see the messages above`.

## 3. Repository layout

| Path | Purpose |
|---|---|
| `Translate-PCSuite.ps1` | End-user script (§2). Lives in the project root, which is also the root it resolves. |
| `Translate-PCSuite.cmd` | Double-click menu (`[1]` Tiếng Việt, `[2]` English, `[3]` Restore, `[Q]` Quit); asks for administrator rights and calls the `.ps1`. UTF-8 without BOM, `chcp 65001`, CRLF. |
| `script/1. English.cmd`, `script/2. Tiếng Việt.cmd`, `script/3. Restore original (Chinese).cmd` | One-click shortcuts that call `..\Translate-PCSuite.cmd` with `-Language` / `-Restore`. |
| `patches/zh_CN/*.patch.json` | **Chinese master**, made by hand: original → *marked Chinese* + language-neutral code edits (§6.1). No `language.json`, so the script never offers it. Edit only with `tools/edit-master.js`. |
| `patches/<locale>/*.patch.json` | Generated installable patches for every language, en_US included. Never edit by hand. |
| `patches/<locale>/language.json` | Copy of the language metadata read by the script (`name`, `locale`, `configIni`, `vivoScreen`). |
| `translations/<locale>/strings.json` | Dictionary keyed by the original Chinese text → target language (§6.2). The only file translators edit. |
| `translations/<locale>/language.json` | Language codes, formats, locale completion, vendor file names (§6.5). |
| `translations/zh_CN/strings.json` | Generated side-by-side overview `{ "<Chinese>": { "en_US": "…", "vi_VN": "…" } }` written by `tools/make-zh.js`. No `language.json`, so it is never built or installed. Reference only, never a translation source. |
| `img/<zh_CN\|en_US\|vi_VN>/<screen>_<locale>.jpeg` | README gallery screenshots: the same 27 screens per language, same crop and blur (e.g. `PC_Suite_Home_vi_VN.jpeg`, `Remote_PC_Setting_en_US.jpeg`). |
| `tools/archives.js` | The list of patched archives (name, patch file, install path, check mode). |
| `tools/asar.js` | Read and repack `.asar` archives (keeps file order, recomputes SHA-256 integrity, 4 MB blocks). |
| `tools/patcher.js` | Apply a patch: exact by offset when the file hash matches, otherwise each hunk is located by its context. |
| `tools/mkpatch.js` | Diff original vs. changed archive → patch (hunks `{p,a,o,n,b}`: offset, 60 chars before, old, new, 60 chars after). |
| `tools/edit-master.js` | Apply a JSON list of edits (find/replace/count, plus `mark`) to the Chinese master and regenerate its patch. |
| `tools/render.js` | Marker renderer: finds the marked units of a JS/HTML file and renders them through a dictionary in the original code shape. |
| `tools/lang.js` | `extract` the keys of the marked build into a dictionary; `build` one language from the marked build (render + locale fill + `sourceReplace`). |
| `tools/make-lang.js` | Full pipeline for one locale (every locale, en_US included): master build → extract → build → mkpatch → copy `language.json`. The last two steps run only when the build has no errors, so `patches/<locale>/` is never overwritten with a broken patch. |
| `tools/make-zh.js` | Writes the `translations/zh_CN/strings.json` overview. |
| `tools/scan-cjk.js` | Chinese left in the builds; `--candidates` lists unmarked Chinese literals after a vivo update. |
| `tools/scan-cloud.js` | Texts of the cached vivo cloud pages that the `webviewPreload.js` translator does not know yet (§5, §7.6). |
| `tools/audit-vi.js` | Static audit of the Vietnamese dictionary (Chinese left, placeholders, empty values, glossary slips, length). |
| `tools/i18next-bundle.js` | Reads the i18next resources bundled into a Vite build (VClaw). |
| `tools/jscheck.js` | Syntax check: `vm.Script` for classic scripts, acorn (`sourceType: module`) for ES modules (`import` / `export`, `import.meta`, top-level `await`). |
| `tools/check.js` | Prints `original` / `translated` for an archive (`check.js <asar> [vclaw]`). |
| `tools/compare.js` | Compares the contents of two archives (ignores layout) and verifies integrity. |
| `tools/util.js` | Shared helpers (backup lookup, acorn loader, running a tool with PC Suite's engine). |
| `tests/` | Runner `run.js`, shared `helpers.js` and the suites (§8). |
| `README.md`, `README.vi.md` | User documentation, English and Vietnamese: one document in two languages (§7.7). |
| `AGENTS.md`, `CLAUDE.md` | This guide, and the short rule sheet for Claude Code that points here. |
| `LICENSE` | MIT license. |
| `.gitattributes` | CRLF for `*.cmd` and `*.ps1`; marks `*.patch.json` as generated. |

Local working folders, all lower-case and git-ignored (`tools/util.js`, the script and the tests use these exact names):

| Folder | Contents | Created by |
|---|---|---|
| `backup\v<PC Suite version>\` | vivo's original `app.asar`, `vivoControl_app.asar`, `VClaw_app.asar`, `vivoScreen.exe`, `PCMode.exe`, `config.ini`. The only input that cannot be regenerated from the repository. A project copy in `build-tests\<name>\` uses the main folder's. | `Translate-PCSuite.ps1` (any run, `-BuildOnly` included) |
| `build\zh_CN\` | Marked Chinese archives plus `<archive>.sha` cache stamps. Needed by `make-lang.js` and the E2E tests. | `make-lang.js`, `edit-master.js` |
| `build\<locale>\` | Translated archives and exes, copied into PC Suite on install (~600 MB per language). | `make-lang.js`, the script |
| `build\catalog-<locale>.json`, `build\candidates.json`, `build\cloud-candidates.json` | Translation context, unmarked-literal and cloud-page suggestions. | `lang.js extract`, `scan-cjk.js`, `scan-cloud.js` |
| `build-tests\` | Temporary project copies for tests. | tests |

Everything in `build\` can be deleted and rebuilt as long as `backup\` exists.

## 4. Architecture

Two layers. Only the Chinese master is made by hand; every language is generated from the marked Chinese build with one
dictionary keyed by Chinese.

```
original archive (Chinese, vivo)        backup\v<version>\<archive>
   │  patches/zh_CN/<patch>.patch.json   hand-made: markers on UI literals + language-neutral code edits
   ▼  tools/patcher.js
marked Chinese archive                  build\zh_CN\<archive>         (never installed)
   │  translations/<locale>/strings.json     dictionary: original Chinese → target
   │  translations/<locale>/language.json    codes, formats, locale completion, vendor file names
   ▼  tools/lang.js build  (tools/render.js)
translated archive                      build\<locale>\<archive>
   │  tools/mkpatch.js (diff against the ORIGINAL)
   ▼
patches/<locale>/<patch>.patch.json     what Translate-PCSuite.ps1 applies
```

The only inputs of a language are the originals, `patches/zh_CN` and `translations/<locale>/`. The no-intermediary test
(§8) builds vi_VN in a project copy that has no en_US file at all and requires identical patches.

### Patched components

| Name | Installed at (under `pcsuite\`) | Patch | Notes |
|---|---|---|---|
| `app.asar` | `resources\app.asar` | `app.patch.json` | PC Suite (Vue 2 + webpack + vue-i18n). |
| `vivoControl_app.asar` | `vivoControl\resources\app.asar` | `vivoControl.patch.json` | Remote PC window. |
| `VClaw_app.asar` | `VClaw\resources\app.asar` | `vclaw.patch.json` | VClaw AI assistant (React + Vite + i18next). Optional component. |
| `vivoScreen.exe` | `vivoScreen\vivoScreen.exe` | — | Phone Mirroring (Qt). Byte-patched: default `zh-CN` → `language.json → vivoScreen` (§5). |
| `PCMode.exe` | `vivoScreen\PCMode.exe` | — | PC Mode (Qt). Same `LanguageManager` and same byte patch as Phone Mirroring, same `vivoScreen` code. |

### Patch format and robustness

Each hunk stores its offset, the original text, the new text and 60 characters of context on each side.
- Same file hash → hunks are replayed by offset (byte-exact).
- Different version → each hunk is located by context; hunks that cannot be found are skipped and counted.
- Any JavaScript file that fails the syntax check is left original (`revertedFiles`), so the app always starts.
- Installable patches (`patches/<locale>/`) are diffs against the original and never contain markers; the master's
  patches do, and `patches/zh_CN/` has no `language.json`, so the script never lists it.

### Backups

`Translate-PCSuite.ps1` backs up the originals once per PC Suite version into `backup\v<version>\` of the main folder
(`app.asar`, `vivoControl_app.asar`, `vivoScreen.exe`, `PCMode.exe`, `config.ini`) and always builds from those
originals. It refuses to back up files that are already translated (`check.js`); the user then has to reinstall PC Suite
from pc.vivo.com. This also holds for a partial backup: when `app.asar` is translated, the script copies nothing into
the backup, even if only another file (say `PCMode.exe`) is missing there, and stops with the names of the missing
files, because the installed copies may be translated too. VClaw is updated independently of PC Suite, so its archive is backed up **every time the installed
copy is an original** (new VClaw release ⇒ fresh backup). If the installed VClaw is translated and the current version
folder has no copy (PC Suite was updated, VClaw was not), the newest original `VClaw_app.asar` from an older
`backup\v*\` folder is copied in.

Restore copies every backed-up file back, PC Mode included, except that a VClaw that is already an original is left
alone (it may be a newer release than the backup); `config.ini` gets back only its `LanguageID` / `LanguageTag`. A
result line ending in `N files missing: ...` means patched files no longer exist in that version (renamed bundles):
treat it like `not found`. A `-BuildOnly` run also creates the backup (reading `Program Files` needs no administrator
rights).

## 5. How each component chooses its language

### PC Suite (`app.asar`)

The Chinese build forces Chinese in many places: `if(!n)return"zh_CN"`, `n?o():"zh_CN"`, `this._currentLanguage="zh_CN"`,
`setItem("currentLanguage","zh_CN")`, `vLang "vzh_rCN"`, TinyMCE `language:"zh_CN"`, `Intl.DateTimeFormat("zh-CN")`, …
The master writes each of these as a **marked original code** (`"\uFDD0zh_CN"`), and `language.json → codes`, keyed by
the original code literal, maps it per language (`zh_CN` → `vi_VN`, `zh_CN_in` → `vi_VN_in`, `zh-CN` → `vi-VN`,
`zh-cn`/`zh` → `vi`, `vzh_rCN` → `vvi`, `en-US` → `vi-VN`; English maps `en-US` → `en-GB` as the old English master did).
Only marked literals change: an unmarked `"zh_CN"` (a compare key, a locale file name, `fallbackLocale`) stays as vivo
wrote it. `fallbackLocale` keeps vivo's original value (Chinese in this build); the locales are completed from zh_CN
(§6.6), so the fallback is not reached — and if it were, Chinese would show, never English or a raw key.

The Notes editor (TinyMCE) appends `_in` to the language when `IS_EXPORT` is false (`…IS_EXPORT?e:e+"_in"` in
`app-modules-note.js`), so it loads `static/tinymce/<date>/langs/<locale>_in.js`. vivo ships only `zh_CN_in.js`; every
language (English included) needs a `tinymce` locale entry (§6.6) that builds `<locale>_in.js` from vivo's
`<locale>.js` plus the `zh_CN_in.js` keys — without it the editor shows raw keys (`headingLabel`, `noteCountWithNum`,
`editorAiWinPlaceholder`).

Locales: `dist/electron/locales-<locale>.js` (webpack chunk; modules `ID:function(e){e.exports=JSON.parse('…')}` and a map
`{"./common.json":ID,…}`) and `dist/electron/locales/<locale>/framework.json`. The `langMap` in `renderer.js`
(`{region:"vi_VN",vRegion:"vvi",code:"1066",…}`) lists region, vivo region and LCID of every supported language.

### Cloud service pages (vivo web pages in `app.asar`'s cloud window)

The Home cards and sidebar entries Contacts (联系人), Browser (浏览器), Spam blocking (骚扰拦截), Cloud Drive (云盘) and
Find device (查找设备) carry `isPageYun:!0`: `main.js → createCloudWindow` opens a child window whose `<webview>` loads
`yun.vivo.com.cn/<page>` with `dist/electron/webviewPreload.js` as preload (`163.js → preloadUrl`). The text comes from
vivo's website, not from the archive; the site has no locales of its own (it receives `commonData.lang` and ignores it).
These pages need the signed-in vivo account.

The master therefore adds a language-neutral translator at the start of module 5 of `webviewPreload.js`:
- A table of rows `["<Chinese>", "﷐<Chinese>"]`: the first literal is the unmarked lookup key, the second a marked UI
  literal that every language renders through its dictionary (a role tag where one Chinese text needs a second
  rendering, e.g. `手机@@r4` for the contact phone-type label). Rows whose two values are equal (the Chinese master) are
  skipped, so Chinese does nothing.
- Keys may contain placeholders (`{0}`, `{n}`, `{total}`): they match any text and are copied into the translation;
  a Chinese capture is translated when it is itself a key, and a template whose fixed text is shorter than 4 characters
  rejects untranslatable Chinese captures. Fallbacks: `<key>（N）` → `<translation> (N)`, `<key>：<rest>` and a lone
  `（N）` → ` (N)`.
- It translates text nodes and the `placeholder` / `title` attributes on load and through a `MutationObserver`, keeps
  the edge whitespace, and never touches `SCRIPT`, `STYLE`, `TEXTAREA`, `NOSCRIPT` or editable content.

The keys were collected from the site's own bundles (pages `pc-Contacts`, `pc-Browser`, `pc-MessageIntercept`,
`pc-Clouddisk`, `pc-FindPhone`, their shared chunks, the app shell and Element UI's zh-CN pagination/empty texts), read
from PC Suite's cache (`%APPDATA%\pcsuite\Partitions\login\Cache\Cache_Data`, gzip bodies in `f_*` and the `data_*`
block files) with sentences rebuilt as whole units, as `lang.js` does. vivo can change the site at any time: a new or
reworded text stays Chinese until a row is added (§7.6).

### Remote PC (`vivoControl_app.asar`)

Locales `dist/assets/lang/v<code>.json` (`vus.json`, `vvi.json`, …), filled from `vzh_rCN.json`; the marked code
`vzh_rCN` → `vus` / `vvi` via `codes`.

### Phone Mirroring (`vivoScreen.exe`) and PC Mode (`PCMode.exe`)

Both are Qt programs with the same `LanguageManager`: it loads `:/translations/win/<code>.qm` from the Qt resources
compiled into the exe (Phone Mirroring log: `%APPDATA%\pcsuite\log\mirrorscreen_log\VivoScreen_<date>.log`,
`load translation … result:true`). 7.0.6 contains about 60 complete `.qm` files (156 messages each), `vi-VN.qm` included;
`PCMode.exe` contains `vi-VN.qm` and `en-US.qm`. The Chinese build ignores `config.json` and always loads its default
`"zh-CN"` (ASCII, directly followed by `\0\0\0` and the fallback `"en-US"`; one match in each exe — offset 1,920,920 in
7.0.6's `PCMode.exe`). `Set-QtLanguage` in the script overwrites that 5-byte default with `language.json → vivoScreen`
in both exes after checking that the exe contains the UTF-16BE resource name `<code>.qm`; otherwise it uses `en-US`. An
exe without exactly one default is copied unchanged (`language default not found (N matches) - unchanged`). If a
translation fails to load, the app itself falls back to `en-US`. To list the built-in codes, search the exe for UTF-16BE
names ending in `.qm` (pattern `xx-YY.qm`; note `iw-IL`, `in-ID`, `my-ZG`).

### VClaw (`VClaw_app.asar`)

- Electron + Vite + React + i18next; renderer bundles are ES modules named `dist/assets/index-<hash>.js`.
- Chinese is forced in the renderer (`isExport=${l}`),l?d:"zh_CN"`) and in the main process (default settings,
  `getSetting("language")||"zh_CN"`, `gn("language","zh_CN")`, `settings:getLanguageSync` returning `"zh_CN"`). VClaw does
  not read PC Suite's language at start-up (`%APPDATA%\pcsuite\config.json` has no `currentLanguage`); it only follows
  PC Suite's WebSocket `language-changed` event. The master marks these codes; `codes` maps them.
- The preload sets `window.electron.appName = "小V Claw"`, which is injected as `common:appName` into every language; it
  is a marked UI text (English: `VClaw`). The SQL notebook name `'小V Claw'` is a database key and stays Chinese (§9).
- Some VClaw texts are English in vivo's own build (OAuth login dialog, environment check, scheduled-task notices); the
  master marks them and their keys are `en:<text>` (§6.2).
- VClaw ships a `vi_VN` locale that lacks whole namespaces (agents, clawh5, dashboard, setup) and some keys; locale type
  `i18next-bundle` fills them from zh_CN (§6.6). VClaw's own `fallbackLng:"en_US"` is unchanged vivo code and is not
  reached once its locales are completed.
- Bundle names contain a content hash, so every VClaw release renames them: re-create the master edits for the renamed
  files (§7.2), use `*` in `language.json` file patterns, and update full paths in `localeFixes`.

## 6. The translation layer (`tools/render.js`, `tools/lang.js`)

### 6.1 The Chinese master and the marker grammar

`patches/zh_CN/<patch>.patch.json` is an ordinary `mkpatch` patch: original archive → marked Chinese archive
(`build\zh_CN\<archive>`). It contains:
1. A marker at the start of every literal that is UI text. The text itself stays Chinese.
2. Every language-neutral code edit: forced language codes written as marked original codes, Chinese-only branch
   bypasses, asset-path fixes (`i.p+` removals), CJK filters, the BlueLM fallback overlay, vivoControl's local `isEx`
   flags (not `IS_EXPORT`), the D/M/Y date-field order, CSS layout blocks.
3. Code rewritten **in Chinese** where the original shape cannot carry other languages (date assembly, lunar dates,
   weekday/ordinal arrays, Chinese-keyed maps, the date converter); every language then renders it through its dictionary.

Marker grammar (Unicode non-characters that occur in no original file):

| Marker | Where | Meaning |
|---|---|---|
| `\uFDD0` MARK | start of a string literal, or of a template literal's first quasi | **UI unit**. If the literal is an operand of a sentence root — a `+` chain or a `"…".concat()` chain — the whole sentence is the unit; a marked template literal is one unit. Up to two Chinese ternaries inside a sentence (`(a?"明":"昨")+"天"`) are split into whole-sentence variants. With three or more, the markers in the ternaries are not rendered: the build reports `marker left in output` and the file stays untranslated, so mark such a sentence's ternaries as separate units (`ATOM`) instead. |
| `\uFDD2` ATOM | instead of MARK | this literal alone, never expanded into a sentence |
| `\uFDD1<tag>` TAG | end of a literal | role tag: the key becomes `<text>@@<tag>` (`@@r2`, `@@r3` … for a second rendering of the same Chinese; `@@fmt` for date patterns) |

- `JSON.parse('…')` payloads: every leaf that starts with MARK is a unit. HTML: MARK + text up to the next `<`, `"` or MARK.
- Marked non-Chinese literals: language codes (`"\uFDD0zh_CN"` → `codes`), `"\uFDD0@name"` format slots (→ `formats`),
  date patterns with the `fmt` tag (`"\uFDD0YYYY/MM/DD\uFDD1fmt"` → key `YYYY/MM/DD@@fmt`), any other text that is English
  in vivo's own build (`"\uFDD0Agents"` → key `en:Agents`).
- Unmarked Chinese stays Chinese in every language. The master's marks carry over the verified decisions of the old
  English master about which Chinese strings are UI, site by site.

### 6.2 Keys and dictionary format

`translations/<locale>/strings.json` is flat, keyed by the original text:

```json
{ "收起": "Thu gọn", "版本信息": "Thông tin phiên bản",
  "当前已存在此{$1}，是否用正在{$2}的{$1}替换它？": "{$1} này đã tồn tại. Thay bằng {$1} đang {$2}?",
  "YYYY/MM/DD HH:mm@@fmt": "DD/MM/YYYY HH:mm" }
```

- Chinese text: the trimmed Chinese; the literal's edge spaces are re-applied unless the translation brings its own.
- Sentences: `{$1}…{$n}` stand for the non-text operands, numbered by distinct operand source in order of first
  appearance (they cannot collide with vivo's runtime `{0}`, `{name}`, `{{x}}`, `%s`). A translation may move, repeat or
  leave out a `{$n}` but never invent one. Filters: `{$1|lower}`, `{$1|upper}`, `{$1|cap}` (first letter upper case),
  `{$1|-1}`, `{$1|+1}` (numeric).
- Role tags `<text>@@<tag>`; date patterns `<pattern>@@fmt` / `@@date`; English originals `en:<text>`. Codes are not
  dictionary keys (`codes`), nor are format slots (`formats`).
- `""` = not translated: the original Chinese stays in the build (never English).
- A value equal to its key = deliberately unchanged (brands, formats).
- vivo's own placeholders (`{0}`, `{name}`, `{{x}}`, `%s`, `%d`), HTML tags and `\n` must match exactly
  (`placeholderMismatches` must be 0).

### 6.3 `lang.js build`: rendering a language

`lang.js build <langDir> <name> <original.asar> <marked.asar> <out.asar>` (`<name>` = `app.asar`,
`vivoControl_app.asar` or `VClaw_app.asar`):
1. For every `.js` / `.html` file that contains a marker: parse with acorn (script, else module), collect the units,
   look each key up in `codes` → `formats` → `strings`. A missing key keeps the original Chinese bytes of the unit.
2. Render in the **original shape**: a single literal keeps its quote and escape style; `+` chains stay `"…"+op+"…"`
   (with `""+` when the translation starts with an operand); `.concat()` and template literals keep their form.
   Reordering is free; when an operand has side effects (call, assignment, `++`/`--`, `await`, `yield`) and the
   translation reorders, repeats or drops it, the sentence is wrapped as `((__1,__2)=>…)(op1,op2)` so the operands are
   evaluated once, in the original order. Template output only produces `${…}` from placeholders.
3. JSON leaves are replaced and re-encoded with the payload's quote; HTML runs are HTML-escaped.
4. Markers are stripped and `checkJs` runs. On failure the file falls back to the master file with markers stripped
   (Chinese text, code edits kept) and is listed in `revertedFiles`. A marker in a `.css` / `.json` file is stripped and
   listed too.
5. `sourceReplace` (§6.7), then the locale files (§6.6), then the archive is written.

The report (one JSON line per archive): `files`, `units`, `localeValues`, `untranslated` (+ sample), `revertedFiles`,
`markersLeft`, `placeholderMismatches`, `keysNotInOriginal` (every used key without Chinese — `en:`, `@@fmt` — must occur
verbatim in the original file; catches English leaking into keys), `localeMissing` (+ sample: Chinese locale paths
without a translation), `sourceReplace`. `make-lang.js` exits with an error, without writing `patches/<locale>/`, when
`markersLeft` or `keysNotInOriginal` is not 0 or a `localeFixes` path matches nothing.

### 6.4 `lang.js extract`: the dictionary and the catalog

`lang.js extract <langDir> <name> <marked.asar> [<name> <marked.asar> …] [--prune]` runs the same unit scan over the
marked build plus every Chinese text of the zh_CN locale files, keeps existing values, and adds new keys. A new key is
**pre-filled with vivo's official text for that language** (the value at the same path in vivo's target-language
locale, written by vivo from Chinese) when it keeps the Chinese placeholders; otherwise it gets `""`. Obsolete keys are
reported (`--prune` drops them; `make-lang.js --prune` refuses to run unless every archive is in the backup folder,
because the keys of a missing archive would look obsolete). It also writes `build\catalog-<locale>.json`: per key the
number of occurrences, up to six locations (`archive:file` or `archive:file#path`), the neighbouring source text, and
vivo's official translation where vivo ships one. The report: `keys`, `translated`, `prefilledFromVivo`,
`untranslated`, `obsolete`, `placeholderMismatches`.

### 6.5 `language.json` reference

```jsonc
{
  "name": "Tiếng Việt", "locale": "vi_VN", "about": "…",
  "codes": { "zh_CN": "vi_VN", "zh_CN_in": "vi_VN_in", "zh-CN": "vi-VN", "zh-cn": "vi", "zh": "vi",
             "vzh_rCN": "vvi", "en-US": "vi-VN" },          // keyed by the ORIGINAL code literal; marked literals only
  "formats": {},                                  // values of "@name" format slots
  "configIni": { "LanguageID": "1066", "LanguageTag": "vi_VN" },
  "vivoScreen": "vi-VN",                          // .qm code for Phone Mirroring AND PC Mode (§5); en-US if the exe lacks it
  "localeSource": "dictionary",                   // or "vivo" (see below)
  "localeFixes": [],                              // with "vivo": "<file>#<key path>" entries where the dictionary wins
  "asars": {
    "<archive name>": {
      "locales": [ … ],                           // §6.6
      "sourceReplace": [ … ]                      // §6.7
    }
  }
}
```

- `localeSource: "dictionary"` (default): the dictionary is the single source for locale texts too, so the same Chinese
  text reads the same in hard-coded code and in locale files, and a code literal compared with a `$t()` value stays equal.
  Vietnamese and English both use this.
- `localeSource: "vivo"`: vivo's own non-empty, non-Chinese target-language locale text is kept, except at the
  `localeFixes` paths (`<file>#<key path>`); the dictionary fills every gap. No language uses it any more: it would
  bring back vivo's own wording (e.g. "Infinite collaboration") instead of the plain rewrite.

### 6.6 Completing the app's own locales (`locales`)

Every entry reads the **zh_CN** locale as `from`. For each zh leaf path: a `keep` path keeps vivo's target value; with
`localeSource: "vivo"`, vivo's target text wins outside `localeFixes`; otherwise the dictionary translation of the zh
value; otherwise vivo's target value when it is non-empty and not still Chinese; otherwise the zh value (counted in
`localeMissing`). Paths missing from the target are appended in zh order; target-only paths stay.

| `type` | Fields | Behaviour |
|---|---|---|
| `webpack` | `from`, `to` (e.g. `dist/electron/locales-zh_CN.js` → `locales-vi_VN.js`) | Fills every namespace module of `to`. A missing namespace becomes a new module (id ≥ 990000) plus a map entry. |
| `json` | `from`, `to` (e.g. `framework.json`, vivoControl `vzh_rCN.json` → `vvi.json`) | Same for a JSON file; indentation, BOM and CRLF are preserved. |
| `tinymce` | `from` (`…/langs/zh_CN_in.js`), `base` (vivo's `…/langs/<locale>.js`), `to` (`…/langs/<locale>_in.js`), `code` (`<locale>_in`); `*` allowed, `from`/`to` are taken from the folder of each `base` | Writes a TinyMCE language pack `to` (new file if missing) registered as `code`: the `base` pack plus the `zh_CN_in.js` keys through the dictionary. Keys without a translation are left out rather than written in Chinese. Needed because the Notes editor asks for `<language>_in` (§5). |
| `i18next-bundle` | `file` (may contain `*`), `anchor`, `from` (`zh_CN`), `to` | Reads the bundled i18next resources (`tools/i18next-bundle.js`, ~30 s for a 15 MB bundle) and injects the filled values into `resources[to]` immediately before `anchor` (deep merge). |

Options per entry: `keep` — key paths (short, or full `<file>#<path>`) that keep vivo's shipped value even when the
dictionary differs (one Chinese text that needs two renderings); `mode: "replace"` — ignore the shipped target values and
build every value from zh_CN (the `to` file must exist; meant for a language vivo does not ship).

### 6.7 Exact source replacements (`sourceReplace`)

Only for vendor file names that a code mapping cannot express:

```json
{ "files": ["dist/electron/renderer.js", "dist/electron/child-window.js", "dist/electron/module-share-preview.js"],
  "find": "\"./vi.js\":1787,", "replace": "\"./vi_VN.js\":1787," }
```

- Replaces **all** occurrences; runs **after** rendering, so `find` must match the rendered text.
- `file` or `files: [...]`; paths may contain `*` (then only matching files that contain `find` are changed).
- A replacement that no longer matches is reported in `revertedFiles` — after an update, look up the new text.
- vi_VN uses one: the Element (`la`) locale loader key (`"./vi.js"` → `"./vi_VN.js"`, otherwise date pickers fall back
  to vivo's default). UI text never goes here: it belongs in the master (marks, Chinese rewrites) and the dictionary.

## 7. Workflows

### 7.1 A new PC Suite version

1. Install the new version from pc.vivo.com over a clean (untranslated) install, sign in, then run
   `Translate-PCSuite.ps1 -Language en_US -BuildOnly -NoPause` once (no administrator rights needed). It backs up the new
   originals to `backup\v<new version>\` and shows how the installable patches fare (`N changes applied, M not found`).
2. `make-lang.js en_US`. Step 1 applies the master by context and reports skipped hunks, `missingFiles` and
   `revertedFiles` (`WARNING: the master did not apply cleanly`, repeated on every run until it is repaired). Repair the
   master for each one (§7.3): find the new code, write edits, regenerate. `edit-master.js` refuses to save while the
   master does not apply cleanly (saving would drop every hunk that did not apply): put all repairs in one edits file,
   or pass `--accept-loss` once you have listed what will be lost.
3. `scan-cjk.js --candidates` lists Chinese literals in app code of the new `build\zh_CN` that are not marked, with a
   `likelyUi` guess (the text is already a dictionary key and the literal is not in a protected spot: object key,
   comparison, `case`, log/telemetry call) and a ready-made `edit-master.js` entry for each, in `build\candidates.json`.
   These are suggestions only: confirm each one against §1 before marking it, then apply the confirmed entries with
   `edit-master.js`.
4. Re-check every "forced zh_CN" spot (§5) — new code may add more; mark them as codes.
5. For every language: `make-lang.js <locale> --extract-only` → translate the new `""` keys from the Chinese (§7.5) →
   `make-lang.js <locale>`. Then `make-zh.js`.
6. Update the version badges, the reference numbers in §8 and the README text (§7.7). Verify (§8).

### 7.2 A new VClaw version

The script backs up the new original automatically. Bundle names change with every release, so:
1. `make-lang.js en_US`: step 1 reports `missingFiles` for the renamed bundles.
2. Re-create the master edits for the renamed files with `edit-master.js VClaw_app.asar <edits.json>` (the find
   strings rarely change; only the file names do), then run `scan-cjk.js --candidates` for new texts.
3. If a language uses `localeSource: "vivo"`, update the full bundle paths in its `localeFixes` (`make-lang.js` fails
   with `localeFixes paths that match nothing` until you do).
4. `make-lang.js <locale>` for every language; check that the `i18next-bundle` entry still finds its anchor (otherwise
   `revertedFiles` lists `i18next bundle not found`).

### 7.3 Editing the Chinese master

Write the edits as JSON (with the file-writing tool) and let the tool apply, check and regenerate. Markers are written as
JSON escapes (`\uFDD0`, `\uFDD1r2`, `\uFDD2`). Example of the format:

```json
[
  { "file": "dist/electron/main.js", "find": "showSaveDialog({title:\"文件另存为\"", "mark": ["文件另存为"], "count": 1 },
  { "file": "dist/electron/8.js", "find": "message:\"插入表格数量不能超过\".concat(", "mark": ["插入表格数量不能超过"], "count": 2 },
  { "file": "dist/electron/renderer.js", "find": "label:\"下一步\",type:2", "replace": "label:\"\uFDD0下一步\uFDD1r2\",type:2", "count": 1 },
  { "file": "dist/electron/*.js", "find": { "regex": "locale:\"zh-CN\"" }, "replace": "locale:\"\uFDD0zh-CN\"", "count": 3 }
]
```

```powershell
tools\edit-master.js app.asar edits.json --dry-run    # check counts, syntax and marker positions only
tools\edit-master.js app.asar edits.json              # write build\zh_CN\app.asar and patches\zh_CN\app.patch.json
```

- Archives: `app.asar`, `vivoControl_app.asar`, `VClaw_app.asar`; `--backup <folder>` picks other originals.
- `find` is a text or `{ "regex": "…", "flags": "…" }` and must match the **current marked build**; `count` (default 1)
  is the expected number of occurrences in total (`file` may contain `*`). Wrong counts, syntax errors or a marker that
  does not sit at a literal edge stop the tool and nothing is written.
- `mark` (instead of `replace`, plain-text `find` only) puts MARK right after the opening quote of each listed literal
  inside every occurrence of `find`.
- Mark only UI text, never the categories in §1. One MARK on the first Chinese literal of a sentence is enough; use ATOM
  to keep a literal out of its sentence; give single-character or punctuation-only Chinese, and a Chinese text that needs
  a different rendering in another place, a role tag. Text in the master stays Chinese — no language-specific text.
- The tool clears the `make-lang.js` cache stamp. Then run `make-lang.js <locale>` for every language.

### 7.4 Adding a language

1. Check which locales the apps ship: `dist/electron/locales-<xx_YY>.js`, `dist/electron/locales/<xx_YY>/framework.json`,
   TinyMCE `dist/electron/static/tinymce/*/langs/<xx_YY>.js`, vivoControl `dist/assets/lang/v<code>.json`,
   VClaw `resources/locales/<xx_YY>/`. Take region, vRegion and LCID from `langMap` in `renderer.js`.
2. Copy `translations/vi_VN/language.json` to `translations/<xx_YY>/`; adjust `name`, `locale`, `about`, `codes` (keys
   stay the original codes `zh_CN`, `zh_CN_in`, `zh-CN`, `zh-cn`, `zh`, `vzh_rCN`, `en-US`; values are the target codes),
   `configIni`, `vivoScreen` (the `.qm` code, §5), the locale file names, `localeSource`; remove the vi-specific
   `sourceReplace` entry (add the target's own vendor file name if needed). For a locale vivo does not ship, see
   `mode: "replace"` (§6.6).
3. `make-lang.js <xx_YY> --extract-only` creates `strings.json` with every Chinese key: pre-filled where vivo has an
   official text for that language, `""` elsewhere, plus `build\catalog-<xx_YY>.json`.
4. Translate **from the Chinese keys only** (§7.5). Other languages' dictionaries and the `translations/zh_CN` overview
   are not a source.
5. `make-lang.js <xx_YY>`, then `make-zh.js`.
6. Add a launcher `script\N. <Language>.cmd` (copy an existing one; UTF-8 without a BOM, CRLF; `-Language <xx_YY>`).
   The PowerShell menu lists every `patches\<locale>` with a `language.json` automatically; the menu inside
   `Translate-PCSuite.cmd` is fixed (1 / 2 / 3) and needs a new line if the language should appear there.
7. Add the language to both READMEs (badge, "What gets translated" table, launcher table) and, if wanted, a 27-screen
   set in `img/<xx_YY>/` (§7.7).

### 7.5 Translating `strings.json`

- **Say what it does, in plain words** (user decision, every language). Describe each function exactly as it works,
  feature names included: a marketing or opaque name becomes a name that says what the feature does (键鼠协同 →
  "Keyboard & mouse sharing" / "Dùng chung bàn phím và chuột"; brands such as vivo, BlueLM, EasyShare stay). Use
  everyday words, no filler, no roundabout or formal phrasing. The Chinese decides the meaning; the wording is what a
  well-localised app in that language shows for the same role. Decide the role first (button, title, status,
  toast/error, confirm question, empty state, placeholder, guide), then write the shortest unambiguous text for it.
  Never drop or invent a fact, condition, number, warning or step. Vietnamese patterns: buttons are a short verb
  (去登录 → Đăng nhập, no "Hãy"/"Vui lòng"); success "Đã …" (删除成功 → Đã xóa); failure "Không … được" plus the fix
  (删除失败，请稍后再试 → Không xóa được. Thử lại sau.); confirm questions ask the action (确定删除该笔记吗？ → Xóa ghi chú
  này?); empty states "Chưa có …"; progress "Đang …". A value that is already short and functional stays.
- The source is the Chinese key. Use `build\catalog-<locale>.json` for context (where the text appears, the neighbouring
  code and Chinese, vivo's official translation). Never use another language as the meaning source.
- Format `{ "<Chinese>": "translation" }`. `""` = not yet translated (stays Chinese). A value identical to the key means
  "deliberately unchanged". Keys are trimmed; a space the translator puts at an edge of the value wins.
- A key is shared by every place that produces the same Chinese. If two places need different translations, give one a
  role tag in the master (`@@r2`, §7.3) instead of bending the shared value.
- Sentence keys hold the whole sentence with `{$n}` operands; move them to fit the target word order, use the filters
  where needed. Keys split from a Chinese ternary are separate full sentences.
- `en:` keys are texts vivo itself wrote in English (VClaw); `@@fmt` / `@@date` values are dayjs/moment date patterns in
  the target order (`DD/MM/YYYY`).
- When a literal is compared with a locale value in code (e.g. a failure reason compared with `$t(...)`), translate it
  with exactly the official locale text.
- Keep placeholders and markup exactly: `{0}`, `{name}`, `{{count}}`, `%s`, `%d`, `$t(common:appName)`, HTML tags, `\n`.
- Keep unchanged: date/time units (`h`, `min`, `s`), brands (vivo, iQOO, BlueLM, WeChat, QQ, DingTalk, EasyShare, WeCom),
  city names, SQL, file names, language codes.
- **Terminology rule.** The meaning of the Chinese decides. vivo's official text is used only when it is plain and says
  what the feature does; otherwise the descriptive name wins (键鼠协同: not vivo's "Infinite collaboration" /
  "Cộng tác không giới hạn"). Sentence case. Short labels stay short (sidebar, buttons).
- **Shared feature glossary** (Chinese → English / Vietnamese):

  | Chinese | English | Vietnamese |
  |---|---|---|
  | 键鼠协同 | Keyboard & mouse sharing | Dùng chung bàn phím và chuột |
  | 验证码接力 | Verification code sync | Đồng bộ mã xác minh |
  | 多设备互联 | Multi-device connection | Kết nối nhiều thiết bị |
  | 跨设备使用 | Cross-device features | Dùng giữa các thiết bị |
  | 手机投屏 | Phone mirroring | Phản chiếu điện thoại |
  | 远程电脑 | Remote PC | Điều khiển máy tính từ xa |
  | 云连接 | Cloud connection | Kết nối qua đám mây |
  | 摄像头共享 | Camera sharing | Dùng chung camera |
  | 转文本 | Transcribe | Chuyển thành văn bản |
  | 智能命名 | Auto-name | Tự đặt tên |
  | 图片接力 | Photo sync | Đồng bộ ảnh |
  | 通知接力 | Notification sync | Đồng bộ thông báo |
  | 数据接力 | Data sync | Đồng bộ dữ liệu |
  | 便签接力 / 原子笔记接力 | Notes sync | Đồng bộ ghi chú |
  | 浏览器接力 | Browser sync | Đồng bộ trình duyệt |
  | 任务接力 | Task sync | Đồng bộ tác vụ |
  | 电话接力 | Calls on PC | Nghe gọi trên máy tính |
  | 互联接力 | Cross-device handoff | Chuyển tiếp giữa các thiết bị |

- **Vietnamese glossary** (keyed by Chinese): 笔记/便签 Ghi chú, 录音机 Ghi âm (short on purpose: "Trình ghi âm" is cut off in
  the sidebar), 日历 Lịch, 待办 Việc cần làm, 蓝心小V Trợ lý ảo BlueLM, 办公套件 Bộ công cụ vivo Office, 智能体 tác tử, 技能 Kỹ năng,
  频道/渠道 Kênh, 网关 cổng kết nối, 模型 mô hình, 积分/点数 điểm AI, 每天/每周/每月/每年 Hằng ngày/Hằng tuần/Hằng tháng/Hằng năm,
  AI洞察 Phân tích AI, 确定 Đồng ý, 确认 Xác nhận, 点击 Nhấp; brands unchanged.
- **Large batches** (how Vietnamese was re-translated, then rewritten in functional style): batches of ~500 keys grouped
  by screen/file; one writer and one independent reviewer per batch (meaning vs. the Chinese, role style, placeholders,
  glossary, length). Input per key: the Chinese key, its catalog context, vivo's official Chinese → target pair where it
  exists (reference), the glossary, and the old wording only as a wording/length hint. English is never shown. Then run
  `extract` again (0 untranslated, 0 placeholder mismatches) and, for Vietnamese, `tools/audit-vi.js` (exit code 0: no
  Chinese left, no placeholder problem, no empty value; review its soft findings: glossary slips, double spaces, very
  long or English-looking values).
- Afterwards: `make-lang.js <locale>` and `make-zh.js`.

### 7.6 Updating the cloud-page table

When a cloud window (§5) shows Chinese:
1. Sign in to PC Suite and open the page so its bundles are cached, then run `tools/scan-cloud.js`: it decodes the cache
   (`f_*` files and the gzip streams inside the `data_*` block files), rebuilds `+` / `.concat()` / template sentences as
   one key with `{0}`…, and writes the units not yet in the table to `build/cloud-candidates.json`. Review them: skip SVG
   ids, date formats, data compared in code, company names and licence numbers (36 such units are left out on purpose
   for the current site).
2. Add the rows to the table in `webviewPreload.js` with `edit-master.js` (find the start of the table and insert;
   the find text must match the current marked build).
3. `make-lang.js <locale> --extract-only` for every language, translate the new `""` keys from the Chinese (§7.5),
   then `make-lang.js <locale>` and `make-zh.js`.

### 7.7 User documentation (README)

- `README.md` (English) and `README.vi.md` (Vietnamese) are one document in two languages: the same sections in the same
  order, the same tables and commands, and each links only to the other. Change both in the same edit.
- Audience: end users, not maintainers. Plain, natural wording; say what each step does. Technical detail (markers,
  dictionaries, patch format) belongs here, not in the README, apart from the short "How it works" and "Contributing"
  sections.
- Current section order: badges and intro → What gets translated → Quick start (Before you start: install PC Suite from
  pc.vivo.com and sign in → run via `.cmd` → run via PowerShell → what happens next) → Screenshots (27 screens, original
  Chinese next to the translation) → What stays untouched → Troubleshooting → Repository layout → Running tests → How it
  works → Contributing → Credits → License. Credits names the original project and its MIT license; `LICENSE` keeps that
  project's copyright line next to this one's.
- Each README shows its own language's gallery from `img/<locale>/` next to `img/zh_CN/`. Every `img/` link must exist.
- Keep these in step with the code: supported PC Suite / VClaw versions (badges), launcher names and menu keys, script
  options, test counts, troubleshooting messages (quote the script's exact output text).

## 8. Verification checklist

1. `make-lang.js <locale>` for **en_US and vi_VN**: step 1 applies the master with 0 skipped hunks and no missing files;
   the build report of every archive shows `revertedFiles: []` (this also catches stale `sourceReplace` entries),
   `markersLeft: 0`, `keysNotInOriginal: 0`, `placeholderMismatches: 0`, `untranslated: 0`, `localeMissing: 0`.
   Reference for 7.0.6 / VClaw 1.5.7:

   | Archive | Chinese master (`zh_CN`) | English | Vietnamese |
   |---|---|---|---|
   | `app.asar` | 118 files, 2,915 hunks | 120 files, 2,624 hunks, 1 added file (`en_US_in.js`) | 120 files, 2,544 hunks, 1 added file (`vi_VN_in.js`) |
   | `vivoControl_app.asar` | 5 files, 11 hunks | 6 files, 24 hunks | 6 files, 12 hunks |
   | `VClaw_app.asar` | 4 files, 90 hunks | 4 files, 70 hunks | 4 files, 42 hunks |

2. `tools/audit-vi.js` exits with 0.
3. `Translate-PCSuite.ps1 -Language <locale> -BuildOnly -NoPause` → `N changes applied, 0 not found` for every
   archive, `Phone Mirroring ... language set to <code>` and `PC Mode ... language set to <code>` (`en-US` / `vi-VN`).
4. Tests, all on PC Suite's engine:

   | Command | Covers | Count |
   |---|---|---|
   | `tests/run.js` | Unit: asar, jscheck, mkpatch/patcher, render, lang, i18next-bundle, repository integrity | 62 |
   | `tests/run.js --e2e` | Script menu, plus full English and Vietnamese builds (`0 not found`, no marker bytes, `IS_EXPORT` and `build-config.json` untouched) | 13 |
   | `tests/run.js --e2e-regen` | `lang.js build` + `mkpatch.js` reproduce every committed patch, plus the no-intermediary build: vi_VN rebuilt in a project copy without any en_US file gives the same patches | 7 |
   | `tests/run.js --all` | Everything above | 82 |

   The E2E suites need `backup\v<version>\` and the `build\zh_CN` archives (run `make-lang.js en_US` first); without a
   backup they are skipped and only the 62 unit tests run. Update the counts here and in both READMEs when tests change.
5. Install (one UAC prompt, closes the running apps — **ask the user first**) and check on screen, signed in with a phone
   connected: Home; device page and File manager (date groups); Notes; Calendar (month / week / year views, event and
   to-do dialogs, repeat list); Album; Recorder; Settings (all tabs); BlueLM Copilot; Tools; the five cloud windows
   (Contacts, Browser, Spam blocking, Cloud Drive, Find device); Remote PC; Phone Mirroring (title bar, settings menu;
   log line `load translation :/translations/win/<code>.qm result:true`); PC Mode; VClaw (chat, Skills, Tasks, Files,
   Settings, credits panel). Look for long Vietnamese in buttons, the sidebar and date fields. Report what was not
   checked on screen.
6. Screenshots (visual regression and the README galleries): repeat the 27 screens of `img/<locale>/` and compare them
   side by side. Take them with the window maximized on a 1920×1080 screen and capture each window with `PrintWindow`
   (`PW_RENDERFULLCONTENT`) rather than the screen, so overlays such as a screen-control border are not in the picture
   (the Remote PC window does not render through `PrintWindow`; capture the screen and crop to the window). Dialogs and
   menus are cropped to their own box. Pixelate personal data (Remote PC device code, private photo thumbnails in the
   File Manager, the phone screen in Phone Mirroring, account e-mail and nickname, PC name, user paths) before committing
   pictures. Remote PC ignores synthetic clicks, so its Settings page has to be opened by hand.
7. Mixed languages on one screen usually mean a forced language code is not marked (search the built JS for `"zh_CN"`
   near `getItem("currentLanguage")` or `new …({locale:`) or a locale chunk did not load. Chinese left in a UI text means
   an unmarked literal (`scan-cjk.js --candidates`) or an empty dictionary value.
8. Logs: `%APPDATA%\pcsuite\log\framework_log\render\render-<date>.log` (`set currentLanguage:<locale>`).
   `%APPDATA%\pcsuite\config.ini` may be rewritten by the app; the patch does not depend on it.
9. Documentation: when a change is visible to users, update `README.md` and `README.vi.md` together (§7.7) and check
   that every `img/` link in both files exists.

## 9. Known limitations and intentional Chinese

- Content from vivo servers (AI answers, notices, the vivo account sign-in and account pages, BlueLM suggestions not in
  the built-in fallback list) and the account nickname placeholder stay Chinese. The cloud service pages are the
  exception (§5): their known texts are translated in the window; texts vivo adds later stay Chinese, and user data that
  happens to equal a table key exactly (a folder named `图片`, a contact named `我`) is translated too. Folder names
  created by the phone stay as the phone names them.
- Phone Mirroring and PC Mode use vivo's built-in translation for the language (§5) and English when the exe has none.
  Pictures with embedded Chinese text are unchanged.
- A missing translation shows the original Chinese, never English.
- Native helper programs that only carry log/data Chinese (`vivorelay.exe`, `VivoExtScreen.exe`, `phoneCall.exe`,
  `pc_toast.exe`, `SyncService`, `vScreenCapture.exe`) and AI data (`skills\`, `VClaw\resources\openclaw.asar`) are not
  translated.
- Chinese literals kept on purpose (unmarked): log and telemetry text; lunar-calendar tables (天干地支, 农历 month/day names)
  and lunar dates such as `(十月初五)`; other languages' locale data (moment, dayjs, Element UI, antd, TinyMCE, zh/ja/ko
  locales); language names in pickers; album folder → app-name maps (`itemName:"/DCIM/..."`); mock/test data; debug pages;
  macOS-only dialogs; AI prompts and AI template lists (Notes AI panel `vnoteaipanel`, VClaw skills/security review); the
  Recorder default speaker name `说话人N` (matched against server text by a RegExp); VClaw's `AI 生成` content label; compare
  keys such as `"“屏幕扩展”和“键鼠协同”"===e`, and these found in the final review: the album folder aliases
  (`"视频"!=e.clientPathAlias`, the album-name check against 相机/视频, and the `REFRESH_NOW_FOLDER` paths 视频 / 导入 /
  最近删除 / 截屏), the virtual camera device name `vivo办公套件摄像头` (the name the camera driver registers), the Notes
  AI group filter `"通用"!==e.name` (server data) and the birthday calendar check `"生日"==a` (database value). The
  opposite case also exists: when vivo compares a value its own code produced from a marked literal (BlueLM
  `stopTag` 已停止, the backup card's 正在备份 / 正在恢复), the compare literal must be marked too.
- Deliberate differences from the old English build (errata): the 5 escaped-placeholder templates
  (`This \${this.text} has been encrypted`) are fixed by construction; the SQL notebook name `'小V Claw'` (`main.js`,
  `app-modules-note.js`) stays Chinese because it is a database key; log/telemetry strings, Lottie layer names and the
  `getTitleQuery` compare lists (matched against user input) stay Chinese.
- The Calendar date field joins day, month, year and weekday in separate inputs (`24/11/ 2026T3`); its spacing comes
  from the component layout, not from translatable text.
- Not translated on purpose: Claw API / IPC result codes that only VClaw's agent reads, the H5-only pickers, Element UI
  zh-TW/ja/ko locale objects, unreachable connection pages (`QRCODE_SUCCESS`, `TEST_MODE`, …), the vivoControl legacy
  sidebar, and `desc.endsWith("与电脑接入同一 WLAN 网络后重试。")` (compares server text).

## 10. Pitfalls

- **Invisible markers.** U+FDD0 / U+FDD1 / U+FDD2 do not show in most editors and terminals. Search for them with a
  regex (`[\uFDD0-\uFDD2]`), write them as JSON escapes in edit lists, and never copy marked text into a dictionary key.
- **Shell quoting.** Bash heredocs in some agent environments drop backslashes and expand `${…}`. Create scripts and JSON
  edit lists with a file-writing tool, then run `edit-master.js`.
- **Build cache.** `make-lang.js` rebuilds `build\zh_CN\<archive>` only when the original or the master changed (hash
  stamp `<archive>.sha`); `edit-master.js` clears the stamp. Delete it by hand if you change `build\zh_CN` another way.
- **Translated install, no backup.** A backup can only be taken from original files. If PC Suite was translated before
  any backup existed (or `backup\` was deleted), reinstall PC Suite from pc.vivo.com and run the script again. The same
  applies when the backup is partial (a tracked file missing from `backup\v<version>\`) and PC Suite is translated.
- **Hashed VClaw bundle names** appear as full paths in `localeFixes`; update them with every VClaw release.
- **File locks on Windows.** Close an archive (`A.close()`) before renaming or overwriting it.
- **ES modules.** `vm.Script` cannot compile `import`/`export` or top-level `await`; use `tools/jscheck.js` (acorn
  module parse).
- **Minified variable names** change between releases; anchor `find` strings on literals and property names, not on
  single-letter variables, where possible.
- **Running app.** The installer closes `pcsuite`, `vivocontrol`, `vivoScreen`, `PCMode`, `pc_toast` and `VClaw` before
  copying; an archive in use cannot be replaced.
- **Large files and git.** `git add .` is safe only because `.gitignore` excludes `backup/`, `build/`, `*.asar` and
  `*.exe`; never weaken those rules without the user's decision.
