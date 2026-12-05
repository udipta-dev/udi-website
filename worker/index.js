// The only server code on the site: the score board for the game on the desk computer.
// The whole board is one small JSON list under one key, so it can be read or edited by hand:
//   npx wrangler kv key get top --binding SCORES --remote
// Everything else is served straight from the built files and never reaches this script.

const KEY = 'top'
const SIZE = 20 // names kept
const MOST = 200 // no honest tower gets this tall
const WAIT = 4000 // milliseconds between saves from one address
const RUDE = /(fuck|shit|cunt|nigg|fag|bitch|whore|rape|nazi|hitler|porn|dick|cock|pussy|slut|retard)/i

const lastSave = new Map() // best effort: it lives only as long as this copy of the script

export function cleanName(value) {
  if (typeof value !== 'string') return ''
  const name = value.normalize('NFKC').replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim()
  return [...name].slice(0, 16).join('').trim()
}

// one row per name, their best score; ties go to whoever got there first
export function rank(list, entry) {
  const mine = entry.name.toLowerCase()
  const old = list.find((e) => e.name.toLowerCase() === mine)
  const best = old && old.score >= entry.score ? old : entry
  const next = [...list.filter((e) => e !== old), best].sort((a, b) => b.score - a.score || a.at - b.at).slice(0, SIZE)
  return { next, place: next.indexOf(best) + 1, changed: best === entry && next.includes(entry) }
}

const reply = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } })

const shown = (list) => list.map(({ name, score }) => ({ name, score }))

async function scores(request, env) {
  const list = (await env.SCORES.get(KEY, 'json')) ?? []
  if (request.method === 'GET') return reply({ top: shown(list) })
  if (request.method !== 'POST') return reply({ error: 'Not supported.' }, 405)

  // only the site's own pages may save
  const origin = request.headers.get('origin')
  if (!origin || new URL(origin).host !== request.headers.get('host')) return reply({ error: 'Not allowed from here.' }, 403)
  const text = await request.text()
  if (text.length > 300) return reply({ error: 'Too long.' }, 413)
  let sent
  try {
    sent = JSON.parse(text)
  } catch {
    return reply({ error: 'That did not arrive properly.' }, 400)
  }
  const name = cleanName(sent?.name)
  const score = sent?.score
  if (!name) return reply({ error: 'Type a name first.' }, 400)
  if (RUDE.test(name.replace(/[ ._-]/g, ''))) return reply({ error: 'Pick another name.' }, 400)
  if (!Number.isInteger(score) || score < 1 || score > MOST) return reply({ error: 'That score does not add up.' }, 400)

  const who = request.headers.get('cf-connecting-ip') ?? 'local'
  const now = Date.now()
  if (now - (lastSave.get(who) ?? 0) < WAIT) return reply({ error: 'One moment, then save again.' }, 429)
  lastSave.set(who, now)
  if (lastSave.size > 500) lastSave.clear()

  const { next, place, changed } = rank(list, { name, score, at: now })
  if (changed) await env.SCORES.put(KEY, JSON.stringify(next))
  return reply({ top: shown(next), place, name })
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname === '/api/scores') {
      try {
        return await scores(request, env)
      } catch (error) {
        console.error(error)
        return reply({ error: 'The board is not answering.' }, 500)
      }
    }
    return env.ASSETS.fetch(request)
  },
}
