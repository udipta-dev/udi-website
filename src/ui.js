// HTML side of the site: panel content and the plain version, both fed by content.js.
import { profile, projects, writing, career, talks, travel } from './content.js'
import { schematicSVG } from './schematic.js'

export const project = (id) => projects.find((p) => p.id === id)

const link = (l) => (l ? `<a class="cta" href="${l.url}" target="_blank" rel="noopener">${l.label} ↗</a>` : '')
const facts = (list) => `<ul class="facts">${list.map((f) => `<li>${f}</li>`).join('')}</ul>`

const projectList = () =>
  `<div class="list">${projects
    .map((p) => `<a href="#${p.id}"><strong>${p.title}</strong><span>${p.tag}</span></a>`)
    .join('')}</div>`

const timeline = () =>
  `<ol class="timeline">${career
    .map((c) => `<li><time>${c.when}</time><strong>${c.role}</strong><em>${c.org}</em><p>${c.note}</p></li>`)
    .join('')}</ol>`

const talkList = () =>
  `<ul class="talks">${talks
    .map((t) => {
      const name = `${t.event}${t.year ? ` · ${t.year}` : ''}`
      return `<li><strong>${name}</strong>${t.title ? `<a href="${t.url}" target="_blank" rel="noopener">${t.title} ↗</a>` : ''}</li>`
    })
    .join('')}</ul>`

const countryList = () =>
  `<ul class="countries">${travel.visited
    .map((v) => `<li><button data-country="${v.name}"><strong>${v.name}</strong><span>${v.note}</span></button></li>`)
    .join('')}</ul><p class="todo">${travel.total - travel.visited.length} more countries waiting to be added.</p>`

const photoGrid = () =>
  `<div class="photos">${Array.from({ length: 6 }, () => '<div></div>').join('')}</div><p class="todo">Your best shots go here.</p>`

export function panelHTML(id) {
  const p = project(id)
  if (p) {
    const i = projects.indexOf(p)
    const prev = projects[(i + projects.length - 1) % projects.length]
    const next = projects[(i + 1) % projects.length]
    return `<p class="kicker">${p.tag}</p><h2>${p.title}</h2><p>${p.blurb}</p>${facts(p.facts)}${link(p.link)}
      <p class="todo">Recordings and the hard problem behind this build: coming.</p>
      <nav class="pager"><a href="#${prev.id}">← ${prev.title}</a><a href="#${next.id}">${next.title} →</a></nav>`
  }
  const views = {
    index: () => `<p class="kicker">On the main screen</p><h2>Projects</h2><p>Open one and watch its architecture draw itself on the window.</p>${projectList()}`,
    blueprints: () => `<p class="kicker">On the window</p><h2>Blueprints</h2><p>Every system here, drawn from how it is actually built.</p>${projectList()}`,
    writing: () => `<p class="kicker">Writing</p><h2>${writing.title}</h2><p>${writing.blurb}</p>${link(writing.link)}`,
    travel: () => `<p class="kicker">The globe</p><h2>${travel.total} countries</h2><p>Drag to spin it. Tap a lit country.</p><div id="country" aria-live="polite"></div>${countryList()}`,
    photos: () => `<p class="kicker">The camera shelf</p><h2>Photography</h2>${photoGrid()}`,
    talks: () => `<p class="kicker">On stage</p><h2>Talks</h2>${talkList()}`,
    career: () => `<p class="kicker">The framed prints</p><h2>The long way here</h2><p>${profile.intro}</p>${timeline()}`,
  }
  return views[id]?.() ?? ''
}

export function countryHTML(name) {
  const v = travel.visited.find((c) => c.name === name)
  if (!name) return ''
  return `<div class="country"><strong>${name}</strong><span>${v ? v.note : 'Not on the list yet'}</span>${v ? '<p class="todo">Photos from here: coming.</p>' : ''}</div>`
}

export function plainHTML() {
  return `
  <header class="plain-head"><a href="#plain" class="brand">${profile.name}</a><a class="cta ghost" href="#">Back to the room</a></header>
  <main>
    <section class="hero"><p class="kicker">${profile.place}</p><h1>${profile.line}</h1><p>${profile.intro}</p>
      <p>${profile.links.map(link).join(' ')}</p></section>
    <section><h2>Projects</h2>${projects
      .map((p) => `<article><p class="kicker">${p.tag}</p><h3>${p.title}</h3><p>${p.blurb}</p>${facts(p.facts)}<div class="scroll">${schematicSVG(p)}</div>${link(p.link)}</article>`)
      .join('')}</section>
    <section><h2>${writing.title}</h2><p>${writing.blurb}</p>${link(writing.link)}</section>
    <section><h2>Career</h2>${timeline()}</section>
    <section><h2>Talks</h2>${talkList()}</section>
    <section><h2>${travel.total} countries</h2><p>${travel.visited.map((v) => v.name).join(', ')}, and ${travel.total - travel.visited.length} more to be added.</p></section>
    <section><h2>Photography</h2>${photoGrid()}</section>
  </main>`
}
