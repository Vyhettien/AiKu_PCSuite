# CLAUDE.md — AiKu_PCSuite

Instructions for Claude Code in this repository. The full maintainer guide is **[AGENTS.md](AGENTS.md)** — read it
before changing patches, dictionaries or tools.

## Project in one paragraph

Translation patches for the Chinese-ROM build of vivo PC Suite (Electron) and its companion apps (Remote PC, VClaw,
Phone Mirroring, PC Mode). The standard is the original Chinese: `patches/zh_CN` is the hand-made Chinese master
(invisible markers on UI literals + language-neutral code edits, never installed), and every language — en_US included —
is generated from that marked build with `translations/<locale>/strings.json`, keyed by the original Chinese, by
`tools/make-lang.js <locale>`. English is never an intermediary. `Translate-PCSuite.ps1` backs up, builds and
installs.

## Non-negotiable rules

- Do not commit or push unless the user asks.
- Never modify `IS_EXPORT`.
- Never translate AI prompts, compare keys, ids, event names, folder paths, log/telemetry strings, server error codes,
  test data, RRULE values or country codes.
- Translate from the Chinese keys only; never key a dictionary by English or build one language from another.
- Say what it does, in plain words: describe each function (feature names included) exactly as it works, no filler
  (AGENTS.md §7.5).
- Never commit vivo binaries/archives (`/backup/`, `build/`, `*.asar`, `*.exe`) or `/build-tests/` (all git-ignored;
  users and E2E tests generate `backup/v<version>/` and `build/` locally).
- Keep `Translate-PCSuite.ps1` in UTF-8 with a BOM and the `.cmd` files in UTF-8 without a BOM (non-ASCII only after `chcp 65001`).
- Every changed JavaScript file must pass `tools/jscheck.js`.

## Working conventions

- Run tools with PC Suite's engine: `ELECTRON_RUN_AS_NODE=1 "/c/Program Files (x86)/pcsuite/pcsuite.exe" tools/<tool>.js`.
- Edit the Chinese master only through `tools/edit-master.js <archive> <edits.json>` (find/replace/count plus `mark`;
  expected counts, syntax and marker checks, patch regeneration), then run `tools/make-lang.js <locale>` for every
  language and `tools/make-zh.js`.
- `make-lang.js` must report `revertedFiles: []`, `markersLeft 0`, `keysNotInOriginal 0`, `placeholderMismatches 0`,
  `untranslated 0`, `localeMissing 0`.
- Write scripts and JSON containing backslashes, `${…}` or markers (`﷐`) with the file-writing tool, not Bash heredocs.
- Installing needs the user's UAC approval; `-BuildOnly` does not. Ask before installing over the user's running apps.
- Before reporting success, complete the checklist in AGENTS.md §8 and state what was not verified on screen.
- Answer the user in the language they write in.

## Documentation and folders

- `README.md` (English) and `README.vi.md` (Vietnamese) are the user docs: plain, natural wording, same sections in the
  same order, linking only to each other. Change both together; keep technical detail in AGENTS.md.
- Local folder names are lower-case (git-ignored): `backup/v<version>/` (vivo originals), `build/`, `build-tests/`.
  One-click launchers live in `script/`; the menu launcher `Translate-PCSuite.cmd` stays in the project root.
