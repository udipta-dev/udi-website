// The one page about the person. Used on the middle screen and at the top of the plain site.
import './about.css'
import { profile, projects, career, education, talks, travel } from './content.js'
import { talkDetail, mailButton } from './ui.js'

const stats = [
  { n: 16, after: '+', label: 'years in ad and marketing technology' },
  { n: 50, after: 'K+', label: 'users on Is My Job Screwed?' },
  { n: 100, after: 'K+', label: 'Android downloads for NK BigStar' },
  { n: 2000, after: '+', label: 'commits co-written with AI agents' },
]

const sides = [
  {
    verb: 'Build',
    line: 'Products with AI inside, and AI agents building alongside me.',
    items: ['AI job-exposure scoring', 'A game shipped by three AI agent systems', 'Mind Decoded, an agent-run video studio', 'Market intelligence on autopilot', 'On-chain products with agent access'],
  },
  {
    verb: 'Distribute',
    line: 'Getting AI into the market, from enterprise rooms to consumer apps.',
    items: ['Agentic AI and Experience Platform at Adobe', 'Generative AI with Firefly for enterprises', 'Top 10 in APAC for AI and Data Cloud at Salesforce', 'Ad platform grown from 3 to 42 clients', 'Streaming app growth at NK BigStar'],
  },
]

const companies = ['Adobe', 'Salesforce', 'RTB House', 'NK BigStar', 'Thravos', 'Bowled', 'MediaCom', 'Rakuten']

export function aboutHTML() {
  const names = companies.map((c) => `<span>${c}</span>`).join('')
  return `
  <article class="about">
    <header class="ab-hero">
      <div class="ab-photo"><img src="/me.jpg" alt="Portrait of ${profile.name}" width="800" height="800"></div>
      <div>
        <p class="kicker">About me · ${profile.place}</p>
        <h2>${profile.name}</h2>
        <p class="ab-line">${profile.line}</p>
        <p>${profile.intro}</p>
        <p class="links">${mailButton()} ${profile.links.map((l) => `<a class="cta" href="${l.url}" target="_blank" rel="noopener">${l.label} ↗</a>`).join(' ')}</p>
      </div>
    </header>

    <ul class="ab-stats">${stats.map((s) => `<li><b data-count="${s.n}">${s.n}</b><i>${s.after}</i><span>${s.label}</span></li>`).join('')}</ul>

    <div class="ab-marquee" aria-label="Companies I have worked with"><div>${names}${names}</div></div>

    <div class="ab-sides">${sides
      .map((s) => `<section class="${s.verb.toLowerCase()}"><h3>${s.verb}</h3><p>${s.line}</p><ul>${s.items.map((i) => `<li>${i}</li>`).join('')}</ul></section>`)
      .join('')}</div>
    <p class="links"><a class="cta" href="#career">Career: what I do now →</a></p>

    <h3>Key work</h3>
    <div class="ab-key">${projects.filter((p) => p.key).map((p) => `<a href="#screen-${p.id}"><img src="${p.icon}" alt=""><strong>${p.title}</strong><span>${p.proof[0][0]} ${p.proof[0][1]}</span></a>`).join('')}</div>
    <div class="ab-work">${projects.filter((p) => !p.key).map((p) => `<a href="#screen-${p.id}"><strong>${p.title}</strong><span>${p.tag}</span></a>`).join('')}</div>

    <h3>The long way here</h3>
    <ol class="ab-road">${career
      .map((c) => `<li><time>${c.when}</time><strong>${c.org}</strong><span>${c.role}</span>${c.ai ? `<span class="ai">${c.ai}</span>` : ''}</li>`)
      .join('')}</ol>

    <div class="ab-two">
      <section><h3>On stage</h3><ul class="ab-list">${talks
        .map((t) => `<li><strong>${t.event}</strong><span>${[t.year, talkDetail(t)].filter(Boolean).join(' · ')}</span></li>`)
        .join('')}</ul></section>
      <section><h3>Studied</h3><ul class="ab-list">${education.map((e) => `<li><strong>${e.role}</strong><span>${e.org} · ${e.when}</span></li>`).join('')}</ul>
        <h3>Off the clock</h3><p>${travel.total} countries travelled, resident of ${travel.resident}, and a camera that comes along. <a href="#travel">Spin the globe →</a></p></section>
    </div>
  </article>`
}

// The headline numbers count up once the page is on screen.
export function countUp(root) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const items = [...root.querySelectorAll('[data-count]')]
  const start = performance.now()
  const tick = (now) => {
    const k = Math.min(1, (now - start) / 1300)
    for (const el of items) el.textContent = Math.round(el.dataset.count * (1 - Math.pow(1 - k, 3)))
    if (k < 1 && items[0]?.isConnected) requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}
