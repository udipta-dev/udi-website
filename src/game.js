// "Where was I?": one of the photographs, and the globe to guess on. Five rounds, 100 points each.
import './game.css'
import photos from './photos.json'

// photo id: latitude, longitude, country names in the map data that count as right
const SPOTS = {
  bromo: [-7.94, 112.95, 'Indonesia'], namibia: [-24.76, 15.3, 'Namibia'], nepal: [27.72, 85.36, 'Nepal'], bagan: [21.17, 94.86, 'Myanmar'],
  angkor: [13.41, 103.87, 'Cambodia'], 'wadi-rum': [29.57, 35.42, 'Jordan'], norway: [69.0, 18.5, 'Norway'], lencois: [-2.49, -43.13, 'Brazil'],
  iran: [32.65, 51.68, 'Iran'], 'machu-pichu': [-13.16, -72.55, 'Peru'], tokyo: [35.66, 139.7, 'Japan'], iceland: [63.6, -19.0, 'Iceland'],
  patagonia: [-50.95, -73.0, 'Chile', 'Argentina'], kotor: [42.42, 18.77, 'Montenegro'], shatili: [42.66, 45.16, 'Georgia'], whitsunday: [-20.28, 149.04, 'Australia'],
  atacama: [-23.0, -68.2, 'Chile'], seoul: [37.55, 126.99, 'South Korea'], ladakh: [34.16, 77.58, 'India'], 'la-paz': [-16.5, -68.13, 'Bolivia'],
  rotorua: [-38.36, 176.37, 'New Zealand'], 'el-nido': [11.19, 119.4, 'Philippines'], mexico: [20.68, -88.57, 'Mexico'], taiwan: [25.03, 121.56, 'Taiwan'],
  'cape-town': [-33.96, 18.38, 'South Africa'], tioman: [2.8, 104.17, 'Malaysia'], croatia: [42.96, 17.13, 'Croatia'], tayrona: [11.3, -73.93, 'Colombia'],
  hawaii: [19.6, -155.5, 'United States of America'],
}
const ROUNDS = 5

export const gameHTML = () => `<p class="kicker">A game on the globe</p><h2>Where was I?</h2><div id="game" aria-live="polite"></div>`

export function distance(a, b) {
  const rad = Math.PI / 180
  const h = Math.sin(((b[0] - a[0]) * rad) / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(((b[1] - a[1]) * rad) / 2) ** 2
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)))
}

export function createGame(panel, { show, hold, play }) {
  let deck = []
  let round = 0
  let score = 0
  let answered = false
  let active = false
  const box = () => panel.querySelector('#game')

  function next() {
    answered = false
    const p = deck[round]
    hold()
    box().innerHTML = `<p class="g-step">Photo ${round + 1} of ${ROUNDS} · ${score} points</p>
      <img class="g-photo" src="/photos/s/${p.id}.webp" alt="Where was this taken?">
      <p class="g-ask">Drag to turn, pinch to zoom, then tap where this was.</p>`
    panel.scrollTop = 0
  }

  function finish() {
    active = false
    const word = score >= 400 ? 'You have been paying attention.' : score >= 250 ? 'Solid sense of direction.' : 'The world is big. Go again.'
    box().innerHTML = `<p class="g-score">${score}<small>/${ROUNDS * 100}</small></p><p>${word}</p>
      <p class="links"><button class="cta" data-game="again">Play again</button><button class="cta ghost" data-game="copy">Copy my score</button></p>
      <p><a href="#photos">See all the photos →</a></p>`
    panel.scrollTop = 0
  }

  return {
    get active() {
      return active
    },
    start() {
      const pool = photos.filter((p) => SPOTS[p.id])
      deck = pool.map((p) => [Math.random(), p]).sort((a, b) => a[0] - b[0]).slice(0, ROUNDS).map((x) => x[1])
      round = 0
      score = 0
      active = true
      next()
    },
    stop() {
      active = false
    },
    // where the visitor tapped, and the country under the finger if any
    guess(lat, lon, country) {
      if (!active || answered) return
      answered = true
      const p = deck[round]
      const [alat, alon, ...names] = SPOTS[p.id]
      const km = distance([lat, lon], [alat, alon])
      const right = names.includes(country)
      const points = right ? 100 : Math.round(100 * Math.exp(-km / 2500))
      score += points
      play(right ? 'right' : 'wrong')
      show({ lat: alat, lon: alon, key: names[0] }, { lat, lon })
      box().querySelector('.g-ask').outerHTML = `<div class="g-answer${right ? ' right' : ''}"><strong>${p.caption}</strong><span>${right ? 'Right country!' : `${Math.round(km).toLocaleString('en')} km away`} <b>+${points}</b></span></div>
        <p class="links"><button class="cta" data-game="next">${round === ROUNDS - 1 ? 'See my score' : 'Next photo →'}</button></p>`
      box().querySelector('.g-step').textContent = `Photo ${round + 1} of ${ROUNDS} · ${score} points`
      // on a short screen, bring the way forward into view
      panel.scrollTo({ top: panel.scrollHeight, behavior: 'smooth' })
    },
    click(target) {
      const b = target.closest('[data-game]')
      if (!b) return
      if (b.dataset.game === 'next') {
        round++
        if (round >= ROUNDS) finish()
        else next()
      }
      if (b.dataset.game === 'again') this.start()
      if (b.dataset.game === 'copy') {
        navigator.clipboard?.writeText(`I scored ${score}/${ROUNDS * 100} on "Where was I?" https://udipta.com/#guess`).then(
          () => (b.textContent = 'Copied'),
          () => (b.textContent = 'Could not copy'),
        )
      }
    },
  }
}
