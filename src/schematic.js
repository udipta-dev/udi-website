// One architecture format, two renderers: light drawn on the window, and SVG for the pages.
// Nodes flow left to right on wide screens and top to bottom on tall ones.
import { SANS, MONO } from './util.js'
import { KINDS } from './content.js'

export const LAYOUTS = {
  wide: { W: 1600, H: 656, head: 108, flow: 400, cross: 160, nf: 318, nc: 126, tall: false, title: 31, sub: 20 },
  tall: { W: 900, H: 1214, head: 150, flow: 240, cross: 300, nf: 156, nc: 280, tall: true, title: 33, sub: 22 },
}

const smart = (k) => k === 'ai' || k === 'agent'

// Reading order, so the numbers on the window match the list in the panel.
export const ordered = (project) => [...project.nodes].sort((a, b) => a.c - b.c || a.r - b.r)

export function aiSummary(project) {
  const models = project.nodes.filter((n) => n.k === 'ai').length
  const agents = project.nodes.filter((n) => n.k === 'agent').length
  const parts = []
  if (models) parts.push(`${models} AI model step${models > 1 ? 's' : ''}`)
  if (agents) parts.push(`${agents} AI agent${agents > 1 ? 's' : ''}`)
  return parts.join(' · ') || 'No AI inside, by design'
}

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

const legendKinds = (project) => Object.keys(KINDS).filter((k) => project.nodes.some((n) => n.k === k))

function drawHeader(ctx, project, L, f) {
  ctx.globalAlpha = f
  ctx.textAlign = 'left'
  ctx.fillStyle = 'rgba(5,12,28,0.82)'
  ctx.beginPath()
  ctx.roundRect(24, 8, L.W - 48, L.head - 26, 16)
  ctx.fill()
  ctx.fillStyle = '#8fe4ff'
  ctx.font = `500 20px ${MONO}`
  ctx.fillText('HOW IT IS BUILT', 48, 38)
  ctx.fillStyle = '#ffffff'
  ctx.font = `700 34px ${SANS}`
  ctx.fillText(project.title, 48, 74, L.tall ? L.W - 96 : L.W * 0.55)
  const text = aiSummary(project)
  const any = project.nodes.some((n) => smart(n.k))
  ctx.font = `500 ${L.tall ? 22 : 24}px ${MONO}`
  ctx.fillStyle = any ? '#ffc787' : '#b9c8e6'
  ctx.textAlign = L.tall ? 'left' : 'right'
  ctx.fillText(text, L.tall ? 48 : L.W - 48, L.tall ? 112 : 56)
  ctx.globalAlpha = 1
}

function drawLegend(ctx, project, L, f) {
  const kinds = legendKinds(project)
  const per = L.tall ? 2 : kinds.length
  const rows = Math.ceil(kinds.length / per)
  const top = L.H - rows * 44 - 6
  ctx.globalAlpha = f
  ctx.fillStyle = 'rgba(5,12,28,0.82)'
  ctx.beginPath()
  ctx.roundRect(24, top - 4, L.W - 48, rows * 44 + 8, 16)
  ctx.fill()
  ctx.textAlign = 'left'
  ctx.font = `500 21px ${MONO}`
  kinds.forEach((k, i) => {
    const cell = (L.W - 96) / per
    const x = 56 + (i % per) * cell
    const y = top + Math.floor(i / per) * 44 + 22
    ctx.fillStyle = KINDS[k].color
    ctx.beginPath()
    ctx.arc(x, y, 9, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#dbe6ff'
    ctx.fillText(KINDS[k].label, x + 22, y + 7, cell - 40)
  })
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
    const color = KINDS[byId[b].k].color
    ctx.strokeStyle = 'rgba(4,10,24,0.9)'
    ctx.lineWidth = 10
    stroke(ctx, along(pts, f))
    ctx.strokeStyle = color
    ctx.lineWidth = 3.5
    stroke(ctx, along(pts, f))
    if (f === 1) {
      for (let k = 0; k < 2; k++) {
        const head = along(pts, (t * 0.42 + i * 0.23 + k * 0.5) % 1).at(-1)
        ctx.fillStyle = '#ffffff'
        ctx.shadowColor = color
        ctx.shadowBlur = 16
        ctx.beginPath()
        ctx.arc(head[0], head[1], 5.5, 0, Math.PI * 2)
        ctx.fill()
        ctx.shadowBlur = 0
      }
    }
  })

  for (const node of project.nodes) {
    const f = clamp((t - node.c * 0.38) / 0.45)
    if (!f) continue
    const { x, y, w, h } = box(L, node)
    const color = KINDS[node.k].color
    const clever = smart(node.k)
    ctx.globalAlpha = f
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, 18)
    if (clever) {
      ctx.shadowColor = color
      ctx.shadowBlur = 30 + Math.sin(t * 2.2 + node.c) * 10
    }
    const fill = ctx.createLinearGradient(x, y, x, y + h)
    fill.addColorStop(0, clever ? (node.k === 'ai' ? 'rgba(74,44,16,0.96)' : 'rgba(52,32,86,0.96)') : 'rgba(14,28,56,0.94)')
    fill.addColorStop(1, 'rgba(5,12,28,0.94)')
    ctx.fillStyle = fill
    ctx.fill()
    ctx.shadowBlur = 0
    ctx.globalAlpha = 1
    const per = 2 * (w + h)
    ctx.setLineDash([per * f, per])
    ctx.strokeStyle = color
    ctx.lineWidth = clever ? 3.5 : 2
    ctx.stroke()
    ctx.setLineDash([])
    ctx.globalAlpha = clamp(f * 2 - 0.9)
    ctx.textAlign = 'center'
    if (clever) {
      ctx.fillStyle = color
      ctx.font = `500 17px ${MONO}`
      ctx.fillText(KINDS[node.k].label.toUpperCase(), x + w / 2, y + h * 0.24, w - 20)
    }
    ctx.fillStyle = '#ffffff'
    ctx.font = `600 ${L.title}px ${SANS}`
    ctx.fillText(node.t, x + w / 2, y + h * (clever ? 0.56 : 0.46), w - 22)
    ctx.fillStyle = clever ? '#ffe9cf' : '#a9c8ee'
    ctx.font = `400 ${L.sub}px ${MONO}`
    ctx.fillText(node.s, x + w / 2, y + h * (clever ? 0.83 : 0.77), w - 22)
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(x + 4, y + 4, 18, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#08111f'
    ctx.font = `700 20px ${SANS}`
    ctx.fillText(order.indexOf(node) + 1, x + 4, y + 11)
    ctx.globalAlpha = 1
  }
  drawLegend(ctx, project, L, clamp((t - 1.4) / 0.5))
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')

