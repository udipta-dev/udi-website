// Single source for both the 3D room and the plain site.
// Schematic nodes sit on a 4 column (c) x 3 row (r) grid.

export const profile = {
  name: 'Udipta Basumatari',
  line: 'I build AI products end to end, then explain how they work.',
  place: 'Singapore',
  intro:
    '16+ years across platform, agency and advertiser roles in ad and marketing technology. Today an Expert Solution Consultant at Adobe, co-founder of the streaming platform NK BigStar, and a builder of AI products after hours.',
  links: [
    { label: 'LinkedIn', url: 'https://www.linkedin.com/in/udiptab' },
    { label: 'Mispriced', url: 'https://mispriced.fyi' },
  ],
}

const n = (id, c, r, t, s) => ({ id, c, r, t, s })

export const projects = [
  {
    id: 'jobs',
    object: 'The exposure gauge',
    title: 'Is My Job Screwed?',
    tag: 'AI job-exposure scorer',
    blurb:
      'Tell it your role and it scores how exposed you are to AI, with a replacement curve grounded in research. It went viral.',
    facts: ['50K+ users', '4 languages', 'Research-grounded scoring'],
    link: { label: 'ismyjobscrewed.com', url: 'https://www.ismyjobscrewed.com' },
    nodes: [
      n('in', 0, 1, 'Your role', 'industry and years'),
      n('match', 1, 0, 'Role matching', 'O*NET titles, pivots'),
      n('rag', 1, 2, 'Research retrieval', 'industry-matched'),
      n('llm', 2, 1, 'LLM scorer', 'replacement curve'),
      n('i18n', 3, 0, 'Translation', '4 languages'),
      n('share', 3, 2, 'Cache and share', 'result cards'),
    ],
    edges: [['in', 'match'], ['in', 'rag'], ['match', 'llm'], ['rag', 'llm'], ['llm', 'i18n'], ['llm', 'share']],
  },
  {
    id: 'days',
    object: 'The card deck',
    title: '18 Days: Kurukshetra',
    tag: 'Mahabharata strategy card game',
    blurb:
      'A browser card battler built on the Mahabharata. One pure rules engine drives the player, the AI opponent and the tests, so they can never disagree.',
    facts: ['Playable now', 'Installable on phones', 'New and growing'],
    link: { label: 'play18days.com', url: 'https://play18days.com' },
    nodes: [
      n('cards', 0, 0, 'Card content', 'behaviour as data'),
      n('ai', 0, 2, 'AI opponent', 'runs in a worker'),
      n('engine', 1, 1, 'Rules engine', 'one pure reducer'),
      n('log', 2, 0, 'Event log', 'append only'),
      n('ui', 3, 0, 'Interface', 'visuals and sound'),
      n('api', 2, 2, 'Cloud API', 'accounts, matches'),
      n('db', 3, 2, 'Database', 'Cloudflare D1'),
    ],
    edges: [['cards', 'engine'], ['ai', 'engine'], ['engine', 'log'], ['log', 'ui'], ['engine', 'api'], ['api', 'db']],
  },
  {
    id: 'bigstar',
    object: 'The main screen',
    title: 'NK BigStar',
    tag: 'Streaming platform, co-founder',
    blurb:
      'A streaming platform that takes Assamese and Northeast Indian stories to a global audience. I am a co-founder, and built its marketing technology stack and personalisation graph from the ground up.',
    facts: ['100K+ downloads on Android', 'Also on iOS', 'Co-founder'],
    link: { label: 'NK BigStar on Google Play', url: 'https://play.google.com/store/apps/details?id=com.nkbigstar.app' },
    nodes: [
      n('lib', 0, 1, 'Regional library', 'films and series'),
      n('app', 1, 1, 'Streaming app', 'Android and iOS'),
      n('graph', 2, 0, 'Personal graph', 'viewer profiles'),
      n('loop', 2, 2, 'Conversion loop', 'registrations'),
      n('mail', 3, 1, 'Email', 'follow up'),
      n('ads', 3, 2, 'Meta ads', 'reactivation'),
    ],
    edges: [['lib', 'app'], ['app', 'graph'], ['app', 'loop'], ['loop', 'mail'], ['loop', 'ads']],
  },
  {
    id: 'chain',
    object: 'The sealed cube',
    title: 'Off the record',
    tag: 'On-chain build and token launch',
    blurb:
      'This one stays unnamed. A blockchain application with wallets that need no setup, a vault contract on a layer 2, and its own AI pipeline. Alongside it, a token launch.',
    facts: ['Token launch of about $3M market cap', 'Smart contracts', 'Custodial wallets'],
    link: null,
    nodes: [
      n('auth', 0, 0, 'Social sign-in', 'no wallet setup'),
      n('wallet', 1, 0, 'Custodial wallet', 'encrypted keys'),
      n('vault', 2, 0, 'Vault contract', 'layer 2, stablecoin'),
      n('watch', 3, 0, 'Chain watchers', 'deposits, solvency'),
      n('llm', 1, 2, 'AI pipeline', 'provider fallback'),
      n('ledger', 2, 2, 'Ledger', 'Postgres'),
    ],
    edges: [['auth', 'wallet'], ['wallet', 'vault'], ['vault', 'watch'], ['vault', 'ledger'], ['llm', 'ledger'], ['ledger', 'watch']],
  },
  {
    id: 'btc',
    object: 'The side screen',
    title: 'BTC Indicators',
    tag: 'Bitcoin cycle signals',
    blurb: 'On-chain macro cycle signals for Bitcoin, recomputed every day and free to read.',
    facts: ['Updated daily', 'On-chain data', 'Free'],
    link: { label: 'btcindicators.xyz', url: 'https://www.btcindicators.xyz' },
    nodes: [
      n('cm', 0, 1, 'CoinMetrics', 'on-chain data'),
      n('worker', 1, 1, 'Python worker', 'runs daily'),
      n('ind', 2, 0, 'Indicators', 'MVRV, NUPL, Mayer'),
      n('og', 2, 2, 'Share images', 'one per signal'),
      n('api', 3, 0, 'JSON API', 'Flask'),
      n('web', 3, 2, 'Charts', 'Next.js'),
    ],
    edges: [['cm', 'worker'], ['worker', 'ind'], ['worker', 'og'], ['ind', 'api'], ['api', 'web']],
  },
  {
    id: 'rank',
    object: 'The side screen',
    title: 'rank-radar',
    tag: 'Crypto rank and attention tracker',
    blurb: 'Tracks how hundreds of crypto assets move through the rankings, with multi-year history and trending attention.',
    facts: ['Refreshes every 30 minutes', 'Hundreds of assets', 'Multi-year history'],
    link: { label: 'rank-radar', url: 'https://rank-radar-alpha.vercel.app' },
    nodes: [
      n('hist', 0, 0, 'Rank history', 'snapshots'),
      n('mkt', 0, 1, 'Market data', 'scheduled pulls'),
      n('trend', 0, 2, 'Trending', 'every 30 minutes'),
      n('py', 1, 1, 'Analysis', 'Python'),
      n('json', 2, 1, 'JSON in repo', 'no database'),
      n('cron', 2, 2, 'Schedules', 'GitHub Actions'),
      n('web', 3, 1, 'Site', 'Next.js'),
    ],
    edges: [['hist', 'py'], ['mkt', 'py'], ['trend', 'py'], ['py', 'json'], ['cron', 'json'], ['json', 'web']],
  },
  {
    id: 'mind',
    object: 'The film machine',
    title: 'Mind Decoded',
    tag: 'Deterministic video generator',
    blurb:
      'Explainer videos where every frame is code. Same input, same frame, every time, so an agent can write a scene, check it and fix it without guessing.',
    facts: ['Every frame drawn in code', 'My own voice', 'Wide and vertical from one source'],
    link: null,
    nodes: [
      n('script', 0, 0, 'Script', 'facts checked'),
      n('voice', 0, 2, 'Voice', 'recorded by me'),
      n('scene', 1, 0, '3D scene', 'three.js code'),
      n('cap', 1, 2, 'Caption timing', 'Whisper'),
      n('render', 2, 1, 'Frame renderer', 'headless browser'),
      n('gate', 3, 0, 'Quality gates', 'framing, overlaps'),
      n('out', 3, 2, 'FFmpeg', '16:9 and 9:16'),
    ],
    edges: [['script', 'scene'], ['voice', 'cap'], ['scene', 'render'], ['cap', 'render'], ['render', 'gate'], ['render', 'out']],
  },
  {
    id: 'nexus',
    object: 'The node sculpture',
    title: 'Project Nexus',
    tag: 'Ontology-first knowledge graph',
    blurb:
      'Hybrid retrieval over a knowledge graph: vector, graph and keyword search, confidence that decays with time, citations back to sources and contradiction detection.',
    facts: ['Hybrid retrieval', 'Cited answers', 'Bring your own model'],
    link: null,
    nodes: [
      n('src', 0, 0, 'Sources', 'documents'),
      n('ext', 1, 0, 'Extraction', 'LLM and ontology'),
      n('graph', 2, 0, 'Knowledge graph', 'confidence, decay'),
      n('q', 0, 2, 'Question', 'plain language'),
      n('agent', 1, 2, 'Query agent', 'expands it'),
      n('idx', 2, 2, 'Hybrid search', 'vector and keyword'),
      n('ans', 3, 1, 'Cited answer', 'streamed'),
    ],
    edges: [['src', 'ext'], ['ext', 'graph'], ['graph', 'idx'], ['q', 'agent'], ['agent', 'idx'], ['idx', 'ans'], ['graph', 'ans']],
  },
]

