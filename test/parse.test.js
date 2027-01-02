import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { backupName, formatTime, mergeNotes, parseBackup, parseTime, toFile, toHtml, toPlain } from '../src/parse.js'
import { isHidden, mergeBook, parseTags, stats, views } from '../src/model.js'
import { clock, voicesOf } from '../src/voice.js'
import { toMarkdown } from '../src/model.js'
import { chordDetector } from '../electron/chord.js'
import { voiceNote } from '../src/voicenote.js'
import { BANNERS, lookOf, pictureProblem, themeFrom, toneOf } from '../src/look.js'
import { isFullBackup, parseTasks, parseWorkspaces } from '../src/parse.js'
import { renameWorkspace, workspaceNames } from '../src/model.js'
import { listBackups, saveBackup } from '../electron/backups.js'

test('parses timestamps, including 12 AM and PM', () => {
  assert.equal(parseTime('10:12:PM 12-08-2018').getHours(), 22)
  assert.equal(parseTime('12:05:am 01-01-2019').getHours(), 0)
  assert.equal(parseTime('12:05:PM 01-01-2019').getHours(), 12)
  assert.equal(parseTime('nonsense'), null)
})

test('parses notes and rejects other files', () => {
  const [note] = parseBackup('{"Notes":[{"title":"","body":"<p>a &amp; b<br>c</p>","isDeleted":1}]}')
  assert.deepEqual([note.title, note.text, note.deleted], ['Untitled', 'a & b c', true])
  assert.throws(() => parseBackup('not json'))
  assert.throws(() => parseBackup('{}'))
})

test('writes backups that read back the same', () => {
  const text = 'a < b & "c"\n\nlast &amp; line'
  assert.equal(toPlain(toHtml(text)), text)
  const date = new Date(2026, 11, 30, 0, 5)
  assert.equal(formatTime(date), '12:05:AM 30-12-2026')
  assert.equal(parseTime(formatTime(date)).getTime(), date.getTime())
  const note = { title: 't', body: toHtml(text), timeStamp: formatTime(date), isDeleted: 0, local: true }
  const [read] = parseBackup(toFile([note]))
  assert.deepEqual(read.raw, { title: 't', body: note.body, timeStamp: note.timeStamp, isDeleted: 0 })
  assert.equal(mergeNotes([note], [read.raw]).length, 1)
})

test('saving never overwrites a backup or leaves the folder', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scriptor-'))
  const name = backupName(new Date())
  saveBackup(dir, name, toFile([]))
  assert.deepEqual(listBackups(dir), [name])
  assert.throws(() => saveBackup(dir, name, toFile([])))
  assert.throws(() => saveBackup(dir, '../Scriptor_Backup.txt', toFile([])))
  assert.throws(() => saveBackup(dir, 'Scriptor_Backup-x.txt', '{}'))
  fs.rmSync(dir, { recursive: true })
})

test('tasks, tags, pins and masking', () => {
  const note = { title: 'Pass', body: '<p>one two</p>', timeStamp: '10:12:PM 12-08-2018', isDeleted: 0, pinned: true, tags: ['home'] }
  const task = { id: 'a', text: 'call', due: '', done: false }
  assert.deepEqual(parseTasks(toFile([note], [task])), [task])
  assert.equal('Tasks' in JSON.parse(toFile([note], [])), false)
  const [v] = views([note])
  assert.equal(isHidden(v), true)
  assert.equal(isHidden(views([{ ...note, hidden: false }])[0]), false)
  assert.equal(isHidden(views([{ ...note, title: 'Shopping' }])[0]), false)
  assert.deepEqual(parseTags('Work, #home,work'), ['work', 'home'])
  assert.deepEqual([stats([v]).words, stats([v]).pinned], [2, 1])
  const merged = mergeBook({ notes: [note], tasks: [task] }, { notes: [note], tasks: [task, { ...task, id: 'b' }] })
  assert.deepEqual([merged.notes.length, merged.tasks.length], [1, 2])
})

test('workspaces survive a backup, and removing one keeps its notes', () => {
  const note = { title: 't', body: '', timeStamp: '', isDeleted: 0, workspace: 'College' }
  const file = toFile([note], [], ['College', 'Home'])
  assert.deepEqual(parseWorkspaces(file), ['College', 'Home'])
  assert.deepEqual(parseWorkspaces(toFile([note])), [])
  const book = { notes: [note], workspaces: ['Home'] }
  assert.deepEqual(workspaceNames(book), ['College', 'Home'])
  assert.deepEqual(renameWorkspace(book, 'College', 'Uni').notes[0].workspace, 'Uni')
  const removed = renameWorkspace(book, 'College', '')
  assert.deepEqual([removed.notes.length, 'workspace' in removed.notes[0], removed.workspaces], [1, false, ['Home']])
})

