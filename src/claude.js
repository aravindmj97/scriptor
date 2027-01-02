// Talks to electron/claude.js. In a plain browser there is no such route, and the buttons stay away.
const json = async (res) => (res.headers.get('content-type')?.includes('json') ? res.json() : null)

export const claudeStatus = async () => json(await fetch('/__claude')).catch(() => null)
export const saveClaude = async (settings) => json(await fetch('/__claude', { method: 'PUT', body: JSON.stringify(settings) }))

export async function askClaude(material) {
  const res = await fetch('/__claude', { method: 'POST', body: JSON.stringify(material) })
  const data = await json(res)
  if (!res.ok || !data) throw new Error(data?.error ?? 'Claude is only available in the desktop app.')
  return data
}
