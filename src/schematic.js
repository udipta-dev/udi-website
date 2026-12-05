// One architecture format, two renderers: light drawn on the window, and SVG for the pages.
// Monochrome on purpose: AI and agents are solid light, everything else is outline.
// Nodes flow left to right on wide screens and top to bottom on tall ones.
import { SANS, MONO } from './util.js'
import { KINDS } from './content.js'

export const LAYOUTS = {
  wide: { W: 1600, H: 688, head: 140, flow: 400, cross: 160, nf: 318, nc: 126, tall: false, title: 31, sub: 20 },
  tall: { W: 900, H: 1018, head: 166, flow: 198, cross: 300, nf: 150, nc: 284, tall: true, title: 39, sub: 25 },
}

const LIGHT = '#eef2ff'
const DARK = '#0b1224'
const LINE = 'rgba(196, 210, 244, 0.55)'

const smart = (k) => k === 'ai' || k === 'agent'

// Reading order, so the numbers on the window match the list in the panel.
export const ordered = (project) => [...project.nodes].sort((a, b) => a.c - b.c || a.r - b.r)

export const aiSummary = (project) => project.stack.slice(0, 2).join(' · ')

// Geometry is worked out in flow space, then transposed for the tall layout.
const flowBox = (L, node) => ({ u: node.c * L.flow + (L.flow - L.nf) / 2, v: node.r * L.cross + (L.cross - L.nc) / 2 })
const place = (L, [u, v]) => (L.tall ? [v + (L.W - 900) / 2, u + L.head] : [u, v + L.head])

function box(L, node) {
  const { u, v } = flowBox(L, node)
  const [x, y] = place(L, [u, v])
  return { x, y, w: L.tall ? L.nc : L.nf, h: L.tall ? L.nf : L.nc }
}

function route(L, a, b) {
  const p = flowBox(L, a)
  const q = flowBox(L, b)
  let pts
  if (a.c === b.c) {
    const down = b.r > a.r
    const u = p.u + L.nf / 2
    pts = [[u, down ? p.v + L.nc : p.v], [u, down ? q.v : q.v + L.nc]]
  } else {
    const u1 = p.u + L.nf
    const v1 = p.v + L.nc / 2
    const u2 = q.u
    const v2 = q.v + L.nc / 2
    const mu = (u1 + u2) / 2
    pts = v1 === v2 ? [[u1, v1], [u2, v2]] : [[u1, v1], [mu, v1], [mu, v2], [u2, v2]]
  }
  return pts.map((pt) => place(L, pt))
}

function along(points, f) {
  const lens = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1]))
  let d = lens.reduce((a, b) => a + b, 0) * f
  const out = [points[0]]
  for (let i = 0; i < lens.length; i++) {
    const [ax, ay] = points[i]
    const [bx, by] = points[i + 1]
    if (d >= lens[i]) {
      out.push([bx, by])
      d -= lens[i]
      continue
    }
    const k = d / lens[i]
    out.push([ax + (bx - ax) * k, ay + (by - ay) * k])
    break
  }
  return out
}

const clamp = (v) => Math.max(0, Math.min(1, v))

function stroke(ctx, points) {
  ctx.beginPath()
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.stroke()
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(6, 11, 24, 0.86)'
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, 14)
  ctx.fill()
}

const marks = {}
function mark(src) {
  if (!src) return null
  if (!marks[src]) marks[src] = Object.assign(new Image(), { src })
  return marks[src].complete && marks[src].naturalWidth ? marks[src] : null
}