test('workspace backups are named apart and accepted as backups', () => {
  const name = backupName(new Date(2026, 11, 31, 10, 0, 0), 'Uni/Work')
  assert.equal(name, 'Scriptor_Backup -2026-12-31_10-00-00 (Uni-Work).txt')
  assert.equal(isFullBackup(name), false)
  assert.equal(isFullBackup(backupName(new Date())), true)
})

test('a note theme accepts only known banners, hex colours and embedded pictures', () => {
  const bad = lookOf({ colour: 'red;x:url(a)', banner: 'constructor-x', picture: 'https://example.com/a.png' })
  assert.deepEqual([bad.colour, bad.banner, bad.header], ['', '', ''])
  assert.equal(lookOf({ banner: 'forest' }).header.startsWith('data:image/svg+xml'), true)
  assert.equal(themeFrom(bad), undefined)
})

test('header pictures must be wide landscape images', () => {
  assert.equal(pictureProblem(1600, 400), '')
  assert.equal(pictureProblem(3000, 1000), '')
  for (const [w, h] of [[400, 1600], [800, 200], [1600, 1200], [3000, 500]]) assert.notEqual(pictureProblem(w, h), '')
  assert.equal(Object.keys(BANNERS).length, 14)
})

test('title colour follows how bright the picture is', () => {
  const fill = (r, g, b) => Array.from({ length: 40 }, () => [r, g, b, 255]).flat()
  assert.equal(toneOf(fill(251, 248, 238)), 'light')
  assert.equal(toneOf(fill(31, 37, 64)), 'dark')
})

test('a spoken instruction becomes a titled note', () => {
  const note = voiceNote('Add a note. Keep the title as weekend plan. Description: book tickets. Next point, pack bags. Next point, call home. Tag it travel and family.')
  assert.equal(note.title, 'Weekend plan')
  assert.deepEqual(note.tags, ['travel', 'family'])
  assert.equal(toPlain(note.html.split('<ul>')[0]), 'Book tickets')
  assert.match(note.html, /<li>Pack bags<\/li><li>Call home\.?<\/li>/)
  const plain = voiceNote('Remember to water the plants.')
  assert.deepEqual([plain.title, toPlain(plain.html), plain.tags], ['', 'Remember to water the plants.', []])
  assert.equal(voiceNote('The title is <b>x</b> and the description is <img>').html.includes('<img'), false)
})

test('modifier shortcuts fire only when pressed on their own', () => {
  let time = 10000
  let count = 0
  const make = (platform) => chordDetector(platform, () => count++, () => time)
  const press = (d, ...codes) => (codes.forEach((c) => d.keydown(c)), (time += 50), codes.forEach((c) => d.keyup(c)), (time += 50))
  const mac = make('darwin')
  press(mac, 29, 56)
  assert.equal(count, 1)
  press(mac, 29, 56, 49) // Control+Option+N belongs to the ordinary shortcut
  press(mac, 29)
  assert.equal(count, 1)
  const win = make('win32')
  press(win, 29)
  press(win, 29)
  assert.equal(count, 2)
  press(win, 29, 46) // Ctrl+C
  press(win, 29)
  assert.equal(count, 2)
  time += 1000
  press(win, 29)
  time += 1000
  press(win, 29)
  assert.equal(count, 2)
})

test('stray quote marks from speech recognition do not break the cues', () => {
  const note = voiceNote('Keep the title as "Weekend Plan". " Description Book the tickets.')
  assert.deepEqual([note.title, toPlain(note.html)], ['Weekend Plan', 'Book the tickets.'])
})

test('voice notes survive a backup and only embedded audio is accepted', () => {
  const voice = { id: 'v1', data: 'data:audio/webm;codecs=opus;base64,AAAA', seconds: 65, text: 'call home' }
  const note = { title: 't', body: '', timeStamp: '', isDeleted: 0, voice: [voice, { id: 'x', data: 'https://example.com/a.mp3' }] }
  assert.deepEqual(voicesOf(parseBackup(toFile([note]))[0].raw), [voice])
  assert.equal(clock(voice.seconds), '1:05')
  assert.match(toMarkdown(views([note])[0]), /Voice note 1: call home/)
  assert.equal(mergeNotes([note], [{ ...note, voice: [{ ...voice, id: 'v2' }] }]).length, 2)
  assert.equal(mergeNotes([note], [note]).length, 1)
})
