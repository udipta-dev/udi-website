// HTML side of the site: panel content and the plain version, both fed by content.js.
import { profile, projects, career, education, talks, travel, extras } from './content.js'
import { schematicSVG, stepsHTML, legendHTML, aiSummary } from './schematic.js'
import { aboutHTML } from './about.js'

export const project = (id) => projects.find((p) => p.id === id)

export const link = (l) => (l ? `<a class="cta" href="${l.url}" target="_blank" rel="noopener">${l.label} ↗</a>` : '')
export const facts = (list) => `<ul class="facts">${list.map((f) => `<li>${f}</li>`).join('')}</ul>`
export const proof = (p) => `<dl class="proof">${p.proof.map(([n, label]) => `<div><dt>${n}</dt><dd>${label}</dd></div>`).join('')}</dl>`
export const stack = (p) => `<ul class="stack">${p.stack.map((s) => `<li>${s}</li>`).join('')}</ul>`

// One clear thing to do, one quiet alternative.
export const actions = (p, onScreen = false) => {
  const live = p.link
    ? `<a class="go" href="${p.link.url}" target="_blank" rel="noopener"><span><strong>${p.cta || 'Visit'}</strong><small>${p.link.url.replace(/^https:\/\/(www\.)?/, '').split('/')[0]}</small></span><i>↗</i></a>`
    : ''
  const screen = onScreen ? '' : `<a class="${live ? 'also' : 'go'}" href="#screen-${p.id}"><span><strong>${live ? 'See it on the big screen' : 'Open on the big screen'}</strong>${live ? '' : '<small>screens and architecture</small>'}</span><i>→</i></a>`
  return live || screen ? `<div class="actions">${live}${screen}</div>` : ''
}

const timeline = (list) =>
  `<ol class="timeline">${list
    .map((c) => `<li><time>${c.when}</time><strong>${c.role}</strong><em>${c.org}</em>${c.note ? `<p>${c.note}</p>` : ''}</li>`)
    .join('')}</ol>`

export const talkDetail = (t) => (t.url ? `<a href="${t.url}" target="_blank" rel="noopener">${t.title} ↗</a>` : t.title || '')

const talkList = () =>
  `<ul class="talks">${talks
    .map((t) => `<li><strong>${t.event}${t.year ? ` · ${t.year}` : ''}</strong>${t.title ? `<span>${talkDetail(t)}</span>` : ''}</li>`)
    .join('')}</ul>`

const countryList = () =>
  `<ul class="countries">${travel.visited
    .map((v) => `<li><button data-country="${v.name}"><strong>${v.name}</strong><span>${v.note}</span></button></li>`)
    .join('')}</ul>`

const photoGrid = () =>
  `<p>Frames from the road.</p><div class="photos">${Array.from({ length: 6 }, () => '<div></div>').join('')}</div><p class="todo">Gallery opening soon.</p>`

const hello = () => `<p>Building something with AI, or trying to get it into the market? Say hello.</p><p class="links">${profile.links.map(link).join(' ')}</p>`

export function panelHTML(id) {
  const p = project(id)
  if (p) {
    const i = projects.indexOf(p)
    const prev = projects[(i + projects.length - 1) % projects.length]
    const next = projects[(i + 1) % projects.length]
    return `${p.icon ? `<img class="mark" src="${p.icon}" alt="">` : ''}<p class="kicker">${p.tag}</p><h2>${p.title}</h2><p class="lede">${p.blurb}</p>${proof(p)}${facts(p.facts)}${actions(p)}
      <h3>The AI in it</h3>${stack(p)}<p class="built">${p.built}</p>
      <h3>How it is built</h3>${legendHTML()}${stepsHTML(p)}
      <nav class="pager"><a href="#${prev.id}">← ${prev.title}</a><a href="#${next.id}">${next.title} →</a></nav>`
  }
  const views = {
    travel: () => `<p class="kicker">The globe</p><h2>${travel.total} countries</h2><p>Drag to spin it. Tap a lit country.</p><div id="country" aria-live="polite"></div>${countryList()}`,
    photos: () => `<p class="kicker">The camera shelf</p><h2>Photography</h2>${photoGrid()}`,
    talks: () => `<p class="kicker">On stage</p><h2>Talks</h2>${talkList()}`,
    career: () => `<p class="kicker">On the wall</p><h2>The long way here</h2><p>${profile.intro}</p>${timeline(career)}<h3>Education</h3>${timeline(education)}`,
    study: () => `<p class="kicker">The small frame</p><h2>Education</h2>${timeline(education)}<p><a href="#career">See the whole career →</a></p>`,
    contact: () => `<p class="kicker">Pull up a chair</p><h2>Say hello</h2>${hello()}`,
  }
  return views[id]?.() ?? ''
}

export function countryHTML(name) {
  const v = travel.visited.find((c) => c.name === name)
  if (!name) return ''
  return `<div class="country"><strong>${name}</strong><span>${v ? v.note : ''}</span></div>`
}

export const extraCards = () =>
  extras
    .map((e) => `<a class="card" href="${e.url}" target="_blank" rel="noopener">${e.shot ? `<img src="${e.shot}" alt="" loading="lazy">` : `<span class="blank">${e.title}</span>`}<strong>${e.title} ↗</strong><span>${e.tag}</span></a>`)
    .join('')

export function plainHTML() {
  return `
  <header class="plain-head"><a href="#plain" class="brand">${profile.name}</a><a class="cta ghost" href="#">Back to the room</a></header>
  <main>
    <section class="hero">${aboutHTML()}</section>
    <section><h2>Projects</h2>${projects
      .map((p) => `<article>${p.icon ? `<img class="mark" src="${p.icon}" alt="">` : ''}<p class="kicker">${p.tag}</p><h3>${p.title}</h3><p>${p.blurb}</p>${proof(p)}${stack(p)}${p.shot ? `<img class="shot" src="${p.shot}" alt="${p.title}" loading="lazy">` : ''}${legendHTML()}<div class="scroll">${schematicSVG(p)}</div>${stepsHTML(p)}<p class="built">${p.built}</p>${actions(p, true)}</article>`)
      .join('')}</section>
    <section><h2>More builds</h2><div class="cards">${extraCards()}</div></section>
    <section><h2>Career in detail</h2>${timeline(career)}</section>
    <section><h2>Photography</h2>${photoGrid()}</section>
  </main>`
}
