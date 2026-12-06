# CLAUDE.md — AiKu_PCSuite

Rules for Claude Code in this repository. The full maintainer guide is **[AGENTS.md](AGENTS.md)**: read it before
changing patches, dictionaries, tools, the install script or the READMEs.

## The project in brief

Phones on vivo's Chinese ROM pair only with the Chinese edition of vivo PC Suite, which ships in Chinese only. This
project translates that edition and its companion apps (Remote PC, VClaw, Phone Mirroring, PC Mode) into English and
Vietnamese without touching what pairing depends on.

- **Users** first install PC Suite from [pc.vivo.com](https://pc.vivo.com/), sign in with their vivo account and connect
  the phone once. Then they run `Translate-PCSuite.cmd` (menu) or a shortcut in `script/`. `Translate-PCSuite.ps1`
  backs up the originals to `backup/v<version>/`, builds from `patches/<locale>/`, installs, and restarts PC Suite.
- **Maintainers** edit two things only: the hand-made Chinese master `patches/zh_CN` (invisible markers on UI literals +
  language-neutral code edits, never installed) and the dictionaries `translations/<locale>/strings.json`, keyed by the
  original Chinese. `tools/make-lang.js <locale>` generates every installable patch, en_US included. English is never
  an intermediary.

## Non-negotiable rules

- Do not commit or push unless the user asks.
- Never modify `IS_EXPORT`.
- Never translate AI prompts, compare keys, ids, event names, folder paths, log/telemetry strings, server error codes,
  test data, RRULE values or country codes.
- Translate from the Chinese keys only; never key a dictionary by English or build one language from another.
- Say what it does, in plain words: describe each function (feature names included) exactly as it works, no filler.
  Follow the glossary in AGENTS.md §7.5.
- Never commit vivo binaries/archives (`/backup/`, `build/`, `*.asar`, `*.exe`) or `/build-tests/`. They are git-ignored;
  do not weaken `.gitignore` without the user's decision.
- Keep `Translate-PCSuite.ps1` in UTF-8 with a BOM and the `.cmd` files in UTF-8 without a BOM, CRLF (non-ASCII only
  after `chcp 65001`).
- Every changed JavaScript file must pass `tools/jscheck.js`.
- Installing needs the user's UAC approval and closes their running vivo apps: ask first. `-BuildOnly` needs neither.

## Working conventions

- Run tools with PC Suite's engine: `ELECTRON_RUN_AS_NODE=1 "/c/Program Files (x86)/pcsuite/pcsuite.exe" tools/<tool>.js`.
- Edit the Chinese master only through `tools/edit-master.js <archive> <edits.json>` (find/replace/count plus `mark`;
  expected counts, syntax and marker checks, patch regeneration). Then run `tools/make-lang.js <locale>` for every
  language and `tools/make-zh.js`.
- `make-lang.js` must report `revertedFiles: []`, `markersLeft 0`, `keysNotInOriginal 0`, `placeholderMismatches 0`,
  `untranslated 0`, `localeMissing 0`.
- Tests: `tests/run.js` (62 unit tests), `--e2e` (13), `--e2e-regen` (7), `--all` (82). E2E needs `backup/v<version>/`
  and `build/zh_CN/` (run `make-lang.js en_US` first).
- Write scripts and JSON containing backslashes, `${…}` or markers (`﷐`) with the file-writing tool, not Bash heredocs.
- Before reporting success, complete the checklist in AGENTS.md §8 and state what was not verified on screen.
- Answer the user in the language they write in.

## Documentation and folders

- `README.md` (English) and `README.vi.md` (Vietnamese) are the user docs: plain, natural wording, same sections in the
  same order, linking only to each other. Change both together; keep technical detail in AGENTS.md (§7.7).
- Local folders are lower-case and git-ignored: `backup/v<version>/` (vivo originals, the only thing that cannot be
  rebuilt), `build/` (rebuildable output), `build-tests/` (temporary test copies).
- One-click launchers live in `script/`; the menu launcher `Translate-PCSuite.cmd` stays in the project root.
