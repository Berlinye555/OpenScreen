const statusUrl = process.env.STATUS_URL || 'http://127.0.0.1:8096/status'
const mediaBase = process.env.MEDIA_BASE || 'http://127.0.0.1:8095'
const timeout = AbortSignal.timeout(30000)

const statusResponse = await fetch(statusUrl, { signal: timeout })
if (!statusResponse.ok) throw new Error(`Status API returned HTTP ${statusResponse.status}`)
const status = await statusResponse.json()

if (!status.ready || !status.streamBase || !status.files?.length) {
  console.error('Torrent metadata is not ready yet.')
  console.error(JSON.stringify(status, null, 2))
  process.exit(2)
}

const videoPattern = /\.(mp4|m4v|mov|webm|ogv|mkv)$/i
const file = status.files.filter(item => videoPattern.test(item.name))
  .sort((a, b) => b.length - a.length)[0]
  || [...status.files].sort((a, b) => b.length - a.length)[0]

const encodedPath = file.name.split('/').map(encodeURIComponent).join('/')
const mediaUrl = new URL(status.streamBase + encodedPath, mediaBase)
console.log(`Testing: ${file.name} (${file.length} bytes)`)
console.log(`URL: ${mediaUrl}`)

const response = await fetch(mediaUrl, {
  headers: { Range: 'bytes=0-1023' },
  signal: timeout
})
const contentRange = response.headers.get('content-range')
await response.body?.cancel()

console.log(`HTTP status: ${response.status}`)
console.log(`Content-Range: ${contentRange || '(missing)'}`)

if (response.status !== 206 || !contentRange?.startsWith('bytes 0-1023/')) {
  throw new Error('Range probe failed: expected HTTP 206 and Content-Range bytes 0-1023/... ')
}

console.log('PASS: HTTP Range streaming endpoint responds correctly.')