export const writing = {
  title: 'Mispriced',
  blurb: 'Tech analysis at the intersection of AI, data and crypto, looking for what the market got wrong.',
  link: { label: 'mispriced.fyi', url: 'https://mispriced.fyi' },
}

export const career = [
  { when: '2026 to now', role: 'Expert Solution Consultant', org: 'Adobe', note: 'Experience Platform and GenStudio. Enterprise solution design.' },
  { when: '2025 to 2026', role: 'Senior Specialist, Firefly Enterprise', org: 'Adobe', note: 'Generative AI creative automation. 103% of annual quota.' },
  { when: '2024 to 2025', role: 'Chief Marketing Officer', org: 'Thravos.io', note: 'Generative AI workflows, 86,000+ community members.' },
  { when: '2024', role: 'Chief Marketing Officer', org: 'Bowled.io', note: 'Unified customer profiles for 500K monthly active users.' },
  { when: '2021 to 2024', role: 'Data Cloud Sales Specialist', org: 'Salesforce', note: 'Top 10 in APAC for AI and Data Cloud.' },
  { when: '2020 to 2021', role: 'Head of Sales, SEA', org: 'RTB House', note: 'Deep-learning performance marketing.' },
  { when: 'Since 2019', role: 'Co-founder', org: 'NK BigStar', note: 'Regional streaming platform, 100K+ downloads on Android. Built its marketing tech stack and personalisation graph.' },
  { when: '2014 to 2019', role: 'Head of Advertising Cloud, SEA', org: 'Adobe', note: 'Machine-learning ad platform. Team of 12, clients from 3 to 42.' },
  { when: '2012 to 2014', role: 'Digital Marketing Specialist', org: 'MediaCom', note: 'Close to 15 brands.' },
  { when: '2009 to 2012', role: 'Earlier roles', org: 'Rakuten LinkShare, Aspire Systems', note: 'London and India.' },
]

