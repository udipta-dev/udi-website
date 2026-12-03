// HTML side of the site: panel content and the plain version, both fed by content.js.
import { profile, projects, writing, career, education, talks, travel, extras } from './content.js'
import { schematicSVG, stepsHTML, legendHTML, aiSummary } from './schematic.js'

export const project = (id) => projects.find((p) => p.id === id)

export const link = (l) => (l ? `<a class="cta" href="${l.url}" target="_blank" rel="noopener">${l.label} ↗</a>` : '')
export const facts = (list) => `<ul class="facts">${list.map((f) => `<li>${f}</li>`).join('')}</ul>`
const chip = (p) => `<p class="ai-chip${p.nodes.some((n) => n.k === 'ai' || n.k === 'agent') ? ' on' : ''}">${aiSummary(p)}</p>`

const projectList = () =>
  `<div class="list">${projects
    .map((p) => `<a href="#${p.id}"><strong>${p.title}</strong><span>${p.tag}</span><em>${aiSummary(p)}</em></a>`)
    .join('')}</div>`

const timeline = (list) =>
  `<ol class="timeline">${list
    .map((c) => `<li><time>${c.when}</time><strong>${c.role}</strong><em>${c.org}</em>${c.note ? `<p>${c.note}</p>` : ''}</li>`)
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

const hello = () => `<p>Building something with AI, or trying to get it into the market? Say hello.</p><p class="links">${profile.links.map(link).join(' ')}</p>`

export function panelHTML(id) {
  const p = project(id)
  if (p) {
    const i = projects.indexOf(p)
    const prev = projects[(i + projects.length - 1) % projects.length]
    const next = projects[(i + 1) % projects.length]
    return `<p class="kicker">${p.tag}</p><h2>${p.title}</h2><p>${p.blurb}</p>${facts(p.facts)}
      <p class="links"><a class="cta" href="#screen-${p.id}">View on the big screen</a>${p.link ? ` <a class="cta ghost" href="${p.link.url}" target="_blank" rel="noopener">${p.link.label} ↗</a>` : ''}</p>
      <h3>How it is built</h3>${chip(p)}${legendHTML(p)}${stepsHTML(p)}<p class="built">${p.built}</p>
      <nav class="pager"><a href="#${prev.id}">← ${prev.title}</a><a href="#${next.id}">${next.title} →</a></nav>`
  }
  const views = {
    blueprints: () => `<p class="kicker">On the window</p><h2>Architecture</h2><p>How each product is built, drawn from its real code. Glowing boxes are where AI models and AI agents do the work. Pick one.</p>${projectList()}`,
    writing: () => `<p class="kicker">Writing</p><h2>${writing.title}</h2><p>${writing.blurb}</p>${link(writing.link)}`,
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
  return `<div class="country"><strong>${name}</strong><span>${v ? v.note : 'Not on the list yet'}</span>${v ? '<p class="todo">Photos from here: coming.</p>' : ''}</div>`
}

export const extraCards = () =>
  extras
    .map((e) => `<a class="card" href="${e.url}" target="_blank" rel="noopener">${e.shot ? `<img src="${e.shot}" alt="" loading="lazy">` : `<span class="blank">${e.title}</span>`}<strong>${e.title} ↗</strong><span>${e.tag}</span></a>`)
    .join('')

export function plainHTML() {
  return `
  <header class="plain-head"><a href="#plain" class="brand">${profile.name}</a><a class="cta ghost" href="#">Back to the room</a></header>
  <main>
    <section class="hero"><p class="kicker">${profile.place}</p><h1>${profile.line}</h1><p>${profile.intro}</p>
      <p>${profile.links.map(link).join(' ')}</p></section>
    <section><h2>Projects</h2>${projects
      .map((p) => `<article><p class="kicker">${p.tag}</p><h3>${p.title}</h3><p>${p.blurb}</p>${facts(p.facts)}${chip(p)}${p.shot ? `<img class="shot" src="${p.shot}" alt="${p.title}" loading="lazy">` : ''}${legendHTML(p)}<div class="scroll">${schematicSVG(p)}</div>${stepsHTML(p)}<p class="built">${p.built}</p>${link(p.link)}</article>`)
      .join('')}</section>
    <section><h2>More builds</h2><div class="cards">${extraCards()}</div></section>
    <section><h2>${writing.title}</h2><p>${writing.blurb}</p>${link(writing.link)}</section>
    <section><h2>Career</h2>${timeline(career)}<h3>Education</h3>${timeline(education)}</section>
    <section><h2>Talks</h2>${talkList()}</section>
    <section><h2>${travel.total} countries</h2><p>${travel.visited.map((v) => v.name).join(', ')}, and ${travel.total - travel.visited.length} more to be added.</p></section>
    <section><h2>Photography</h2>${photoGrid()}</section>
  </main>`
}
