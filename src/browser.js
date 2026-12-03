// The browser on the middle screen: every project, with screenshots, the live site and how it is built.
import './browser.css'
import { profile, projects } from './content.js'
import { schematicSVG, stepsHTML, legendHTML, aiSummary } from './schematic.js'
import { project, facts, extraCards } from './ui.js'

const clever = (p) => p.nodes.some((n) => n.k === 'ai' || n.k === 'agent')
const embedURL = (p) => (p.embed === true ? p.link.url : p.embed || null)
const address = (p) => (!p ? 'udipta://projects' : p.link ? p.link.url.replace('https://', '') : p.id === 'chain' ? 'udipta://off-the-record' : `udipta://${p.id}`)

const card = (p) => `<a class="card" href="#screen-${p.id}">
  ${p.shot ? `<img src="${p.shot}" alt="" loading="lazy">` : `<span class="blank">${p.title}</span>`}
  <strong>${p.title}</strong><span>${p.tag}</span><em class="${clever(p) ? 'on' : ''}">${aiSummary(p)}</em></a>`

const home = () => `
  <div class="b-hero"><p class="kicker">${profile.name}</p><h2>${profile.line}</h2></div>
  <div class="cards">${projects.map(card).join('')}</div>
  <h3>More builds</h3><div class="cards small">${extraCards()}</div>`

function tabsFor(p) {
  return [p.shot && ['look', 'How it looks'], embedURL(p) && ['live', 'Try it here'], ['built', 'How it is built']].filter(Boolean)
}

function view(p, tab) {
  if (tab === 'look') return `<img class="b-shot" src="${p.shot}" alt="Screenshot of ${p.title}">`
  if (tab === 'live')
    return `<iframe class="b-live" src="${embedURL(p)}" title="${p.title}, live" sandbox="allow-scripts allow-same-origin allow-forms allow-popups" referrerpolicy="no-referrer"></iframe>`
  return `<p class="ai-chip${clever(p) ? ' on' : ''}">${aiSummary(p)}</p>${legendHTML(p)}<div class="b-diagram">${schematicSVG(p)}</div>${stepsHTML(p)}<p class="built">${p.built}</p>`
}

const page = (p, tab) => `
  <div class="b-head"><div><p class="kicker">${p.tag}</p><h2>${p.title}</h2></div>
    ${p.link ? `<a class="cta" href="${p.link.url}" target="_blank" rel="noopener">Open live ↗</a>` : ''}</div>
  <p class="b-blurb">${p.blurb}</p>${facts(p.facts)}
  <div class="b-switch" role="tablist">${tabsFor(p).map(([id, label]) => `<button role="tab" data-view="${id}" aria-selected="${id === tab}">${label}</button>`).join('')}</div>
  <div id="b-view">${view(p, tab)}</div>`

export function createBrowser(root) {
  root.innerHTML = `
    <div class="b-window" role="dialog" aria-label="Projects" tabindex="-1">
      <div class="b-bar">
        <span class="b-dots" aria-hidden="true"><i></i><i></i><i></i></span>
        <a class="b-home" href="#index" aria-label="All projects">⌂</a>
        <div class="b-address"></div>
        <a class="b-close" href="#" aria-label="Back to the room">×</a>
      </div>
      <nav class="b-tabs" aria-label="Projects">${[['index', 'All projects'], ...projects.map((p) => [`screen-${p.id}`, p.title])].map(([id, t]) => `<a href="#${id}">${t}</a>`).join('')}</nav>
      <div class="b-body"></div>
    </div>`
  const win = root.querySelector('.b-window')
  const body = root.querySelector('.b-body')
  const bar = root.querySelector('.b-address')
  const tabs = [...root.querySelectorAll('.b-tabs a')]
  let current = null

  body.addEventListener('click', (e) => {
    const button = e.target.closest('[data-view]')
    if (!button || !current) return
    body.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-selected', b === button))
    body.querySelector('#b-view').innerHTML = view(current, button.dataset.view)
  })

  return {
    show(id) {
      current = id ? project(id) : null
      body.innerHTML = current ? page(current, tabsFor(current)[0][0]) : home()
      body.scrollTop = 0
      bar.textContent = address(current)
      const hash = current ? `#screen-${current.id}` : '#index'
      tabs.forEach((a) => a.setAttribute('aria-current', a.hash === hash))
      tabs.find((a) => a.hash === hash)?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      root.classList.add('open')
      root.inert = false
      win.focus({ preventScroll: true })
    },
    hide() {
      if (!root.classList.contains('open')) return
      root.classList.remove('open')
      root.inert = true
      body.innerHTML = '' // stops any embedded site
    },
  }
}
