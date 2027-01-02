export const REPO = 'https://github.com/aravindmj97/scriptor'

const MOD = navigator.userAgent.includes('Mac') ? '⌘' : 'Ctrl+'

const SECTIONS = {
  home: ['Home', ['Your name goes under the greeting: click it and type.', 'Start something: opens a new note from a template.', 'Pinned (or recent) notes and your next tasks are listed below.']],
  claude: ['Writing with Claude', ['Optional. Add your own Claude API key in Settings; usage is billed to your account.', 'Write note with Claude: speak, and Claude returns a titled, tidy note.', 'Both also pick tags for the note, reusing your existing ones where they fit.', 'Enhance with Claude: rewrites the whole note, voice notes included. Check it, then Save, or press Undo.', 'Settings also takes your own instructions (standard ones are filled in for you to change) and a choice of model.', 'Only the text goes to Claude, and only when you press one of these buttons. Audio stays on this computer.']],
  voicefiles: ['Voice files', ['Listen, Dictate and transcription need two speech models (about 180 MB), downloaded only if you choose to. Notes work without them.', 'Until they are downloaded the voice buttons are greyed out. Recording a voice note works either way.', 'Download them from the pop-up, or any time in Settings → Voice files.', 'Sources: Kokoro-82M for reading aloud (Apache-2.0) and Whisper base.en by OpenAI for dictation (MIT), both from the onnx-community pages on Hugging Face and served from Scriptor’s GitHub page.']],
  updates: ['Updates', ['Scriptor looks on GitHub for a new version when it starts. Press Update now to install it and reopen.', 'Settings has Check now, and can switch the automatic check off.', 'The .deb package cannot replace itself, so it opens the download page.']],
  voice: ['Voice notes', ['While writing, press Record voice note, speak, then Stop. Up to 5 minutes each.', 'Save keeps the recording on the note. Play it from the note, or press Transcribe to get its words.', 'Add text to note (in the editor) copies the words into the note. Transcripts are searchable.', 'Recordings are saved in backups, which makes those files bigger.']],
  spaces: ['Workspaces and tags', ['Pick a workspace in the top menu; “＋ New or manage…” creates, renames or removes them.', 'New notes go into the open workspace. Move a note with the menu above it.', 'Removing a workspace keeps its notes under All notes.', 'Tags: add them while writing, then filter with the buttons above the note list.']],
  notes: ['Notes', ['Search, or filter by Pinned, Trash or a #tag.', 'Listen reads the note aloud. Choose a voice and speed beside it.', 'Focus hides the list. A− and A+ change the text size.', 'Copy, Export (PDF, web page or Markdown), Edit, Pin, Duplicate and Trash are above the note.', 'Double-click the note’s text to start editing there.', 'Edit a note to give it a theme: a border colour and one of 14 header pictures.', 'Your own header picture must be landscape, at least 1200 × 300, between 3:1 and 5:1. Ideal size 1600 × 400.']],
  write: ['Writing and dictation', ['Press + to start a note. Add tags separated by commas.', 'Select text to make it bold, a heading, a quote, coloured or highlighted, or to change its font.', 'Font → Import a font adds a .ttf, .otf or .woff file. Imported fonts stay on this computer.', 'Dictate: press it, speak in English, then Stop recording. The words appear at your cursor.', 'Speak the whole note: say “Keep the title as Trip. Description: book tickets. Next point, pack bags. Tag it travel.” Check it, then Save.', 'Spoken layout words: new line, new paragraph, next point. It writes what you say; it does not compose text for you.', `${MOD}S saves. Writing is kept as a draft as you go, even if you close without saving.`, 'A new note: Close keeps the draft, Discard deletes it. A saved note: Cancel keeps your changes as a draft and leaves the note as it was.', 'Find unfinished writing under Drafts at the top.']],
  hidden: ['Hidden notes', ['Titles such as “Pass” or “Bank” are masked automatically.', 'Reveal shows a note until you open another, or press Hide again.', 'Never hide switches masking off for that note. Always hide switches it on.', 'Hiding only covers the screen. It is not encryption.']],
  quick: ['Quick note from anywhere', [navigator.userAgent.includes('Mac') ? 'Press ⌃ Control + ⌥ Option in any app to open a small note window. Choose Turn on from the menu bar icon: it opens Privacy & Security → Accessibility, where you switch Scriptor on. ⌃ + ⌥ + N works without that.' : 'Double-tap Ctrl in any app to open a small note window. Ctrl + Alt + N works too.', 'Type, or press Speak and say the title and content. Save note adds it to Scriptor.', 'Closing Scriptor’s window keeps it in the menu bar or tray so the shortcut works. Quit, or switch that off, from the menu there.']],
  calendar: ['Calendar', ['A dot marks days with notes. Pick a day to see them.', 'Notes appear on the day they were last saved.']],
  tasks: ['Tasks', ['Type a task, add a due date if you like, and press +.', 'Tick it when done, or press × to remove it.']],
  insights: ['Insights', ['Counts of notes, words, pins and tags, notes by year, and your longest notes.']],
  backup: ['Backups', ['Your notes are saved inside the app as you go.', 'Back up writes a new dated file to your notes folder. It never overwrites an old one.', 'With workspaces, choose Everything or just one workspace. Tasks are only in the full backup.', 'Pick an older backup in the top menu, or use Open, to read it. Add to My notes copies over what you don’t have.', 'Backup files are plain text, so keep them somewhere private.']],
  keys: ['Shortcuts', [...(MOD === '⌘' ? ['⌘ Command · ⌃ Control · ⌥ Option. Quick note: ⌃ + ⌥'] : []), `${MOD}K quick search · ${MOD}N new note · ${MOD}B back up`, `${MOD}1 to ${MOD}5 switch screens · ${MOD}/ help`, '/ search notes · up and down arrows move between notes']],
}

export default function Help({ topic, onClose }) {
  const open = SECTIONS[topic] ? topic : 'home'
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="sheet help" role="dialog" aria-label="How to use Scriptor">
        <div className="row between">
          <h2>How to use Scriptor</h2>
          <button autoFocus onClick={onClose}>Close</button>
        </div>
        <p className="open-source">
          Scriptor is free and open source (MIT). Read the code, report a problem or contribute on{' '}
          <a href={REPO} target="_blank" rel="noopener noreferrer">GitHub</a> ·{' '}
          <a href={`${REPO}/issues`} target="_blank" rel="noopener noreferrer">Issues</a> ·{' '}
          <a href={`${REPO}/releases/latest`} target="_blank" rel="noopener noreferrer">Downloads</a> ·{' '}
          <a href={`${REPO}/blob/main/public/tour.mp4`} target="_blank" rel="noopener noreferrer">Watch the tour</a>
        </p>
        {Object.entries(SECTIONS).map(([key, [title, lines]]) => (
          <details key={key} open={key === open}>
            <summary>{title}</summary>
            <ul>{lines.map((line) => <li key={line}>{line}</li>)}</ul>
          </details>
        ))}
      </div>
    </div>
  )
}