export const talks = [
  { event: 'Geekle AI Transformation Summit', year: '2025' },
  { event: 'Conf42 Machine Learning', year: '2025', title: 'ML and GenAI for Vibe Marketing', url: 'https://conf42.com/Machine_Learning_2025_Udipta_Basumatari_vibe_marketing_genai' },
  { event: 'GitNation', year: '2024', title: 'Navigating the GenAI Revolution', url: 'https://gitnation.com/contents/navigating-the-genai-revolution-5-strategies-for-safe-and-effective-marketing' },
  { event: 'Magnolia APAC Partner Summit', year: '2023' },
  { event: 'IAB SEA and India', year: '2021' },
  { event: 'Adobe CXO briefings', year: '' },
]

// Only the three places the CV proves. Add the rest here: name must match the map data.
export const travel = {
  total: 66,
  visited: [
    { name: 'Singapore', lat: 1.35, lon: 103.82, note: 'Home' },
    { name: 'India', lat: 22.0, lon: 79.0, note: 'Computer science, Madras' },
    { name: 'United Kingdom', lat: 52.5, lon: -1.5, note: 'Studied and worked in London' },
  ],
}

// Top navigation and hotspot labels.
export const spots = [
  { id: 'index', label: 'Projects', object: 'Main screen' },
  { id: 'blueprints', label: 'Blueprints', object: 'The window' },
  { id: 'jobs', label: 'Is My Job Screwed?', object: 'Exposure gauge' },
  { id: 'days', label: '18 Days', object: 'Card deck' },
  { id: 'btc', label: 'BTC Indicators and rank-radar', object: 'Side screen' },
  { id: 'chain', label: 'Off the record', object: 'Sealed cube' },
  { id: 'nexus', label: 'Project Nexus', object: 'Node sculpture' },
  { id: 'mind', label: 'Mind Decoded', object: 'Film machine' },
  { id: 'writing', label: 'Mispriced', object: 'Broadsheet' },
  { id: 'travel', label: '66 countries', object: 'Globe' },
  { id: 'photos', label: 'Photography', object: 'Camera' },
  { id: 'talks', label: 'Talks', object: 'Microphone' },
  { id: 'career', label: 'Career', object: 'Framed timeline' },
  { id: 'plain', label: 'Lights on: plain site', object: 'Light switch' },
]
