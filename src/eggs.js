// Five hidden things in the room. Nothing marks them; a small count appears after the first find.
import './eggs.css'
import photos from './photos.json'

// name when found, a nudge while it is not
const EGGS = {
  sands: ['Fireworks over the bay', 'Look out of the window'],
  plane: ['Now boarding', 'Something flies past'],
  print: ['Instant print', 'A camera likes attention'],
  cards: ['A hero from 18 Days', 'Keep after the deck'],
  orbit: ['Orbit mode', 'Hold the world, or type my handle'],
}
const TOTAL = Object.keys(EGGS).length
const SHAPE = '<svg viewBox="0 0 20 24" aria-hidden="true"><path d="M10 1C5.4 1 1.5 9 1.5 14.4 1.5 19.7 5.3 23 10 23s8.5-3.3 8.5-8.6C18.5 9 14.6 1 10 1z"/></svg>'
const STORE = 'eggs-found'
const HEROES = [['arjuna', 'Arjuna'], ['karna', 'Karna'], ['bhima', 'Bhima'], ['abhimanyu', 'Abhimanyu'], ['bhishma', 'Bhishma']]
const pick = (list) => list[Math.floor(Math.random() * list.length)]

export function createEggs(stage, { play, openPhoto, instagram }) {
  let found = new Set()
  try {
    found = new Set(JSON.parse(localStorage.getItem(STORE) || '[]'))
  } catch {}

  const make = (html) => {
    const el = document.createElement('div')
    el.innerHTML = html.trim()
    return el.firstChild
  }
  // a small egg and a count; tap it for the list
  const chip = make(`<button id="egg-chip" aria-expanded="false" hidden>${SHAPE}<b></b></button>`)
  stage.append(chip)
  let pop
  const close = () => {
    pop?.remove()
    pop = null
    chip.setAttribute('aria-expanded', false)
  }
  function open() {
    pop = make(`<div id="egg-pop" role="dialog" aria-label="Easter eggs"><button class="egg-x" aria-label="Close">×</button><h4>${found.size} of ${TOTAL} found</h4>
      <ul>${Object.entries(EGGS).map(([id, [name, hint]]) => `<li class="${found.has(id) ? 'got' : ''}">${SHAPE}<span>${found.has(id) ? name : hint}</span></li>`).join('')}</ul>
      ${found.has('orbit') ? `<a href="${instagram}" target="_blank" rel="noopener">@thelandloper_ ↗</a>` : ''}</div>`)
    pop.querySelector('.egg-x').addEventListener('click', close)
    stage.append(pop)
    chip.setAttribute('aria-expanded', true)
  }
  chip.addEventListener('click', () => (pop ? close() : open()))
  addEventListener('pointerdown', (e) => {
    if (pop && !pop.contains(e.target) && !chip.contains(e.target)) close()
  })
  const count = () => {
    chip.hidden = !found.size
    chip.querySelector('b').textContent = `${found.size}/${TOTAL}`
    chip.setAttribute('aria-label', `Easter eggs: ${found.size} of ${TOTAL} found`)
  }
  count()

  function mark(name) {
    if (found.has(name)) return
    found.add(name)
    try {
      localStorage.setItem(STORE, JSON.stringify([...found]))
    } catch {}
    count()
    play('secret', 0, 1.1)
    chip.classList.remove('new')
    void chip.offsetWidth
    chip.classList.add('new')
  }

  // a camera tapped three times prints one of the photographs
  let paper
  function print() {
    mark('print')
    play('print')
    paper?.remove()
    const shots = photos.map((p, i) => ({ ...p, i })).filter((p) => !p.video)
    const p = pick(shots)
    const el = (paper = make(`<figure class="egg-print"><button class="egg-x" aria-label="Put it away">×</button><img src="/photos/s/${p.id}.webp" alt="${p.caption}"><figcaption>${p.caption}</figcaption></figure>`))
    el.addEventListener('click', (e) => {
      el.remove()
      if (!e.target.closest('.egg-x')) openPhoto(p.i)
    })
    stage.append(el)
  }

  // the deck tapped five times fans out, and one card turns over
  function cards() {
    mark('cards')
    play('shuffle')
    const lucky = Math.floor(Math.random() * 5)
    const [id, name] = pick(HEROES)
    const el = make(`<div class="egg-fan" role="dialog" aria-label="A card from 18 Days"><div class="fan">${[0, 1, 2, 3, 4]
      .map((i) => `<div class="egg-card${i === lucky ? ' lucky' : ''}" style="--i:${i - 2}"><div class="egg-face back"></div>${i === lucky ? `<div class="egg-face front"><img src="/eggs/${id}.webp" alt="${name}"><b>${name}</b></div>` : ''}</div>`)
      .join('')}</div><p><strong>${name}</strong> answers your call.</p><p class="links"><a class="cta" href="https://play18days.com" target="_blank" rel="noopener">Play 18 Days ↗</a><button class="cta ghost">Close</button></p></div>`)
    el.addEventListener('click', (e) => {
      if (e.target === el || e.target.closest('button')) el.remove()
    })
    stage.append(el)
    setTimeout(() => el.classList.add('open'), 30)
  }

  return {
    mark,
    print,
    cards,
    clear() {
      close()
      stage.querySelectorAll('.egg-fan, .egg-print').forEach((n) => n.remove())
    },
  }
}
