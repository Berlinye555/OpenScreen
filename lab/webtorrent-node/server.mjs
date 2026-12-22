import http from 'node:http'
import WebTorrent from 'webtorrent'

const PORT = Number(process.env.PORT || 8095)
const STATUS_PORT = Number(process.env.STATUS_PORT || 8096)
const DATA_PATH = process.env.DATA_PATH || '/data'
const MAGNET_URI = (process.env.MAGNET_URI || '').trim()
const MAX_UPLOAD = Number(process.env.MAX_UPLOAD || 524288)
const MAX_DOWNLOAD = Number(process.env.MAX_DOWNLOAD || 2097152)

const client = new WebTorrent({
  maxConns: 40,
  uploadLimit: MAX_UPLOAD,
  downloadLimit: MAX_DOWNLOAD,
  natUpnp: false,
  natPmp: false
})

let torrent = null
let torrentError = null
let mediaServer = null

function json(res, status, value) {
  const body = JSON.stringify(value)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store',
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET, OPTIONS',
    'access-control-allow-headers': 'content-type'
  })
  res.end(body)
}

const statusServer = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET, OPTIONS',
      'access-control-allow-headers': 'content-type'
    })
    return res.end()
  }
  if (req.method !== 'GET') return json(res, 405, { error: 'method_not_allowed' })
  if (req.url === '/health') {
    return json(res, 200, { ok: true, service: 'openscreen-webtorrent-node-lab', node: process.version })
  }
  if (req.url === '/status') {
    return json(res, 200, {
      ready: Boolean(torrent),
      error: torrentError,
      infoHash: torrent?.infoHash || null,
      name: torrent?.name || null,
      progress: torrent?.progress ?? 0,
      downloaded: torrent?.downloaded ?? 0,
      uploaded: torrent?.uploaded ?? 0,
      downloadSpeed: torrent?.downloadSpeed ?? 0,
      uploadSpeed: torrent?.uploadSpeed ?? 0,
      numPeers: torrent?.numPeers ?? 0,
      files: torrent?.files?.map((file, index) => ({
        index, name: file.name, length: file.length
      })) || [],
      streamBase: torrent ? `/media/${torrent.infoHash}/` : null
    })
  }
  return json(res, 404, { error: 'not_found' })
})

statusServer.listen(STATUS_PORT, '0.0.0.0', () => {
  console.log(`Status API listening on :${STATUS_PORT}`)
})

if (!MAGNET_URI.startsWith('magnet:?xt=urn:btih:')) {
  console.log('MAGNET_URI not configured. Set it in .env to a public-domain or authorized test torrent.')
} else {
  mediaServer = client.createServer({ path: '/media', origin: '*' })
  mediaServer.server.listen(PORT, '0.0.0.0', () => {
    console.log(`HTTP Range media server listening on :${PORT}/media/`)
  })
  client.on('error', error => {
    torrentError = error.message
    console.error('WebTorrent client error:', error)
  })
  client.add(MAGNET_URI, { path: DATA_PATH }, added => {
    torrent = added
    torrentError = null
    console.log('Torrent metadata ready:', torrent.name, torrent.infoHash)
    torrent.on('wire', wire => {
      console.log('Peer connected:', wire.remoteAddress || 'unknown', 'peers:', torrent.numPeers)
    })
    torrent.on('warning', warning => console.warn('Torrent warning:', warning.message))
    torrent.on('error', error => {
      torrentError = error.message
      console.error('Torrent error:', error)
    })
  })
}

async function shutdown(signal) {
  console.log(`Received ${signal}; shutting down`)
  statusServer.close()
  if (mediaServer) mediaServer.close()
  try { await client.destroy() } catch (error) { console.error(error) }
  process.exit(0)
}
process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
