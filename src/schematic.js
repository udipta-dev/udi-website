// One schematic format, two renderers: light drawn on the window, and SVG for the plain site.
import { SANS, MONO } from './util.js'

// Nodes flow left to right on wide screens and top to bottom on tall ones.
export const LAYOUTS = {
  wide: { W: 1600, H: 480, flow: 400, cross: 160, nf: 316, nc: 106, tall: false, title: 31, sub: 21 },
  tall: { W: 900, H: 960, flow: 240, cross: 300, nf: 128, nc: 278, tall: true, title: 34, sub: 23 },
}

// Geometry is worked out in flow space, then transposed for the tall layout.
const flowBox = (L, node) => ({ u: node.c * L.flow + (L.flow - L.nf) / 2, v: node.r * L.cross + (L.cross - L.nc) / 2 })
const place = (L, [u, v]) => (L.tall ? [v, u] : [u, v])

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

// t: seconds since the schematic was opened.
export function drawSchematic(ctx, project, t, L) {
  ctx.clearRect(0, 0, L.W, L.H)
  const byId = Object.fromEntries(project.nodes.map((n) => [n.id, n]))

  project.edges.forEach(([a, b], i) => {
    const pts = route(L, byId[a], byId[b])
    const f = clamp((t - 0.25 - byId[a].c * 0.38) / 0.5)
    if (!f) return
    ctx.strokeStyle = 'rgba(5,14,30,0.85)'
    ctx.lineWidth = 9
    stroke(ctx, along(pts, f))
    ctx.strokeStyle = '#6fe4ff'
    ctx.lineWidth = 3
    stroke(ctx, along(pts, f))
    if (f === 1) {
      const head = along(pts, (t * 0.45 + i * 0.23) % 1).at(-1)
      ctx.fillStyle = '#fff2cf'
      ctx.beginPath()
      ctx.arc(head[0], head[1], 6, 0, Math.PI * 2)
      ctx.fill()
    }
  })

  for (const node of project.nodes) {
    const f = clamp((t - node.c * 0.38) / 0.45)
    if (!f) continue
    const { x, y, w, h } = box(L, node)
    ctx.globalAlpha = f
    ctx.fillStyle = 'rgba(5,14,30,0.86)'
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, 14)
    ctx.fill()
    ctx.globalAlpha = 1
    const per = 2 * (w + h)
    ctx.setLineDash([per * f, per])
    ctx.strokeStyle = '#6fe4ff'
    ctx.lineWidth = 2.5
    ctx.stroke()
    ctx.setLineDash([])
    ctx.globalAlpha = clamp(f * 2 - 0.9)
    ctx.textAlign = 'center'
    ctx.fillStyle = '#f2fbff'
    ctx.font = `600 ${L.title}px ${SANS}`
    ctx.fillText(node.t, x + w / 2, y + h * 0.45, w - 22)
    ctx.fillStyle = '#8fdcf2'
    ctx.font = `400 ${L.sub}px ${MONO}`
    ctx.fillText(node.s, x + w / 2, y + h * 0.77, w - 22)
    ctx.globalAlpha = 1
  }
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

function svg(project, L, cls) {
  const byId = Object.fromEntries(project.nodes.map((n) => [n.id, n]))
  const edges = project.edges
    .map(([a, b]) => `<polyline points="${route(L, byId[a], byId[b]).map((p) => p.join(',')).join(' ')}"/>`)
    .join('')
  const nodes = project.nodes
    .map((node) => {
      const { x, y, w, h } = box(L, node)
      return `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14"/><text class="t" style="font-size:${L.title}px" x="${x + w / 2}" y="${y + h * 0.45}">${esc(node.t)}</text><text class="s" style="font-size:${L.sub}px" x="${x + w / 2}" y="${y + h * 0.77}">${esc(node.s)}</text></g>`
    })
    .join('')
  return `<svg class="schematic ${cls}" viewBox="0 0 ${L.W} ${L.H}" role="img" aria-label="${esc(project.title)} architecture"><g class="edges">${edges}</g>${nodes}</svg>`
}

// Both layouts are emitted; CSS shows the one that suits the screen.
export const schematicSVG = (project) => svg(project, LAYOUTS.wide, 'wide') + svg(project, LAYOUTS.tall, 'tall')
