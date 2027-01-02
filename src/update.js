// Talks to electron/update.js. In a plain browser there is no such route.
const read = async (res) => (res.headers.get('content-type')?.includes('json') ? res.json() : null)
const ask = async (url, options) => read(await fetch(url, options)).catch(() => null)

export const updateStatus = (check) => ask(check ? `/__update?check=${check}` : '/__update')
export const installUpdate = () => ask('/__update', { method: 'POST' })
export const setUpdateChecks = (check) => ask('/__update', { method: 'PUT', body: JSON.stringify({ check }) })