function svg(project, L, cls) {
  const byId = Object.fromEntries(project.nodes.map((n) => [n.id, n]))
  const order = ordered(project)
  const shift = L.head - 24
  const edges = project.edges
    .map(([a, b]) => `<polyline stroke="${KINDS[byId[b].k].color}" points="${route(L, byId[a], byId[b]).map(([x, y]) => `${x},${y - shift}`).join(' ')}"/>`)
    .join('')
  const nodes = project.nodes
    .map((node) => {
      const { x, y: top, w, h } = box(L, node)
      const y = top - shift
      const color = KINDS[node.k].color
      const clever = smart(node.k)
      return `<g class="${node.k}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" stroke="${color}"/>${clever ? `<text class="k" fill="${color}" x="${x + w / 2}" y="${y + h * 0.24}">${KINDS[node.k].label.toUpperCase()}</text>` : ''}<text class="t" style="font-size:${L.title}px" x="${x + w / 2}" y="${y + h * (clever ? 0.56 : 0.46)}">${esc(node.t)}</text><text class="s" style="font-size:${L.sub}px" x="${x + w / 2}" y="${y + h * (clever ? 0.83 : 0.77)}">${esc(node.s)}</text><circle cx="${x + 4}" cy="${y + 4}" r="18" fill="${color}"/><text class="num" x="${x + 4}" y="${y + 11}">${order.indexOf(node) + 1}</text></g>`
    })
    .join('')
  const height = (L.tall ? 4 * L.flow : 3 * L.cross) + 48
  return `<svg class="schematic ${cls}" viewBox="0 0 ${L.W} ${height}" role="img" aria-label="${esc(project.title)} architecture"><g class="edges">${edges}</g>${nodes}</svg>`
}

// Both layouts are emitted; CSS shows the one that suits the screen.
export const schematicSVG = (project) => svg(project, LAYOUTS.wide, 'wide') + svg(project, LAYOUTS.tall, 'tall')

export const legendHTML = (project) =>
  `<ul class="legend">${legendKinds(project).map((k) => `<li><i style="background:${KINDS[k].color}"></i>${KINDS[k].label}</li>`).join('')}</ul>`

export const stepsHTML = (project) =>
  `<ol class="steps">${ordered(project)
    .map((n, i) => `<li class="${n.k}"><b style="background:${KINDS[n.k].color}">${i + 1}</b><div><strong>${esc(n.t)}</strong>${smart(n.k) ? `<em style="color:${KINDS[n.k].color}">${KINDS[n.k].label}</em>` : ''}<p>${esc(n.d)}</p></div></li>`)
    .join('')}</ol>`
