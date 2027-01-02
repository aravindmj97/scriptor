// Is version `a` later than `b`? Both like "1.3.0".
export function isNewer(a, b) {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number))
  if (x.length !== 3 || x.some(Number.isNaN)) return false
  const i = x.findIndex((part, n) => part !== y[n])
  return i >= 0 && x[i] > y[i]
}

// The release file that replaces this kind of install, if there is one.
export function pickAsset(assets, platform, arch) {
  const wanted = { 'darwin-arm64': /-arm64\.dmg$/, 'win32-x64': /^Scriptor-Setup-.*\.exe$/, 'linux-x64': /\.AppImage$/ }[`${platform}-${arch}`]
  return wanted ? assets.find((a) => wanted.test(a.name)) : undefined
}
