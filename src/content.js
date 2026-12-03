// Single source for both the 3D room and the plain site.
// Schematic nodes sit on a 4 column (c) x 3 row (r) grid.

export const profile = {
  name: 'Udipta Basumatari',
  line: 'I build AI products, and I get them into the market.',
  place: 'Singapore',
  intro:
    'Two sides of the same job. At Adobe I help distribute AI products to enterprises, as an Expert Solution Consultant for Experience Platform and GenStudio. On my own I build them, end to end. 16+ years in ad and marketing technology, and co-founder of the streaming platform NK BigStar.',
  links: [
    { label: 'LinkedIn', url: 'https://www.linkedin.com/in/udiptab' },
    { label: 'Mispriced', url: 'https://mispriced.fyi' },
  ],
}

// k: what a step really is. Taken from reading each codebase, so nothing is oversold.
export const KINDS = {
  ai: { label: 'AI model', color: '#ffb35c' },
  agent: { label: 'AI agent', color: '#c9a0ff' },
  code: { label: 'Code', color: '#86b8e8' },
  data: { label: 'Data', color: '#6fe4c8' },
  ui: { label: 'People and screens', color: '#eef4ff' },
}

const n = (id, c, r, k, t, s, d) => ({ id, c, r, k, t, s, d })

export const projects = [
  {
    id: 'jobs',
    title: 'Is My Job Screwed?',
    tag: 'AI job-exposure scorer',
    blurb: 'Tell it your role and it scores how exposed you are to AI, with a replacement curve grounded in research. It went viral.',
    facts: ['50K+ users', '4 languages', 'Research-grounded'],
    link: { label: 'ismyjobscrewed.com', url: 'https://www.ismyjobscrewed.com' },
    shot: '/shots/jobs.jpg',
    embed: true,
    built: 'Built end to end with Claude as the coding partner.',
    nodes: [
      n('in', 0, 1, 'ui', 'Your job', 'role, industry', 'You enter your job title, industry and years of experience.'),
      n('rag', 1, 0, 'code', 'Research lookup', 'by industry', 'Excerpts from research reports are picked to match your industry.'),
      n('cache', 1, 2, 'data', 'Saved answers', 'repeat requests', 'A question that has been answered before comes straight back.'),
      n('llm', 2, 1, 'ai', 'AI scoring', 'Claude or Gemini', 'A language model reads the research and writes your exposure assessment.'),
      n('tr', 3, 0, 'ai', 'Translation', '4 languages', 'The model rewrites the result in Chinese or Spanish.'),
      n('piv', 3, 1, 'code', 'Career pivots', 'occupation data', 'Occupation tables suggest roles you could move into.'),
      n('chat', 3, 2, 'ai', 'Follow-up chat', 'Gemini', 'Ask questions about your own result.'),
    ],
    edges: [['in', 'rag'], ['in', 'cache'], ['rag', 'llm'], ['cache', 'llm'], ['llm', 'tr'], ['llm', 'piv'], ['llm', 'chat']],
  },
  {
    id: 'days',
    title: '18 Days: Kurukshetra',
    tag: 'Mahabharata strategy card game',
    blurb: 'A browser card battler built on the Mahabharata. One pure rules engine drives the player, the opponent and the tests, so they can never disagree.',
    facts: ['Playable now', 'Installable on phones', 'New and growing'],
    link: { label: 'play18days.com', url: 'https://play18days.com' },
    shot: '/shots/days.jpg',
    built: 'Built by a team of AI coding agents (Claude, Codex and Antigravity) working in parallel lanes. The in-game opponent uses search, not a language model.',
    nodes: [
      n('dev', 0, 0, 'agent', 'Coding agents', 'Claude, Codex', 'Several AI coding agents build and test the game, each in its own lane.'),
      n('cards', 0, 2, 'data', 'Card content', 'effects as data', 'Every card is described as data, so new cards need no new engine code.'),
      n('engine', 1, 1, 'code', 'Rules engine', 'one pure reducer', 'A single deterministic engine decides what every move does.'),
      n('opp', 2, 0, 'code', 'Opponent search', 'plays futures', 'The opponent simulates possible moves ahead and picks the strongest.'),
      n('net', 2, 2, 'code', 'Online play', 'Cloudflare', 'Matches, invites and ratings run on the edge.'),
      n('ui', 3, 0, 'ui', 'Your board', 'visuals, sound', 'The board, effects and sound read from the engine log.'),
      n('db', 3, 2, 'data', 'Accounts', 'D1 database', 'Progress and matches are saved in a cloud database.'),
    ],
    edges: [['dev', 'engine'], ['cards', 'engine'], ['engine', 'opp'], ['engine', 'net'], ['opp', 'ui'], ['net', 'db']],
  },
  {
    id: 'bigstar',
    title: 'NK BigStar',
    tag: 'Streaming platform, co-founder',
    blurb: 'A streaming platform that takes Assamese and Northeast Indian stories to a global audience. I am a co-founder, and built its marketing technology stack and personalisation graph.',
    facts: ['100K+ downloads on Android', 'Also on iOS', 'Co-founder'],
    link: { label: 'NK BigStar on Google Play', url: 'https://play.google.com/store/apps/details?id=com.nkbigstar.app' },
    shot: '/shots/bigstar.jpg',
    embed: 'https://nkbigstar.in/',
    built: 'Platform details are read from the public web app: Mogi I/O video infrastructure, React, Firebase and Sentry.',
    nodes: [
      n('ott', 0, 0, 'data', 'Video platform', 'Mogi I/O and CDN', 'Films and series are stored and delivered by a video platform.'),
      n('player', 1, 0, 'code', 'Video player', 'HLS streaming', 'The player adapts picture quality to your connection.'),
      n('app', 2, 0, 'ui', 'Apps and web', 'Android, iOS', 'Viewers watch on phones, tablets, laptops and TVs.'),
      n('pay', 3, 0, 'code', 'Payments, ads', 'PhonePe, Google', 'Subscriptions and advertising fund the library.'),
      n('track', 0, 2, 'code', 'Tracking', 'Meta, Google', 'Sign-ups and actions are measured.'),
      n('graph', 1, 2, 'data', 'Viewer graph', 'my build', 'A personalisation graph of who watches what.'),
      n('loop', 2, 2, 'code', 'Conversion loop', 'my build', 'Registrations captured offline are fed back into marketing.'),
      n('reach', 3, 2, 'ui', 'Email and ads', 'bring them back', 'Viewers are invited back through email and Meta ads.'),
    ],
    edges: [['ott', 'player'], ['player', 'app'], ['app', 'pay'], ['app', 'loop'], ['track', 'graph'], ['graph', 'loop'], ['loop', 'reach']],
  },
  {
    id: 'chain',
    title: 'Off the record',
    tag: 'On-chain build with an AI pipeline',
    blurb: 'This one stays unnamed. A blockchain application with wallets that need no setup, a vault contract on a layer 2, and a multi-model AI pipeline. Alongside it, a token launch.',
    facts: ['Token launch of about $3M market cap', 'Smart contracts', 'Agent access over MCP'],
    link: null,
    built: 'Built with AI coding agents.',
    nodes: [
      n('intake', 0, 0, 'code', 'Intake', 'on a schedule', 'Public content is gathered automatically.'),
      n('draft', 1, 0, 'ai', 'AI drafting', 'with fallbacks', 'A language model drafts, with two backup providers if one fails.'),
      n('screen', 2, 0, 'ai', 'AI screening', 'classify, check', 'Models classify and moderate what was drafted.'),
      n('human', 3, 0, 'ui', 'Human approval', 'key promotions', 'Important drafts wait for a person by default.'),
      n('auth', 0, 2, 'ui', 'Social sign-in', 'no wallet setup', 'People sign in with an account they already have.'),
      n('wallet', 1, 2, 'data', 'Custodial wallets', 'keys encrypted', 'A wallet is created and protected on their behalf.'),
      n('vault', 2, 2, 'code', 'Vault contract', 'layer 2', 'A smart contract holds and releases funds.'),
      n('mcp', 3, 2, 'agent', 'Agent access', 'MCP, sandboxed', 'Outside AI agents can use keyed tools inside an isolated sandbox.'),
    ],
    edges: [['intake', 'draft'], ['draft', 'screen'], ['screen', 'human'], ['auth', 'wallet'], ['wallet', 'vault'], ['vault', 'mcp']],
  },
  {
    id: 'btc',
    title: 'BTC Indicators',
    tag: 'Bitcoin cycle signals',
    blurb: 'On-chain macro cycle signals for Bitcoin, recomputed every day and free to read. No black box: every signal is a formula you can check.',
    facts: ['Updated daily', 'On-chain data', 'Free'],
    link: { label: 'btcindicators.xyz', url: 'https://www.btcindicators.xyz' },
    shot: '/shots/btc.jpg',
    embed: true,
    built: 'Built with Claude. No AI runs inside it, on purpose.',
    nodes: [
      n('cm', 0, 1, 'data', 'CoinMetrics', 'on-chain data', 'Daily Bitcoin network and market data is downloaded.'),
      n('worker', 1, 1, 'code', 'Daily worker', 'Python', 'A scheduled job processes the new day.'),
      n('ind', 2, 0, 'code', 'Indicators', 'MVRV, NUPL', 'Formulas turn the data into cycle signals.'),
      n('bot', 2, 2, 'code', 'Paper bot', 'fixed rules', 'A rules-based bot trades pretend money to test the signals.'),
      n('web', 3, 0, 'ui', 'Charts', 'Next.js', 'Anyone can read the signals on the site.'),
      n('alert', 3, 2, 'ui', 'Alerts', 'GitHub issues', 'Trades and failures raise an alert.'),
    ],
    edges: [['cm', 'worker'], ['worker', 'ind'], ['worker', 'bot'], ['ind', 'web'], ['bot', 'alert']],
  },
  {
    id: 'rank',
    title: 'rank-radar',
    tag: 'Crypto rank and attention tracker',
    blurb: 'Tracks how hundreds of crypto assets move through the rankings, with multi-year history, trending attention and AI-written notes.',
    facts: ['Refreshes every 30 minutes', 'Hundreds of assets', 'Multi-year history'],
    link: { label: 'rank-radar', url: 'https://rank-radar-alpha.vercel.app' },
    shot: '/shots/rank.jpg',
    embed: true,
    built: 'Runs on scheduled jobs with no database.',
    nodes: [
      n('src', 0, 0, 'data', 'Market sources', 'ranks, trending', 'Rankings and trending lists are collected from public sources.'),
      n('cron', 0, 2, 'code', 'Schedules', 'every 30 minutes', 'Jobs run on a timer without anyone pressing a button.'),
      n('py', 1, 1, 'code', 'Trend analysis', 'Python', 'Code works out who is climbing, falling or quietly accumulating.'),
      n('ai', 2, 0, 'ai', 'Analyst notes', 'Gemini 2.5 Flash', 'A language model writes short commentary on what moved.'),
      n('json', 2, 2, 'data', 'History', 'files in the repo', 'Results are saved as files, no database needed.'),
      n('web', 3, 1, 'ui', 'Site and socials', 'Next.js', 'Tables, charts and posts show the results.'),
    ],
    edges: [['src', 'py'], ['cron', 'py'], ['py', 'ai'], ['py', 'json'], ['ai', 'web'], ['json', 'web']],
  },
  {
    id: 'mind',
    title: 'Mind Decoded',
    tag: 'Deterministic video generator',
    blurb: 'Explainer videos where every frame is code. Same input, same frame, every time, so an agent can write a scene, check it and fix it without guessing.',
    facts: ['Every frame drawn in code', 'My own voice', 'Wide and vertical from one source'],
    link: null,
    built: 'Agents research, build scenes and review them. The narration is recorded by a person.',
    nodes: [
      n('res', 0, 0, 'agent', 'Research agent', 'logs sources', 'An agent searches the web and records a source for every claim.'),
      n('voice', 0, 2, 'ui', 'My voice', 'recorded', 'I record the narration myself.'),
      n('scene', 1, 0, 'agent', 'Scene builder', 'writes 3D code', 'An agent turns the script into animated 3D scenes in code.'),
      n('cap', 1, 2, 'ai', 'Word timing', 'Whisper, local', 'A speech model on my machine times every spoken word.'),
      n('render', 2, 1, 'code', 'Renderer', 'frame by frame', 'A headless browser draws each frame exactly the same every time.'),
      n('qa', 3, 0, 'agent', 'Review agent', 'checks frames', 'A reviewer agent runs checks and inspects the frames.'),
      n('out', 3, 2, 'code', 'Export', '16:9 and 9:16', 'The video is assembled wide and vertical.'),
    ],
    edges: [['res', 'scene'], ['voice', 'cap'], ['scene', 'render'], ['cap', 'render'], ['render', 'qa'], ['render', 'out']],
  },
  {
    id: 'nexus',
    title: 'Project Nexus',
    tag: 'Ontology-first knowledge graph',
    blurb: 'Upload documents and ask questions. Hybrid retrieval over a knowledge graph, confidence that fades with time, cited answers, and tools other AI agents can call.',
    facts: ['Hybrid retrieval', 'Cited answers', 'Bring your own model'],
    link: null,
    built: 'Built with Claude.',
    nodes: [
      n('doc', 0, 0, 'ui', 'Sources', 'files and links', 'Documents and links are added.'),
      n('q', 0, 2, 'ui', 'Question', 'plain language', 'Someone asks a question.'),
      n('ext', 1, 0, 'ai', 'Fact extraction', 'Gemini', 'A model pulls facts and relationships out of the text.'),
      n('exp', 1, 2, 'ai', 'Query rewrite', 'Gemini', 'A model rephrases the question so more is found.'),
      n('emb', 2, 0, 'ai', 'Meaning index', 'embeddings', 'Each fact gets a numeric fingerprint of its meaning.'),
      n('graph', 2, 2, 'data', 'Knowledge graph', 'confidence fades', 'Facts are linked and lose confidence as they age.'),
      n('ans', 3, 1, 'ai', 'Cited answer', 'Claude Sonnet', 'A model writes the answer and points to its sources.'),
      n('mcp', 3, 2, 'agent', 'Agent tools', 'MCP server', 'Other AI agents can query the graph through four tools.'),
    ],
    edges: [['doc', 'ext'], ['ext', 'emb'], ['q', 'exp'], ['exp', 'graph'], ['emb', 'ans'], ['graph', 'ans'], ['graph', 'mcp']],
  },
]