function drawHeader(ctx, project, L, f) {
  ctx.globalAlpha = f
  ctx.textAlign = 'left'
  panel(ctx, 24, 8, L.W - 48, L.head - 26)
  ctx.fillStyle = '#9fb0d8'
  ctx.font = `500 19px ${MONO}`
  ctx.fillText('HOW IT IS BUILT', 48, 36)
  ctx.fillStyle = '#ffffff'
  ctx.font = `700 36px ${SANS}`
  const icon = mark(project.icon)
  if (icon) ctx.drawImage(icon, L.W - 48 - 64, 18, 64, 64)
  ctx.fillText(project.title, 48, 74, L.W - 190)
  ctx.fillStyle = LIGHT
  ctx.font = `500 ${L.tall ? 21 : 22}px ${MONO}`
  const per = L.tall ? 1 : 2
  const lines = L.tall ? 2 : 1
  for (let i = 0; i < lines; i++) ctx.fillText(project.stack.slice(i * per, i * per + per).join('   /   '), 48, 108 + i * 30, L.W - 96)
  ctx.globalAlpha = 1
}

function swatch(ctx, x, y, solid) {
  ctx.beginPath()
  ctx.roundRect(x, y - 10, 30, 20, 6)
  if (solid) {
    ctx.fillStyle = LIGHT
    ctx.fill()
  } else {
    ctx.strokeStyle = LINE
    ctx.lineWidth = 2
    ctx.stroke()
  }
}

function drawLegend(ctx, L, f) {
  ctx.globalAlpha = f
  panel(ctx, 24, L.H - 50, L.W - 48, 46)
  ctx.textAlign = 'left'
  ctx.font = `500 21px ${MONO}`
  const y = L.H - 27
  swatch(ctx, 56, y, true)
  ctx.fillStyle = '#e6ecfb'
  ctx.fillText('AI and AI agents', 100, y + 7)
  const x = L.W / 2
  swatch(ctx, x, y, false)
  ctx.fillStyle = '#a9b6d6'
  ctx.fillText('Platform and people', x + 44, y + 7)
  ctx.globalAlpha = 1
}

