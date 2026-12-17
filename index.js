// Host side of dsh-sidebar-collapse.
//
// The panel layout is a single JSON object owned by the Host, not by the page:
// the desktop shell's localStorage is keyed by the page origin, and that origin
// changes between launches (random port). A file under $DSH_HOME/storages is
// stable, survives restarts, and is never replaced when the plugin is updated.
//
// Since 1.0.2 the package also ships defaults.json: the fixed default layout
// applied whenever no saved layout exists yet (fresh install, wiped storage).
import { appendFile, mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'

// Declare the webServer service dependency so cordis injects ctx.webServer
// before apply() runs. Without this the route-registration effect sees an
// undefined service and silently fails to mount (client GET /state -> 404).
export const inject = ['webServer']

/** Same-origin prefix the browser half calls. */
const ROUTE_PREFIX = '/sidebar-collapse/api'

function dshHome() {
  return process.env.DSH_HOME ?? join(homedir(), '.dsh')
}

function stateDir() {
  return join(dshHome(), 'storages', 'dsh-sidebar-collapse', 'data')
}

function stateFile() {
  return join(stateDir(), 'state.json')
}

function debugFile() {
  return join(stateDir(), 'debug.log')
}

function sendJson(res, status, value) {
  const body = JSON.stringify(value)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store',
  })
  res.end(body)
}

const MAX_BODY_BYTES = 1024 * 1024

async function readJsonBody(req) {
  let size = 0
  const chunks = []
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) throw new Error('request body too large')
    chunks.push(chunk)
  }
  if (!chunks.length) return null
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

async function readState() {
  try {
    const raw = await readFile(stateFile(), 'utf8')
    const value = JSON.parse(raw)
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null
  } catch (error) {
    if (error?.code === 'ENOENT') return null
    // A half-written or corrupt layout must not brick hydration: treat it like
    // a missing file so the packaged default layout is applied again.
    if (error instanceof SyntaxError) return null
    throw error
  }
}

// Defaults are read fresh from the installed package on every GET /state, so a
// future release can change them by editing defaults.json only. Any read or
// parse problem yields null and the client falls back to its built-in copy.
const DEFAULTS_FILE = new URL('./defaults.json', import.meta.url)

async function readDefaults() {
  try {
    const raw = await readFile(DEFAULTS_FILE, 'utf8')
    const value = JSON.parse(raw)
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null
    // A defaults file without a collapsed list is malformed; return null so the
    // client keeps its built-in fallback instead of silently disabling defaults.
    if (!Array.isArray(value.collapsed)) return null
    const collapsed = value.collapsed.filter((label) => typeof label === 'string' && label.trim()).map((label) => label.trim())
    return { collapsed }
  } catch {
    return null
  }
}

async function writeState(value) {
  const dir = stateDir()
  await mkdir(dir, { recursive: true })
  const target = stateFile()
  const temp = join(dir, 'state.json.tmp')
  await writeFile(temp, JSON.stringify(value), 'utf8')
  await rename(temp, target)
  try {
    return (await stat(target)).mtimeMs
  } catch {
    return 0
  }
}

/** Diagnostics: the browser half reports what it sees, so a silent client is visible. */
async function appendDebug(value) {
  await mkdir(stateDir(), { recursive: true })
  await appendFile(debugFile(), JSON.stringify({ at: new Date().toISOString(), ...value }) + '\n', 'utf8')
}

async function readDebug() {
  try {
    const raw = await readFile(debugFile(), 'utf8')
    const lines = raw.split('\n').filter(Boolean)
    return lines.slice(-200).map((line) => {
      try { return JSON.parse(line) } catch { return { raw: line } }
    })
  } catch (error) {
    if (error?.code === 'ENOENT') return []
    throw error
  }
}

async function handle(req, res) {
  const url = new URL(req.url ?? '/', 'http://localhost')
  const suffix = url.pathname.slice(ROUTE_PREFIX.length)
  const method = req.method ?? 'GET'
  try {
    if ((method === 'GET' || method === 'HEAD') && suffix === '/state') {
      const state = await readState()
      let revision = 0
      try { revision = (await stat(stateFile())).mtimeMs } catch { /* no file yet */ }
      const defaults = await readDefaults()
      sendJson(res, 200, { ok: true, state, revision, defaults })
      return
    }
    if (method === 'POST' && suffix === '/state') {
      const body = await readJsonBody(req)
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        sendJson(res, 400, { ok: false, error: 'state must be a JSON object' })
        return
      }
      const revision = await writeState(body)
      sendJson(res, 200, { ok: true, revision })
      return
    }
    if (method === 'POST' && suffix === '/debug') {
      const body = await readJsonBody(req)
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        sendJson(res, 400, { ok: false, error: 'debug must be a JSON object' })
        return
      }
      await appendDebug(body)
      sendJson(res, 200, { ok: true })
      return
    }
    if ((method === 'GET' || method === 'HEAD') && suffix === '/debug') {
      sendJson(res, 200, { ok: true, lines: await readDebug() })
      return
    }
    sendJson(res, 404, { ok: false, error: 'unknown route' })
  } catch (error) {
    sendJson(res, 500, { ok: false, error: error instanceof Error ? error.message : String(error) })
  }
}

export function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: ROUTE_PREFIX,
    handler: (req, res) => handle(req, res),
  }), 'dsh-sidebar-collapse: routes')
}
