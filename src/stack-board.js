// The score board under the game: drop a name, keep a score. The server side is worker/index.js.
// If the board cannot be reached the game simply plays without it.

const URL = '/api/scores'
const NAME = 'stack-name'
const SHOW = 5

async function call(options) {
  const response = await fetch(URL, { ...options, signal: AbortSignal.timeout(6000) })
  const body = await response.json()
  if (!response.ok) throw Object.assign(new Error(body.error || 'The board is not answering.'), { said: true })
  return body
}

export function createBoard(root, record, onSaved) {
  root.innerHTML = `
    <form class="g-save" hidden>
      <input name="player" maxlength="16" placeholder="Your name" aria-label="Your name for the score board" autocomplete="nickname" spellcheck="false" required>
      <button class="cta" type="submit">Save</button>
    </form>
    <p class="g-note" role="status"></p>
    <ol class="g-list" hidden></ol>`
  const form = root.querySelector('form')
  const input = form.elements.player
  const button = form.querySelector('button')
  const note = root.querySelector('.g-note')
  const list = root.querySelector('ol')
  let top = []
  let score = 0
  let turn = 0 // answers that arrive after a new round are ignored
  try {
    input.value = localStorage.getItem(NAME) || ''
  } catch {}

  // names come from strangers, so they only ever go in as text
  function draw(mine, place) {
    const rows = top.slice(0, SHOW).map((e, i) => ({ ...e, place: i + 1 }))
    if (place > SHOW && top[place - 1]) rows.push({ ...top[place - 1], place })
    list.replaceChildren(...rows.map((e) => {
      const row = document.createElement('li')
      if (e.place === place && e.name === mine) row.className = 'me'
      for (const [tag, text] of [['i', e.place], ['span', e.name], ['b', e.score]]) {
        const cell = document.createElement(tag)
        cell.textContent = text
        row.append(cell)
      }
      return row
    }))
    list.hidden = !rows.length
  }

  const headline = () => {
    if (record) record.textContent = top.length ? `Top builder: ${top[0].name} · ${top[0].score}` : ''
  }

  async function load() {
    top = (await call()).top
    headline()
  }
  load().catch(() => {})

  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    const name = input.value.trim()
    if (!name || button.disabled) return
    button.disabled = true
    note.textContent = ''
    const mine = turn
    try {
      const saved = await call({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, score }) })
      try {
        localStorage.setItem(NAME, saved.name)
      } catch {}
      if (mine !== turn) return
      onSaved?.()
      top = saved.top
      form.hidden = true
      input.blur()
      note.textContent = saved.place ? '' : 'Saved scores need to be a little higher to make the board.'
      draw(top[saved.place - 1]?.name, saved.place)
      headline()
    } catch (error) {
      if (mine === turn) note.textContent = error.said ? error.message : 'Could not reach the board. Try again.'
    } finally {
      button.disabled = false
    }
  })

  return {
    // a round has ended: show the board, and offer to put this score on it
    async over(result) {
      const mine = ++turn
      score = result
      form.hidden = true
      list.hidden = true
      note.textContent = ''
      try {
        await load()
      } catch {
        return
      }
      if (mine !== turn) return
      draw()
      form.hidden = !(score > 0 && (top.length < 20 || score > top.at(-1).score))
    },
    clear() {
      turn++
    },
  }
}