// Builds that live on the middle screen rather than as an object on the desk.
export const extras = [
  { title: 'Ultimate Faceoff', tag: 'Who would win? A prediction game', url: 'https://ultimatefaceoff.fun', shot: '/shots/faceoff.jpg' },
  { title: 'F1 Teammate Elo', tag: 'Ranks drivers since 1950 against their own teammates', url: 'https://github.com/udipta-dev/f1-teammate-elo' },
  { title: 'Mispriced', tag: 'My writing on AI, data and crypto', url: 'https://mispriced.fyi', shot: '/shots/mispriced.jpg' },
  { title: 'This room', tag: 'Blender and three.js, source on GitHub', url: 'https://github.com/udipta-dev/udi-website' },
]

export const writing = {
  title: 'Mispriced',
  blurb: 'Tech analysis at the intersection of AI, data and crypto, looking for what the market got wrong.',
  link: { label: 'mispriced.fyi', url: 'https://mispriced.fyi' },
}

export const education = [
  { when: '2011', role: 'Master of Digital Marketing', org: 'Hult International Business School, London' },
  { when: '2007', role: 'Bachelor of Computer Science', org: 'University of Madras, India' },
]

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
  { id: 'blueprints', label: 'Architecture', object: 'The window' },
  { id: 'jobs', label: 'Is My Job Screwed?', object: 'Exposure gauge' },
  { id: 'days', label: '18 Days', object: 'Card deck' },
  { id: 'bigstar', label: 'NK BigStar', object: 'Clapperboard' },
  { id: 'btc', label: 'BTC Indicators and rank-radar', object: 'Side screen' },
  { id: 'chain', label: 'Off the record', object: 'Sealed cube' },
  { id: 'nexus', label: 'Project Nexus', object: 'Node sculpture' },
  { id: 'mind', label: 'Mind Decoded', object: 'Film machine' },
  { id: 'writing', label: 'Mispriced', object: 'Broadsheet' },
  { id: 'travel', label: '66 countries', object: 'Globe' },
  { id: 'photos', label: 'Photography', object: 'Camera' },
  { id: 'talks', label: 'Talks', object: 'Microphone' },
  { id: 'career', label: 'Career', object: 'Framed timeline' },
  { id: 'study', label: 'Education', object: 'Small frame' },
  { id: 'contact', label: 'Say hello', object: 'The drink' },
  { id: 'sound', label: 'Rain on or off', object: 'Speaker puck' },
  { id: 'tour', label: 'Sit down for a tour', object: 'The chair' },
  { id: 'plain', label: 'Lights on: plain site', object: 'Light switch' },
]
