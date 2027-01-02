<div align="center">

<img src="docs/icon.png" width="128" alt="Scriptor icon">

# Scriptor

**Small notes, big ideas.**

A private notebook for macOS, Windows and Linux that works offline and reads and writes Scriptor backups.<br>
No account and no server of its own. Update checks and Claude writing help are optional.

`Offline` · `Natural read-aloud` · `Dictation` · `Light and dark`

<img src="docs/home.png" width="880" alt="Home screen with a forest banner, pinned notes and tasks">

</div>

## Watch the tour

<div align="center">
<a href="public/tour.mp4"><img src="docs/home.png" width="720" alt="Play the 41 second tour"></a><br>
<a href="public/tour.mp4"><b>▶ Play the 41-second tour</b></a> (also inside the app, under Help)
</div>

## A quick look

| Notes with their own themes | Editor, header pictures and speech |
| :---: | :---: |
| <img src="docs/notes.png" alt="A note with a forest header and its title on top"> | <img src="docs/editor.png" alt="Editor with colours, header pictures, fonts and dictation"> |
| **Calendar** | **Insights** |
| <img src="docs/calendar.png" alt="Month calendar marking days with notes"> | <img src="docs/insights.png" alt="Insights with counts and a chart by year"> |
| **Quick note, from anywhere** | **Dark mode** |
| <img src="docs/quick-note.png" alt="Small quick note window"> | <img src="docs/dark.png" alt="Home screen in dark mode"> |

<sub>Screenshots and video use made-up sample notes.</sub>

## Features

- Home, Notes, Calendar, Tasks and Insights screens, light and dark
- Workspaces (folders) for grouping notes, plus tags
- Headings, quotes, colours, highlights and your own imported fonts
- A theme per note: border colour and 14 header pictures, or your own (landscape, at least
  1200 × 300, 3:1 to 5:1, ideally 1600 × 400)
- Rich text notes with templates, tags, pins, Trash with undo and export to PDF, HTML or Markdown
- **Drafts**: writing is kept as you go, so closing the editor or the app does not lose it
- **In-app updates**: when a new release is out, Scriptor offers to download and install it
  (the check contacts GitHub and can be switched off in Settings)
- Built-in **Help** guide (`⌘/` / `Ctrl+/`)
- Quick search (`⌘K` / `Ctrl+K`) and focus mode
- **Listen**: notes read aloud in a natural voice (Kokoro)
- **Dictate**: speech to text in English (Whisper)
- **Voice notes**: record up to 5 minutes onto a note, play it back and transcribe it
- **Speak the whole note**: say the title, content and tags in one go
- **Quick note** from anywhere: `⌃ Control + ⌥ Option` on Mac, double-tap `Ctrl` on Windows and Linux
  (or add `N`: `Control+Option+N`, `Ctrl+Alt+N`). On Mac the two-key version needs Scriptor
  allowed under Accessibility; it watches for those keys only and records nothing.
  Closing the window keeps Scriptor in the menu bar or tray (this can be switched off).
  Some Linux desktops (Wayland) do not allow global shortcuts
- **Optional Claude help** with your own API key (Settings): *Write note with Claude* turns what
  you say into a titled, tidy note; *Enhance with Claude* reformats a whole note, voice notes
  included. Both also tag the note. Text is sent to Claude only when you press one of these; audio never is. The key is
  stored encrypted with your system keyring
- The speech models are an optional one-time download (about 180 MB) from this project's
  [voice files release](https://github.com/aravindmj97/scriptor/releases/tag/models-1), offered at
  first start and in Settings; they then run on your computer. Sources:
  [Kokoro-82M](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) (Apache-2.0) and
  [Whisper base.en](https://huggingface.co/onnx-community/whisper-base.en) (OpenAI, MIT)
- **Hide** masks sensitive notes on screen (not encryption)

## Install

Download from the [latest release](https://github.com/aravindmj97/scriptor/releases/latest).

| System | File | First run |
| --- | --- | --- |
| macOS (Apple Silicon) | `.dmg` | Not notarized: System Settings → Privacy & Security → Open Anyway |
| Windows (x64) | `Scriptor-Setup-*.exe` | Not signed: More info → Run anyway |
| Linux (x64) | `.AppImage` or `.deb` | `chmod +x` the AppImage |

## Notes and backups

**My notes** is a database inside the app, filled from the newest backup on first run.
**Back up** writes a new `Scriptor_Backup` file, of everything or of one workspace, and
never overwrites an older one. Backups
live in `Documents/Scriptor`, or, on the machine that built the app, in a `Scriptor Notes`
folder beside the project. They are plain, unencrypted text: keep them out of git.
Tasks, pins and tags are saved as extra fields; older backups load unchanged.

## Develop

    npm install
    ./get-models.sh     # voice models, about 180 MB
    npm test
    npm run dmg         # or: npm run exe, npm run linux (on that system)

`npm run dev` runs the interface in a browser (speech needs the desktop app).
Set `SCRIPTOR_NOTES` to build against a different notes folder.

## Roadmap

- Cloud backup: optional and off by default, with backups encrypted before they leave the
  computer. Not started.

## CI

Every push to `main` runs the tests. A `v*` tag, or a manual run of **Build**, builds all
three installers and attaches them to a draft release.

Keys: `⌘/Ctrl` + `K` search, `N` new note, `S` save, `B` back up, `1`–`5` screens;
`/` searches the note list.

## Licence

Scriptor's own code is [MIT](LICENSE). The installers also bundle other projects under their
own terms, including eSpeak NG (GPL-3.0, used to pronounce words for read-aloud) and
libuiohook (LGPL-3.0, the modifier-key shortcut), so a redistributed installer must follow
those licences too. Voice models: Kokoro (Apache-2.0) and Whisper (MIT).
