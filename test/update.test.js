import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isNewer, pickAsset } from '../electron/versions.js'

test('only a later version counts as an update', () => {
  assert.equal(isNewer('1.3.0', '1.2.0'), true)
  assert.equal(isNewer('1.10.0', '1.9.9'), true)
  assert.equal(isNewer('1.3.0', '1.3.0'), false)
  assert.equal(isNewer('1.2.9', '1.3.0'), false)
  assert.equal(isNewer('build-7', '1.3.0'), false)
})

test('each system gets its own installer', () => {
  const assets = ['Scriptor-1.3.0-arm64.dmg', 'Scriptor-Setup-1.3.0.exe', 'Scriptor-1.3.0-x86_64.AppImage', 'Scriptor-1.3.0-amd64.deb'].map((name) => ({ name }))
  assert.equal(pickAsset(assets, 'darwin', 'arm64').name, 'Scriptor-1.3.0-arm64.dmg')
  assert.equal(pickAsset(assets, 'win32', 'x64').name, 'Scriptor-Setup-1.3.0.exe')
  assert.equal(pickAsset(assets, 'linux', 'x64').name, 'Scriptor-1.3.0-x86_64.AppImage')
  assert.equal(pickAsset(assets, 'darwin', 'x64'), undefined)
})