// t: seconds since the diagram was opened.
export function drawSchematic(ctx, project, t, L) {
  ctx.clearRect(0, 0, L.W, L.H)
  const byId = Object.fromEntries(project.nodes.map((n) => [n.id, n]))
  const order = ordered(project)
  drawHeader(ctx, project, L, clamp(t / 0.35))

  project.edges.forEach(([a, b], i) => {
    const pts = route(L, byId[a], byId[b])
    const f = clamp((t - 0.25 - byId[a].c * 0.38) / 0.5)
    if (!f) return
    const bright = smart(byId[b].k)
    ctx.strokeStyle = 'rgba(4, 9, 22, 0.9)'
    ctx.lineWidth = 10
    stroke(ctx, along(pts, f))
    ctx.strokeStyle = bright ? LIGHT : LINE
    ctx.lineWidth = bright ? 3.5 : 2.5
    stroke(ctx, along(pts, f))
    if (f === 1) {
      for (let k = 0; k < (bright ? 2 : 1); k++) {
        const head = along(pts, (t * 0.42 + i * 0.23 + k * 0.5) % 1).at(-1)
        ctx.fillStyle = '#ffffff'
        ctx.shadowColor = '#ffffff'
        ctx.shadowBlur = 14
        ctx.beginPath()
        ctx.arc(head[0], head[1], 5, 0, Math.PI * 2)
        ctx.fill()
        ctx.shadowBlur = 0
      }
    }
  })

  for (const node of project.nodes) {
    const f = clamp((t - node.c * 0.38) / 0.45)
    if (!f) continue
    const { x, y, w, h } = box(L, node)
    const clever = smart(node.k)
    ctx.globalAlpha = f
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, 16)
    if (clever) {
      ctx.shadowColor = 'rgba(214, 226, 255, 0.85)'
      ctx.shadowBlur = 26 + Math.sin(t * 2.2 + node.c) * 9
    }
    ctx.fillStyle = clever ? LIGHT : 'rgba(7, 13, 28, 0.92)'
    ctx.fill()
    ctx.shadowBlur = 0
    ctx.globalAlpha = 1
    const per = 2 * (w + h)
    ctx.setLineDash([per * f, per])
    ctx.strokeStyle = clever ? '#ffffff' : LINE
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.setLineDash([])
    ctx.globalAlpha = clamp(f * 2 - 0.9)
    ctx.textAlign = 'center'
    if (clever) {
      ctx.fillStyle = '#55628a'
      ctx.font = `500 16px ${MONO}`
      ctx.fillText(KINDS[node.k].label.toUpperCase(), x + w / 2, y + h * 0.23, w - 20)
    }
    ctx.fillStyle = clever ? DARK : '#ffffff'
    ctx.font = `700 ${L.title}px ${SANS}`
    ctx.fillText(node.t, x + w / 2, y + h * (clever ? 0.56 : 0.46), w - 22)
    ctx.fillStyle = clever ? '#3a466c' : '#a7b5d8'
    ctx.font = `400 ${L.sub}px ${MONO}`
    ctx.fillText(node.s, x + w / 2, y + h * (clever ? 0.83 : 0.77), w - 22)
    ctx.fillStyle = clever ? DARK : '#c6d2f0'
    ctx.beginPath()
    ctx.arc(x + 4, y + 4, 17, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = clever ? '#ffffff' : DARK
    ctx.font = `700 19px ${SANS}`
    ctx.fillText(order.indexOf(node) + 1, x + 4, y + 11)
    ctx.globalAlpha = 1
  }
  drawLegend(ctx, L, clamp((t - 1.4) / 0.5))
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')

function svg(project, L, cls) {
  const byId = Object.fromEntries(project.nodes.map((n) => [n.id, n]))
  const order = ordered(project)
  const shift = L.head - 24
  const edges = project.edges
    .map(([a, b]) => `<polyline class="${smart(byId[b].k) ? 'on' : ''}" points="${route(L, byId[a], byId[b]).map(([x, y]) => `${x},${y - shift}`).join(' ')}"/>`)
    .join('')
  const nodes = project.nodes
    .map((node) => {
      const { x, y: top, w, h } = box(L, node)
      const y = top - shift
      const clever = smart(node.k)
      return `<g class="${clever ? 'on' : ''}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="16"/>${clever ? `<text class="k" x="${x + w / 2}" y="${y + h * 0.23}">${KINDS[node.k].label.toUpperCase()}</text>` : ''}<text class="t" style="font-size:${L.title}px" x="${x + w / 2}" y="${y + h * (clever ? 0.56 : 0.46)}">${esc(node.t)}</text><text class="s" style="font-size:${L.sub}px" x="${x + w / 2}" y="${y + h * (clever ? 0.83 : 0.77)}">${esc(node.s)}</text><circle cx="${x + 4}" cy="${y + 4}" r="17"/><text class="num" x="${x + 4}" y="${y + 11}">${order.indexOf(node) + 1}</text></g>`
    })
    .join('')
  const height = (L.tall ? 4 * L.flow : 3 * L.cross) + 48
  return `<svg class="schematic ${cls}" viewBox="0 0 ${L.W} ${height}" role="img" aria-label="${esc(project.title)} architecture, in order: ${esc(order.map((n) => n.t).join(', '))}"><g aria-hidden="true"><g class="edges">${edges}</g>${nodes}</g></svg>`
}

// Both layouts are emitted; CSS shows the one that suits the screen.
export const schematicSVG = (project) => svg(project, LAYOUTS.wide, 'wide') + svg(project, LAYOUTS.tall, 'tall')

export const legendHTML = () => `<ul class="legend"><li class="on"><i></i>AI and AI agents</li><li><i></i>Platform and people</li></ul>`

export const stepsHTML = (project) =>
  `<ol class="steps">${ordered(project)
    .map((n, i) => `<li class="${smart(n.k) ? 'on' : ''}"><b>${i + 1}</b><div><strong>${esc(n.t)}</strong>${smart(n.k) ? `<em>${KINDS[n.k].label}</em>` : ''}<p>${esc(n.d)}</p></div></li>`)
    .join('')}</ol>`
