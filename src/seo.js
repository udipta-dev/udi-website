// Search, answer and AI engines: real HTML for every page, structured data, sitemap and robots.
// Runs at build time (scripts/pages.mjs). Most AI crawlers do not run JavaScript.
import { profile, projects, career, education, talks, travel, work } from './content.js'
import { plainHTML, proof, stack, actions } from './ui.js'
import { aboutHTML } from './about.js'
import { careerHTML } from './work.js'
import { galleryHTML, photos } from './gallery.js'
import { schematicSVG, stepsHTML, legendHTML, aiSummary } from './schematic.js'

export const SITE = 'https://udipta.com'
export const INDEXNOW_KEY = '7f3a9c1e5b8d42f6a0c4e2917bd58a63'

export const SLUGS = {
  bigstar: 'nk-bigstar',
  jobs: 'is-my-job-screwed',
  days: '18-days-kurukshetra',
  mind: 'mind-decoded',
  chain: 'on-chain-build',
  btc: 'btc-indicators',
  rank: 'rank-radar',
  nexus: 'project-nexus',
}

const PERSON = `${SITE}/#person`
const attr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
const path = (p) => `/projects/${SLUGS[p.id]}/`

// Two sentences in the third person, for answer engines to quote as they stand.
const BIO = `${profile.name} is based in ${profile.place}, takes AI into enterprises and builds AI products. Udipta is an Expert Solution Consultant at Adobe, working on Experience Platform, agentic AI and Firefly, and a co-founder of the streaming platform NK BigStar.`

const person = {
  '@type': 'Person',
  '@id': PERSON,
  name: profile.name,
  url: `${SITE}/`,
  image: `${SITE}/me.jpg`,
  description: BIO,
  subjectOf: talks.filter((t) => t.url?.includes('Udipta_Basumatari')).map((t) => ({ '@type': 'WebPage', name: `${t.event}: ${t.title}`, url: t.url })),
  jobTitle: 'Expert Solution Consultant',
  worksFor: { '@type': 'Organization', name: 'Adobe' },
  homeLocation: { '@type': 'Place', name: 'Singapore' },
  alumniOf: education.map((e) => ({ '@type': 'CollegeOrUniversity', name: e.org.split(',')[0] })),
  knowsAbout: ['Artificial intelligence', 'AI agents', 'Agentic AI', 'Generative AI', 'Adobe Experience Platform', 'Adobe Firefly', 'Adobe CX Enterprise Coworker', 'AI product distribution', 'Marketing technology', 'Customer data platforms', 'Solution consulting'],
  sameAs: ['https://www.linkedin.com/in/udiptab', 'https://www.instagram.com/thelandloper_', 'https://github.com/udipta-dev', 'https://gitnation.com/person/udipta_basumatari'],
}

const crumbs = (items) => ({
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + url })),
})

const graph = (...nodes) => ({ '@context': 'https://schema.org', '@graph': nodes })

export function head({ url, title, description, image = '/og.jpg', data }) {
  const full = SITE + url
  return `
    <meta name="description" content="${attr(description)}" />
    <link rel="canonical" href="${full}" />
    <meta name="author" content="${profile.name}" />
    <meta property="og:type" content="${url === '/' || url === '/about/' ? 'profile' : 'article'}" />
    <meta property="og:site_name" content="${profile.name}" />
    <meta property="og:title" content="${attr(title)}" />
    <meta property="og:description" content="${attr(description)}" />
    <meta property="og:url" content="${full}" />
    <meta property="og:image" content="${SITE}${image}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${attr(title)}" />
    <meta name="twitter:description" content="${attr(description)}" />
    <meta name="twitter:image" content="${SITE}${image}" />
    <script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`
}

const nav = `<header class="plain-head"><a href="/" class="brand">${profile.name}</a>
  <nav class="site-nav"><a href="/about/">About</a><a href="/career/">Career</a><a href="/projects/">Projects</a><a href="/talks/">Talks</a><a href="/photos/">Photos</a><a class="cta ghost" href="/">Enter the 3D room</a></nav></header>`

const footer = `<footer class="site-foot"><p>${profile.name} · ${profile.place} · <a href="mailto:${profile.email}">${profile.email}</a> · ${profile.links.map((l) => `<a href="${l.url}" rel="me">${l.label}</a>`).join(' · ')} · <a href="https://github.com/udipta-dev" rel="me">GitHub</a></p></footer>`

