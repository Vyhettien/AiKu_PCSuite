# AiKu_PCSuite

![Platform](https://img.shields.io/badge/Windows-10%20%2F%2011-0078D6?logo=windows&logoColor=white)
![PC Suite](https://img.shields.io/badge/PC%20Suite-7.0.6-415FFF)
![VClaw](https://img.shields.io/badge/VClaw-1.5.7-415FFF)
![Languages](https://img.shields.io/badge/Languages-English%20%7C%20Ti%E1%BA%BFng%20Vi%E1%BB%87t-2EA44F)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

> **[Đọc bản tiếng Việt (README.vi.md)](README.vi.md)**

English and Vietnamese translations for the Chinese-ROM edition of **vivo PC Suite (vivo办公套件)**. If your vivo or iQOO phone runs the Chinese ROM, you have to use the Chinese version of PC Suite—which only ships in Chinese. **AiKu_PCSuite** translates the interface directly from Chinese while leaving phone pairing completely intact.

- **Keeps Chinese-ROM pairing intact.** Translates straight from vivo's original Chinese UI (never through English) without breaking phone connections.
- **No extra software required.** Works out of the box—no Node.js or Python installation needed.
- **Per-version backup & one-click restore.** Original files are backed up automatically so returning to Chinese takes a single click.
- **Adapts to minor updates.** Patches match surrounding text instead of fixed positions, helping them survive small vivo updates.

## What gets translated

| Component | English | Vietnamese |
|---|---|---|
| PC Suite: Home, Device view, File Manager, Notes, Calendar, Album, Recorder, Settings, Tools, BlueLM assistant | Yes | Yes |
| Cloud windows: Contacts, Browser, Spam blocking, Cloud Drive, Find device | Yes (known web text) | Yes (known web text) |
| Remote PC | Yes | Yes |
| VClaw AI assistant: Chat, Skills, Scheduled tasks, Files, Settings | Yes | Yes |
| Phone Mirroring and PC Mode | Yes (built-in unlocked) | Yes (built-in unlocked) |

- **Known web text (Cloud windows):** These windows load live web pages from vivo. AiKu_PCSuite translates all collected UI strings inside them; new text vivo adds to the website later stays in Chinese until added to the dictionary.
- **Built-in unlocked (Phone Mirroring & PC Mode):** vivo already bundles English and Vietnamese inside the Chinese installer, but forces both apps to launch in Chinese. AiKu_PCSuite simply switches their startup language.

## Quick start

Requires **Windows 10 or 11**.

### Before you start: install PC Suite and sign in

AiKu_PCSuite only translates a PC Suite that is already on your computer, so set it up first:

1. **Download PC Suite** from vivo's official website, [pc.vivo.com](https://pc.vivo.com/), using the **下载Windows版** (Download for Windows) button. Install it in the default folder (`C:\Program Files (x86)\pcsuite`). Other folders are detected automatically, or you can set one with `-InstallDir`.
2. **Open PC Suite and sign in** with the same vivo account you use on your phone. The sign-in screen is still in Chinese at this point.
3. **Connect your phone once** and check that it works, so you know any later problem is not caused by the translation.
4. If you use **VClaw**, install it and open it once now. The script translates only what is already installed; anything added later stays in Chinese until you run the script again.

Then download this repository (**Code → Download ZIP** and extract it) or clone it with `git clone`. Then pick one of two ways to run:

### 1. Run via `.cmd` (easiest)

Double-click **`Translate-PCSuite.cmd`** and press a key: `[1]` Tiếng Việt, `[2]` English, `[3]` Restore original, or `[Q]` Quit. For direct one-click shortcuts without the menu, use the files inside **`script\`**:

| File | Purpose |
|---|---|
| `Translate-PCSuite.cmd` | Interactive menu to pick a language or restore Chinese |
| `script\1. English.cmd` | Switch everything to English |
| `script\2. Tiếng Việt.cmd` | Switch everything to Vietnamese |
| `script\3. Restore original (Chinese).cmd` | Revert everything back to original Chinese |

> **Note:** When running `.cmd` files downloaded from GitHub for the first time, Windows SmartScreen may show a warning—click **More info → Run anyway** to proceed.

### 2. Run via PowerShell (custom options)

Because Windows blocks unsigned scripts by default, invoke `Translate-PCSuite.ps1` with `-ExecutionPolicy Bypass` (if you downloaded a ZIP, run `Get-ChildItem -Recurse -Include *.ps1,*.cmd | Unblock-File` first to unblock all scripts):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Translate-PCSuite.ps1 -Language en_US
```

PowerShell options:

```powershell
.\Translate-PCSuite.ps1                            # interactive menu
.\Translate-PCSuite.ps1 -Language en_US            # switch to English directly
.\Translate-PCSuite.ps1 -Language vi_VN            # switch to Vietnamese (or any locale in patches\)
.\Translate-PCSuite.ps1 -Restore                   # restore original Chinese files
.\Translate-PCSuite.ps1 -BuildOnly                 # build to build\<language>\ only (no admin)
.\Translate-PCSuite.ps1 -InstallDir "D:\pcsuite"   # custom PC Suite install path
.\Translate-PCSuite.ps1 -BackupDir "D:\backup"     # custom backup folder
```

### What happens next

- When installing or restoring, approve **Yes** on the Windows administrator (UAC) prompt: PC Suite, Remote PC, VClaw, Phone Mirroring, and PC Mode close, get patched, and PC Suite reopens automatically (`-BuildOnly` skips UAC and leaves running apps untouched).
- Progress appears only in the console window—no log file is created. Each component prints one summary line, such as `PC Suite ...... <N> changes applied, 0 not found`. If an error occurs, copy the console text before closing the window.
- If a vivo update resets the interface back to Chinese, run the same shortcut or command again. Original backups stay in `backup\v<version>\`, and every build starts cleanly from those originals.

## Screenshots

Original Chinese is on the left, English on the right (see [README.vi.md](README.vi.md) for Vietnamese screenshots). All captures were taken from the same PC Suite 7.0.6 / VClaw 1.5.7 setup with a phone connected. For privacy, the Remote PC device code, private photo thumbnails, and the phone screen inside Phone Mirroring are blurred. Click any image to view it full size, or browse [`img/`](img).

<p align="center">
  <img src="img/zh_CN/PC_Suite_Home_zh_CN.jpeg" width="49%" alt="Original (Chinese)">
  <img src="img/en_US/PC_Suite_Home_en_US.jpeg" width="49%" alt="English">
  <br><sub>Home: original Chinese vs. English</sub>
</p>

<details open>
<summary><b>PC Suite</b> (12)</summary>

| Screen | Original (Chinese) | English |
|---|---|---|
| Home | <a href="img/zh_CN/PC_Suite_Home_zh_CN.jpeg"><img src="img/zh_CN/PC_Suite_Home_zh_CN.jpeg" width="400"></a> | <a href="img/en_US/PC_Suite_Home_en_US.jpeg"><img src="img/en_US/PC_Suite_Home_en_US.jpeg" width="400"></a> |
| File Manager | <a href="img/zh_CN/PC_Suite_File_Manager_zh_CN.jpeg"><img src="img/zh_CN/PC_Suite_File_Manager_zh_CN.jpeg" width="400"></a> | <a href="img/en_US/PC_Suite_File_Manager_en_US.jpeg"><img src="img/en_US/PC_Suite_File_Manager_en_US.jpeg" width="400"></a> |
| Notes | <a href="img/zh_CN/PC_Suite_Notes_zh_CN.jpeg"><img src="img/zh_CN/PC_Suite_Notes_zh_CN.jpeg" width="400"></a> | <a href="img/en_US/PC_Suite_Notes_en_US.jpeg"><img src="img/en_US/PC_Suite_Notes_en_US.jpeg" width="400"></a> |
| Calendar | <a href="img/zh_CN/PC_Suite_Calendar_zh_CN.jpeg"><img src="img/zh_CN/PC_Suite_Calendar_zh_CN.jpeg" width="400"></a> | <a href="img/en_US/PC_Suite_Calendar_en_US.jpeg"><img src="img/en_US/PC_Suite_Calendar_en_US.jpeg" width="400"></a> |
| New event | <a href="img/zh_CN/PC_Suite_Calendar_New_Event_zh_CN.jpeg"><img src="img/zh_CN/PC_Suite_Calendar_New_Event_zh_CN.jpeg" width="250"></a> | <a href="img/en_US/PC_Suite_Calendar_New_Event_en_US.jpeg"><img src="img/en_US/PC_Suite_Calendar_New_Event_en_US.jpeg" width="250"></a> |
| New to-do | <a href="img/zh_CN/PC_Suite_Calendar_New_Todo_zh_CN.jpeg"><img src="img/zh_CN/PC_Suite_Calendar_New_Todo_zh_CN.jpeg" width="250"></a> | <a href="img/en_US/PC_Suite_Calendar_New_Todo_en_US.jpeg"><img src="img/en_US/PC_Suite_Calendar_New_Todo_en_US.jpeg" width="250"></a> |
| Album | <a href="img/zh_CN/PC_Suite_Album_zh_CN.jpeg"><img src="img/zh_CN/PC_Suite_Album_zh_CN.jpeg" width="400"></a> | <a href="img/en_US/PC_Suite_Album_en_US.jpeg"><img src="img/en_US/PC_Suite_Album_en_US.jpeg" width="400"></a> |
| Recorder | <a href="img/zh_CN/PC_Suite_Recorder_zh_CN.jpeg"><img src="img/zh_CN/PC_Suite_Recorder_zh_CN.jpeg" width="400"></a> | <a href="img/en_US/PC_Suite_Recorder_en_US.jpeg"><img src="img/en_US/PC_Suite_Recorder_en_US.jpeg" width="400"></a> |
| Settings: device connection | <a href="img/zh_CN/PC_Suite_Setting_Device_Connection_zh_CN.jpeg"><img src="img/zh_CN/PC_Suite_Setting_Device_Connection_zh_CN.jpeg" width="400"></a> | <a href="img/en_US/PC_Suite_Setting_Device_Connection_en_US.jpeg"><img src="img/en_US/PC_Suite_Setting_Device_Connection_en_US.jpeg" width="400"></a> |
| Settings: version | <a href="img/zh_CN/PC_Suite_Setting_Version_zh_CN.jpeg"><img src="img/zh_CN/PC_Suite_Setting_Version_zh_CN.jpeg" width="400"></a> | <a href="img/en_US/PC_Suite_Setting_Version_en_US.jpeg"><img src="img/en_US/PC_Suite_Setting_Version_en_US.jpeg" width="400"></a> |
| BlueLM assistant | <a href="img/zh_CN/PC_Suite_BlueLM_zh_CN.jpeg"><img src="img/zh_CN/PC_Suite_BlueLM_zh_CN.jpeg" width="400"></a> | <a href="img/en_US/PC_Suite_BlueLM_en_US.jpeg"><img src="img/en_US/PC_Suite_BlueLM_en_US.jpeg" width="400"></a> |
| BlueLM assistant: chat | <a href="img/zh_CN/PC_Suite_BlueLM_Chat_zh_CN.jpeg"><img src="img/zh_CN/PC_Suite_BlueLM_Chat_zh_CN.jpeg" width="400"></a> | <a href="img/en_US/PC_Suite_BlueLM_Chat_en_US.jpeg"><img src="img/en_US/PC_Suite_BlueLM_Chat_en_US.jpeg" width="400"></a> |

</details>

<details>
<summary><b>Cloud windows</b> (5)</summary>

| Screen | Original (Chinese) | English |
|---|---|---|
| Contacts | <a href="img/zh_CN/PC_Suite_Contacts_zh_CN.jpeg"><img src="img/zh_CN/PC_Suite_Contacts_zh_CN.jpeg" width="400"></a> | <a href="img/en_US/PC_Suite_Contacts_en_US.jpeg"><img src="img/en_US/PC_Suite_Contacts_en_US.jpeg" width="400"></a> |
| Browser | <a href="img/zh_CN/PC_Suite_Browser_zh_CN.jpeg"><img src="img/zh_CN/PC_Suite_Browser_zh_CN.jpeg" width="400"></a> | <a href="img/en_US/PC_Suite_Browser_en_US.jpeg"><img src="img/en_US/PC_Suite_Browser_en_US.jpeg" width="400"></a> |
| Spam blocking | <a href="img/zh_CN/PC_Suite_Spam_Blocking_zh_CN.jpeg"><img src="img/zh_CN/PC_Suite_Spam_Blocking_zh_CN.jpeg" width="400"></a> | <a href="img/en_US/PC_Suite_Spam_Blocking_en_US.jpeg"><img src="img/en_US/PC_Suite_Spam_Blocking_en_US.jpeg" width="400"></a> |
| Cloud Drive | <a href="img/zh_CN/PC_Suite_Cloud_Drive_zh_CN.jpeg"><img src="img/zh_CN/PC_Suite_Cloud_Drive_zh_CN.jpeg" width="400"></a> | <a href="img/en_US/PC_Suite_Cloud_Drive_en_US.jpeg"><img src="img/en_US/PC_Suite_Cloud_Drive_en_US.jpeg" width="400"></a> |
| Find device | <a href="img/zh_CN/PC_Suite_Find_Device_zh_CN.jpeg"><img src="img/zh_CN/PC_Suite_Find_Device_zh_CN.jpeg" width="400"></a> | <a href="img/en_US/PC_Suite_Find_Device_en_US.jpeg"><img src="img/en_US/PC_Suite_Find_Device_en_US.jpeg" width="400"></a> |

</details>

<details>
<summary><b>Phone Mirroring and Remote PC</b> (4)</summary>

| Screen | Original (Chinese) | English |
|---|---|---|
| Phone Mirroring: window and menu | <a href="img/zh_CN/Phone_Mirroring_Window_zh_CN.jpeg"><img src="img/zh_CN/Phone_Mirroring_Window_zh_CN.jpeg" width="250"></a> | <a href="img/en_US/Phone_Mirroring_Window_en_US.jpeg"><img src="img/en_US/Phone_Mirroring_Window_en_US.jpeg" width="250"></a> |
| Phone Mirroring: menu | <a href="img/zh_CN/Phone_Mirroring_Menu_zh_CN.jpeg"><img src="img/zh_CN/Phone_Mirroring_Menu_zh_CN.jpeg" width="300"></a> | <a href="img/en_US/Phone_Mirroring_Menu_en_US.jpeg"><img src="img/en_US/Phone_Mirroring_Menu_en_US.jpeg" width="300"></a> |
| Remote PC | <a href="img/zh_CN/Remote_PC_Home_zh_CN.jpeg"><img src="img/zh_CN/Remote_PC_Home_zh_CN.jpeg" width="400"></a> | <a href="img/en_US/Remote_PC_Home_en_US.jpeg"><img src="img/en_US/Remote_PC_Home_en_US.jpeg" width="400"></a> |
| Remote PC: settings | <a href="img/zh_CN/Remote_PC_Setting_zh_CN.jpeg"><img src="img/zh_CN/Remote_PC_Setting_zh_CN.jpeg" width="400"></a> | <a href="img/en_US/Remote_PC_Setting_en_US.jpeg"><img src="img/en_US/Remote_PC_Setting_en_US.jpeg" width="400"></a> |

</details>

<details>
<summary><b>VClaw</b> (6)</summary>

| Screen | Original (Chinese) | English |
|---|---|---|
| Chat | <a href="img/zh_CN/V_Claw_Chat_zh_CN.jpeg"><img src="img/zh_CN/V_Claw_Chat_zh_CN.jpeg" width="400"></a> | <a href="img/en_US/V_Claw_Chat_en_US.jpeg"><img src="img/en_US/V_Claw_Chat_en_US.jpeg" width="400"></a> |
| Skills | <a href="img/zh_CN/V_Claw_Skills_zh_CN.jpeg"><img src="img/zh_CN/V_Claw_Skills_zh_CN.jpeg" width="400"></a> | <a href="img/en_US/V_Claw_Skills_en_US.jpeg"><img src="img/en_US/V_Claw_Skills_en_US.jpeg" width="400"></a> |
| Scheduled tasks | <a href="img/zh_CN/V_Claw_Scheduled_Tasks_zh_CN.jpeg"><img src="img/zh_CN/V_Claw_Scheduled_Tasks_zh_CN.jpeg" width="400"></a> | <a href="img/en_US/V_Claw_Scheduled_Tasks_en_US.jpeg"><img src="img/en_US/V_Claw_Scheduled_Tasks_en_US.jpeg" width="400"></a> |
| New scheduled task | <a href="img/zh_CN/V_Claw_Scheduled_Tasks_New_zh_CN.jpeg"><img src="img/zh_CN/V_Claw_Scheduled_Tasks_New_zh_CN.jpeg" width="300"></a> | <a href="img/en_US/V_Claw_Scheduled_Tasks_New_en_US.jpeg"><img src="img/en_US/V_Claw_Scheduled_Tasks_New_en_US.jpeg" width="300"></a> |
| Files | <a href="img/zh_CN/V_Claw_Files_zh_CN.jpeg"><img src="img/zh_CN/V_Claw_Files_zh_CN.jpeg" width="400"></a> | <a href="img/en_US/V_Claw_Files_en_US.jpeg"><img src="img/en_US/V_Claw_Files_en_US.jpeg" width="400"></a> |
| Settings | <a href="img/zh_CN/V_Claw_Setting_zh_CN.jpeg"><img src="img/zh_CN/V_Claw_Setting_zh_CN.jpeg" width="400"></a> | <a href="img/en_US/V_Claw_Setting_en_US.jpeg"><img src="img/en_US/V_Claw_Setting_en_US.jpeg" width="400"></a> |

</details>

### Why you might still see Chinese

- **Server-side content:** BlueLM greetings and prompt suggestions, AI replies, system notices, and the vivo account page.
- **Your own data:** Phone folder names, contact names, and personal file names.
- **Built-in defaults and graphics:** The default `未设置昵称` nickname and text drawn directly inside image assets.
- **Unmapped strings:** Anything not yet in the dictionary stays in Chinese rather than falling back to English.

## What stays untouched

Modifying these would break features or disrupt communication with vivo's servers, so AiKu_PCSuite leaves them alone:

- Content fetched from vivo's servers (aside from known UI text inside the cloud windows)
- Your personal files, phone folder names, and images with embedded Chinese text
- Background AI prompts, internal comparison keys, log and telemetry strings, and lunar-calendar tables
- Helper executables that only store log messages, plus the AI data bundled inside VClaw

## Troubleshooting

| Symptom | Fix |
|---|---|
| PC Suite doesn't reopen after patching | Open Task Manager, close any lingering `pcsuite.exe` processes, then start PC Suite manually. |
| `"Finished with errors - see the messages above"` | Read the `ERROR:` line right above it for details on what failed. |
| `"No backup for version …"` when restoring | That version wasn't backed up yet. Reinstall PC Suite from [pc.vivo.com](https://pc.vivo.com/) to get clean original files. |
| `"The installed files are already translated but there is no original backup …"` | Reinstall PC Suite from [pc.vivo.com](https://pc.vivo.com/) first, then run the script again. |
| Phone Mirroring or PC Mode reports `"language default not found"` | That build is newer than expected; it will stay in Chinese or fall back to English. Open an issue with the console output. |
| Chinese text still appears in the UI | Check the console output for `not found` above `0`, `files missing`, or `left untranslated`, then share a screenshot along with that line in an issue. |

## Repository layout

```text
AiKu_PCSuite/
├── Translate-PCSuite.cmd         # interactive launcher menu
├── Translate-PCSuite.ps1         # builds, installs, and restores patches
├── script/                       # one-click shortcuts
│   ├── 1. English.cmd
│   ├── 2. Tiếng Việt.cmd
│   └── 3. Restore original (Chinese).cmd
├── patches/
│   ├── zh_CN/                    # hand-maintained Chinese master (marks UI text, stays Chinese, never installed)
│   │   └── *.patch.json          # app, vclaw, vivoControl
│   └── <locale>/                 # ready-to-install patches per language (en_US, vi_VN, ...)
│       ├── *.patch.json
│       └── language.json
├── translations/
│   ├── <locale>/                 # dictionary & metadata per language (en_US, vi_VN, ...)
│   │   ├── strings.json          # original Chinese -> target language
│   │   └── language.json
│   └── zh_CN/
│       └── strings.json          # generated overview across all languages side by side (reference only)
├── tools/                        # build, patch, and validation scripts (make-lang, edit-master, scan-cjk, scan-cloud, audit-vi, ...)
├── tests/                        # unit and end-to-end test suites (run.js, *.test.js)
├── img/                          # README screenshots (<screen>_<language>.jpeg)
│   ├── zh_CN/
│   ├── en_US/
│   └── vi_VN/
├── build/                        # generated build output
├── backup/                       # vivo's original files, needed by the script and tests
├── README.md                     # English documentation
├── README.vi.md                  # Vietnamese documentation
├── AGENTS.md                     # technical maintainer guide
├── CLAUDE.md                     # concise assistant rules & workflow
└── LICENSE                       # MIT license
```

## Running tests

All tests execute on PC Suite's bundled Electron runtime (`ELECTRON_RUN_AS_NODE=1`). From the repository root:

```powershell
$env:ELECTRON_RUN_AS_NODE = 1
& "C:\Program Files (x86)\pcsuite\pcsuite.exe" tools/make-lang.js en_US   # run once to prepare build/zh_CN for E2E tests
& "C:\Program Files (x86)\pcsuite\pcsuite.exe" tests/run.js                # fast unit tests (62 tests)
& "C:\Program Files (x86)\pcsuite\pcsuite.exe" tests/run.js --e2e          # menu + full English and Vietnamese builds (13 tests)
& "C:\Program Files (x86)\pcsuite\pcsuite.exe" tests/run.js --e2e-regen    # rebuild every patch and compare (7 tests)
& "C:\Program Files (x86)\pcsuite\pcsuite.exe" tests/run.js --all          # run the full suite (82 tests)
```

End-to-end tests depend on vivo's original files in `backup\v<version>\` (created automatically on the script's first run, including `-BuildOnly`) and the marked Chinese build in `build\zh_CN\` (created by `tools/make-lang.js`). Without a backup folder, only the 62 unit tests run (`62/62` passed on PC Suite 7.0.6).

## How it works under the hood

Flipping PC Suite's export flag (`IS_EXPORT` / `build-config.json`) breaks pairing with Chinese-ROM phones, so it is never modified. Instead, `patches/zh_CN` preserves vivo's Chinese text while tagging every UI string with an invisible marker, and applies the shared code edits every language needs—overriding hard-coded `zh_CN` checks, adjusting layouts, and injecting the cloud-window translator.

Every build tool runs on PC Suite's bundled Electron runtime—no external Node.js or Python is required. For the Electron archives (`app.asar`, `vivoControl_app.asar`, `VClaw_app.asar`), each language compiles from that marked master using a single dictionary keyed by original Chinese (`translations/<locale>/strings.json`) and exports as a diff patch against vivo's originals. For Phone Mirroring (`vivoScreen.exe`) and PC Mode (`PCMode.exe`), `Translate-PCSuite.ps1` patches the 5-byte `"zh-CN"` startup default directly to the target locale's built-in Qt translation (falling back to `"en-US"` if absent).

Every archive patch hunk records its offset plus 60 characters of surrounding context on both sides. After a vivo update, the patcher searches for that context again; anything it cannot place reliably is skipped, and any modified JavaScript file that fails a syntax check automatically reverts to the original so the app always launches.

## Contributing

To add a language or update one:

1. Create `translations/<locale>/language.json`, then run `tools/make-lang.js <locale> --extract-only`. It creates `strings.json` with every Chinese text as a key.
2. Translate each entry of `translations/<locale>/strings.json` straight from its Chinese key, never from another language.
3. Run `tools/make-lang.js <locale>` to build the installable patches in `patches/<locale>/`, then `tools/make-zh.js` to update `translations/zh_CN/strings.json`.
4. Run `tests/run.js` to check the result.

Technical details, wording rules and the full checklist are in [AGENTS.md](AGENTS.md).

## Credits

This project started from [Lordlorio/Vivo-PC-Suite-PC-Companion-Suite-Chinese-Version-English-Translation](https://github.com/Lordlorio/Vivo-PC-Suite-PC-Companion-Suite-Chinese-Version-English-Translation), an English translation of PC Suite 7.0.5 released under the MIT license. Since then it has been:

- updated for PC Suite 7.0.6;
- extended with Vietnamese, and with VClaw, PC Mode and the cloud service windows;
- rebuilt so that every language is translated straight from vivo's Chinese text.

## License & disclaimer

The scripts, tools and translation dictionaries are released under the MIT license: see [LICENSE](LICENSE), which also keeps the original project's copyright notice. vivo PC Suite and VClaw are vivo's property, and this repository contains none of their files. This is an unofficial community project, not affiliated with vivo.
