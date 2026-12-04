// Five hidden things in the room. Nothing marks them; a small count appears after the first find.
import './eggs.css'
import photos from './photos.json'

const TOTAL = 5
const STORE = 'eggs-found'
const HEROES = [['arjuna', 'Arjuna'], ['karna', 'Karna'], ['bhima', 'Bhima'], ['abhimanyu', 'Abhimanyu'], ['bhishma', 'Bhishma']]
const pick = (list) => list[Math.floor(Math.random() * list.length)]

export function createEggs(stage, { play, openPhoto }) {
  let found = new Set()
  try {
    found = new Set(JSON.parse(localStorage.getItem(STORE) || '[]'))
  } catch {}

  const make = (html) => {
    const el = document.createElement('div')
    el.innerHTML = html.trim()
    return el.firstChild
  }
  const chip = make('<div id="egg-chip" role="status" hidden></div>')
  stage.append(chip)
  const count = () => {
    chip.hidden = !found.size
    chip.textContent = found.size >= TOTAL ? `All ${TOTAL} eggs found` : `Eggs found ${found.size} of ${TOTAL}`
  }
  count()

  let said
  function toast(html, ms = 4200) {
    said?.remove()
    const el = (said = make(`<div class="egg-toast">${html}</div>`))
    stage.append(el)
    setTimeout(() => el.remove(), ms)
  }

  function mark(name) {
    if (found.has(name)) return
    found.add(name)
    try {
      localStorage.setItem(STORE, JSON.stringify([...found]))
    } catch {}
    count()
    chip.classList.remove('new')
    void chip.offsetWidth
    chip.classList.add('new')
  }

  // a camera tapped three times prints one of the photographs
  let paper
  function print() {
    mark('print')
    play('days')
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
    play('days')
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

  return { mark, toast, print, cards, clear: () => stage.querySelectorAll('.egg-fan, .egg-print').forEach((n) => n.remove()) }
}