// Plain questions and plain answers, for answer engines and for people in a hurry.
const names = (list) => list.map((p) => p.title).join(', ')
export const faq = [
  ['Who is Udipta Basumatari?', BIO],
  ['What does Udipta Basumatari do at work?', `${profile.name} is an Expert Solution Consultant at Adobe in Singapore, helping enterprises put AI to work: Experience Platform, agentic AI with CX Enterprise Coworker, and generative AI with Firefly, from discovery through to activation.`],
  ['What has Udipta Basumatari built?', `Key work: ${names(projects.filter((p) => p.key))}. Also: ${names(projects.filter((p) => !p.key && p.id !== 'chain'))}.`],
  ['What does Udipta Basumatari do with AI?', 'Builds products with AI inside them, directs teams of AI coding agents to ship them, and helps enterprises adopt AI products through Adobe.'],
  ['Where has Udipta Basumatari spoken?', talks.map((t) => `${t.event}${t.year ? ` (${t.year})` : ''}`).join('; ') + '.'],
  ['Which AI systems has Udipta Basumatari worked with?', career.filter((c) => c.ai).map((c) => `${c.org} (${c.when}): ${c.ai}`).join('. ') + '.'],
  ['Which countries has Udipta Basumatari visited?', `${travel.total} countries travelled, and resident of ${travel.resident}. Travelled: ${travel.visited.filter((v) => !v.pinOnly).map((v) => v.name).sort().join(', ')}.`],
  ['How can I get in touch?', `By email at ${profile.email}, or through LinkedIn at linkedin.com/in/udiptab. Photographs are on Instagram as @thelandloper_.`],
]
const faqHTML = `<section><h2>Questions and answers</h2>${faq.map(([q, a]) => `<h3>${q}</h3><p>${a}</p>`).join('')}</section>`

const projectCard = (p) => `<article><h2><a href="${path(p)}">${p.title}</a></h2><p class="kicker">${p.tag}</p><p>${p.blurb}</p><p>${aiSummary(p)}</p></article>`

const talksHTML = `<ul class="talks">${talks
  .map((t) => `<li><strong>${t.event}${t.year ? ` · ${t.year}` : ''}</strong>${t.title ? `<span>${t.url ? `<a href="${t.url}">${t.title}</a>` : t.title}</span>` : ''}</li>`)
  .join('')}</ul>`

export function pages(today) {
  const profilePage = (url) => ({ '@type': 'ProfilePage', '@id': `${SITE}${url}#page`, url: SITE + url, dateModified: today, mainEntity: { '@id': PERSON } })
  const out = [
    {
      url: '/about/',
      title: `About ${profile.name} | Enterprise AI and AI products`,
      description: `${profile.name}, ${profile.place}: ${profile.line} 16+ years in ad and marketing technology, co-founder of NK BigStar.`,
      data: graph(profilePage('/about/'), person, crumbs([['Home', '/'], ['About', '/about/']])),
      body: `<section class="hero">${aboutHTML()}</section>${faqHTML}`,
    },
    {
      url: '/career/',
      title: `${profile.name} | Career: Adobe and before`,
      description: `${profile.name} is an Expert Solution Consultant at Adobe in Singapore, putting AI to work for enterprises. Earlier: Salesforce, RTB House, Adobe Advertising Cloud.`,
      data: graph(person, crumbs([['Home', '/'], ['Career', '/career/']])),
      body: `<section class="hero">${careerHTML({ heading: 'h1' }).replace('href="#index"', 'href="/projects/"')}</section>`,
    },
    {
      url: '/projects/',
      title: `Projects by ${profile.name} | AI products and agent-built software`,
      description: `${names(projects.filter((p) => p.key))} and more: what ${profile.name} has built, and the AI inside each one.`,
      data: graph(
        { '@type': 'CollectionPage', url: `${SITE}/projects/`, name: 'Projects', about: { '@id': PERSON }, hasPart: projects.map((p) => ({ '@type': 'CreativeWork', name: p.title, url: SITE + path(p) })) },
        person,
        crumbs([['Home', '/'], ['Projects', '/projects/']]),
      ),
      body: `<section class="hero"><h1>Projects</h1><p>What I have built, and the AI inside each one.</p></section><section>${projects.map(projectCard).join('')}</section>`,
    },
    {
      url: '/photos/',
      title: `Photography by ${profile.name} | Frames from the road`,
      description: `Photographs by ${profile.name}: ${photos.slice(0, 6).map((p) => p.caption).join(', ')} and more.`,
      data: graph(
        { '@type': 'ImageGallery', url: `${SITE}/photos/`, name: 'Photography', about: { '@id': PERSON }, hasPart: photos.filter((p) => !p.video).map((p) => ({ '@type': 'ImageObject', contentUrl: `${SITE}/photos/${p.id}.webp`, name: p.caption })) },
        person,
        crumbs([['Home', '/'], ['Photos', '/photos/']]),
      ),
      body: `<section class="hero">${galleryHTML({ heading: 'h1' }).replace('href="#guess"', 'href="/#guess"')}</section>`,
    },
    {
      url: '/talks/',
      title: `${profile.name} | Speaking on AI, data and marketing`,
      description: `Conference talks and panels by ${profile.name}: AI agents, generative AI and marketing technology.`,
      data: graph(person, crumbs([['Home', '/'], ['Talks', '/talks/']])),
      body: `<section class="hero"><h1>Talks</h1><p>AI agents, generative AI and marketing technology.</p></section><section>${talksHTML}</section>`,
    },
  ]
  for (const p of projects) {
    out.push({
      url: path(p),
      title: `${p.title}: ${p.tag} | ${profile.name}`,
      description: p.blurb.length > 158 ? `${p.blurb.slice(0, 155).replace(/\s+\S*$/, '')}…` : p.blurb,
      image: p.shot || '/og.jpg',
      data: graph(
        { '@type': 'CreativeWork', name: p.title, headline: p.tag, description: p.blurb, url: SITE + path(p), ...(p.link ? { sameAs: p.link.url } : {}), creator: { '@id': PERSON }, keywords: p.stack.join(', ') },
        person,
        crumbs([['Home', '/'], ['Projects', '/projects/'], [p.title, path(p)]]),
      ),
      body: `<section class="hero">${p.icon ? `<img class="mark" src="${p.icon}" alt="${p.title} logo">` : ''}<p class="kicker">${p.tag}</p><h1>${p.title}</h1><p>${p.blurb}</p>${proof(p)}${actions(p, true)}</section>
        ${p.shot ? `<section><img class="shot" src="${p.shot}" alt="Screenshot of ${p.title}" width="1280" height="800" loading="lazy"></section>` : ''}
        <section><h2>The AI in it</h2>${stack(p)}<p class="built">${p.built}</p></section>
        <section><h2>How it is built</h2>${legendHTML()}<div class="scroll">${schematicSVG(p)}</div>${stepsHTML(p)}<p><a href="/#screen-${p.id}">See it in the 3D room →</a></p></section>`,
    })
  }
  return out
}

