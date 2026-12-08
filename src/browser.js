// The browser on the middle screen: every project, with screenshots, the live site and how it is built.
import './browser.css'
import { profile, projects } from './content.js'
import { schematicSVG, stepsHTML, legendHTML, aiSummary } from './schematic.js'
import { project, facts, proof, stack, actions, extraCards } from './ui.js'
import { aboutHTML, countUp } from './about.js'
import { careerHTML } from './work.js'
import { galleryHTML } from './gallery.js'
import { learnHTML, openCalendar } from './learn.js'

const embedURL = (p) => (p.embed === true ? p.link.url : p.embed || null)
const address = (p) => (!p ? 'udipta://projects' : p.link ? p.link.url.replace('https://', '') : p.id === 'chain' ? 'udipta://off-the-record' : `udipta://${p.id}`)

const thumb = (p) =>
  p.shot ? `<img src="${p.shot}" alt="" loading="lazy">` : p.icon ? `<span class="blank"><img src="${p.icon}" alt=""></span>` : `<span class="blank">${p.title}</span>`

const card = (p) => `<a class="card" href="#screen-${p.id}">
  ${thumb(p)}
  <strong>${p.icon ? `<img class="chip-mark" src="${p.icon}" alt="">` : ''}${p.title}</strong><span class="tag">${p.tag}</span><em>${aiSummary(p)}</em></a>`

const home = () => `
  <div class="b-hero"><p class="kicker">${profile.name}</p><h2>${profile.line}</h2></div>
  <a class="b-game" href="#stack"><i aria-hidden="true"><b></b><b></b><b></b></i><span><strong>Ship the Stack</strong><span>A one-tap game on this desk computer</span></span><em>Play →</em></a>
  <h3>Key work</h3><div class="cards key">${projects.filter((p) => p.key).map(card).join('')}</div>
  <h3>Also shipped</h3><div class="cards">${projects.filter((p) => !p.key).map(card).join('')}</div>
  <h3>More builds</h3><div class="cards small">${extraCards()}</div>`

function tabsFor(p) {
  return [p.shot && ['look', 'How it looks'], embedURL(p) && ['live', 'Try it here'], ['built', 'How it is built']].filter(Boolean)
}

function view(p, tab) {
  if (tab === 'look') return `<img class="b-shot" src="${p.shot}" alt="Screenshot of ${p.title}">`
  if (tab === 'live')
    return `<iframe class="b-live" src="${embedURL(p)}" title="${p.title}, live" sandbox="allow-scripts allow-same-origin allow-forms allow-popups" referrerpolicy="no-referrer"></iframe>`
  return `<h3>The AI in it</h3>${stack(p)}<p class="built">${p.built}</p>${legendHTML()}<div class="b-diagram">${schematicSVG(p)}</div>${stepsHTML(p)}`
}

const page = (p, tab) => `
  <div class="b-head"><div class="b-title">${p.icon ? `<img class="mark" src="${p.icon}" alt="">` : ''}<div><p class="kicker">${p.tag}</p><h2>${p.title}</h2></div></div>${actions(p, true)}</div>
  <p class="b-blurb">${p.blurb}</p>${proof(p)}${facts(p.facts)}
  <div class="b-switch" role="tablist">${tabsFor(p).map(([id, label]) => `<button role="tab" data-view="${id}" aria-selected="${id === tab}">${label}</button>`).join('')}</div>
  <div id="b-view">${view(p, tab)}</div>`

export function createBrowser(root, { play }) {
  root.innerHTML = `
    <div class="b-window" role="dialog" aria-label="Projects" tabindex="-1">
      <div class="b-bar">
        <span class="b-dots" aria-hidden="true"><i></i><i></i><i></i></span>
        <a class="b-home" href="#index" aria-label="All projects">⌂</a>
        <div class="b-address"></div>
        <a class="b-close" href="#" aria-label="Back to the room">×</a>
      </div>
      <nav class="b-tabs" aria-label="Pages">${[['about', 'About me'], ['career', 'Career'], ['photos', 'Photos'], ['stack', 'Play'], ['learn', 'Learn with me'], ['index', 'All projects'], ...projects.map((p) => [`screen-${p.id}`, p.title])].map(([id, t]) => `<a href="#${id}">${t}</a>`).join('')}</nav>
      <div class="b-body"></div>
    </div>`
  const win = root.querySelector('.b-window')
  const body = root.querySelector('.b-body')
  const bar = root.querySelector('.b-address')
  const tabs = [...root.querySelectorAll('.b-tabs a')]
  let current = null
  let game = null // the running mini game, if that page is up
  let wanted = 0
  const quit = () => {
    wanted++
    game?.destroy()
    game = null
    body.classList.remove('gaming')
  }
  const play3d = () => {
    const ticket = wanted
    body.classList.add('gaming')
    body.innerHTML = '<div class="g-host"></div>'
    import('./stack.js')
      .then(({ createStack }) => {
        if (ticket === wanted) game = createStack(body.firstChild, { play })
      })
      .catch(() => {
        if (ticket === wanted) body.firstChild.textContent = 'The game could not load. Check the connection and reopen it.'
      })
  }

  body.addEventListener('click', (e) => {
    const book = e.target.closest('[data-book]')
    if (book) return openCalendar(book)
    const button = e.target.closest('[data-view]')
    if (!button || !current) return
    body.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-selected', b === button))
    body.querySelector('#b-view').innerHTML = view(current, button.dataset.view)
  })

  return {
    // id: a project id, 'about', 'career', 'photos', 'learn', 'stack' for the game, or nothing for the list of all projects
    show(id) {
      quit()
      const own = { about: aboutHTML, career: careerHTML, photos: galleryHTML, learn: learnHTML, stack: () => '' }[id]
      current = id && !own ? project(id) : null
      if (id === 'stack') play3d()
      else body.innerHTML = own ? own() : current ? page(current, tabsFor(current)[0][0]) : home()
      if (id === 'about') countUp(body)
      body.scrollTop = 0
      bar.textContent = own ? `udipta://${id}` : address(current)
      const hash = own ? `#${id}` : current ? `#screen-${current.id}` : '#index'
      tabs.forEach((a) => a.setAttribute('aria-current', a.hash === hash))
      tabs.find((a) => a.hash === hash)?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      root.classList.add('open')
      root.inert = false
      win.focus({ preventScroll: true })
    },
    hide() {
      if (!root.classList.contains('open')) return
      quit()
      root.classList.remove('open')
      root.inert = true
      body.innerHTML = '' // stops any embedded site
    },
  }
}