export function staticPage(page, css) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>${attr(page.title)}</title>
    <meta name="theme-color" content="#0a0c14" />
    <link rel="icon" href="/favicon.png?v=3" type="image/png" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png?v=2" />
    <link rel="stylesheet" href="${css}" />${head(page)}
  </head>
  <body class="plain">
    <div id="plain">${nav}<main>${page.body}</main>${footer}</div>
  </body>
</html>
`
}

export const home = (today) => {
  const meta = {
    url: '/',
    title: `${profile.name} | Enterprise AI and AI products, Singapore`,
    description: `${profile.name} takes AI into enterprises and builds AI products. Singapore. NK BigStar, Is My Job Screwed?, 18 Days and Mind Decoded.`,
    data: graph(
      { '@type': 'WebSite', '@id': `${SITE}/#website`, url: `${SITE}/`, name: profile.name, publisher: { '@id': PERSON } },
      { '@type': 'ProfilePage', '@id': `${SITE}/#page`, url: `${SITE}/`, dateModified: today, mainEntity: { '@id': PERSON } },
      person,
      // what exists out in the world, tied to the same person
      ...projects.filter((p) => p.link).map((p) => ({ '@type': 'CreativeWork', name: p.title, url: SITE + path(p), sameAs: p.link.url, creator: { '@id': PERSON } })),
    ),
  }
  const links =`<nav class="site-nav"><a href="/about/">About</a> · <a href="/career/">Career</a> · <a href="/projects/">Projects</a> · <a href="/talks/">Talks</a> · <a href="/photos/">Photos</a> · ${projects.map((p) => `<a href="${path(p)}">${p.title}</a>`).join(' · ')}</nav>`
  return { meta, body: plainHTML().replace(/<\/main>\s*$/, () => `${faqHTML}<section>${links}</section></main>`) }
}

export const sitemap = (urls, today) =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${SITE}${u}</loc><lastmod>${today}</lastmod></url>`).join('\n')}\n</urlset>\n`

// Every crawler is welcome, including the AI ones; being quoted is the point of a personal site.
const BOTS = ['Googlebot', 'Bingbot', 'Applebot', 'Google-Extended', 'Applebot-Extended', 'OAI-SearchBot', 'ChatGPT-User', 'GPTBot', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User', 'DuckAssistBot', 'meta-externalagent', 'CCBot']
export const robots = () =>
  `User-agent: *\nContent-Signal: search=yes, ai-input=yes, ai-train=yes\nAllow: /\n\n${BOTS.map((b) => `User-agent: ${b}`).join('\n')}\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`

export const llms = () => `# ${profile.name}

> ${BIO}

${profile.line} ${profile.intro}

## Pages
- [About](${SITE}/about/): background, career, talks, questions and answers
- [Career](${SITE}/career/): ${work.intro}
- [Projects](${SITE}/projects/): every build and the AI inside it
- [Talks](${SITE}/talks/): conference talks and panels
- [Photos](${SITE}/photos/): travel photography

## Projects
${projects.map((p) => `- [${p.title}](${SITE}${path(p)}): ${p.tag}. ${p.stack.join('; ')}.`).join('\n')}

## Career
${career.map((c) => `- ${c.when}: ${c.role}, ${c.org}${c.ai ? ` (${c.ai})` : ''}`).join('\n')}

## Facts
- Based in ${profile.place}
- ${travel.total} countries travelled, resident of ${travel.resident}
- Contact: ${profile.email}, ${profile.links[0].url}
`

export const notFound = (css) =>
  staticPage(
    { url: '/404', title: `Page not found | ${profile.name}`, description: 'That page is not here.', data: graph(person), body: '<section class="hero"><h1>That page is not here.</h1><p><a class="cta" href="/">Back to the room</a></p></section>' },
    css,
  ).replace('<link rel="canonical"', '<meta name="robots" content="noindex" />\n    <link rel="canonical"')
