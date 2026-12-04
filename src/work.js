// The day job, given the same room as the builds: three numbers, one diagram, then the road.
// Used on the middle screen, on the plain site and on /work/.
import './about.css'
import { work, career, education } from './content.js'
import { schematicSVG, stepsHTML, legendHTML } from './schematic.js'
import { timeline } from './ui.js'

export const workNumbers = () => `<ul class="ab-stats three">${work.proof.map(([n, label]) => `<li><b>${n}</b><span>${label}</span></li>`).join('')}</ul>`

export function workHTML({ heading = 'h2', road = true } = {}) {
  return `
  <article class="about work">
    <p class="kicker">${work.tag}</p>
    <${heading} class="wk-title">${work.line}</${heading}>
    <p class="wk-intro">${work.intro}</p>
    ${workNumbers()}
    <h3>${work.heading}</h3>
    ${legendHTML()}<div class="b-diagram">${schematicSVG(work)}</div>${stepsHTML(work)}
    ${road ? `<h3>The long way here</h3>${timeline(career)}<h3>Education</h3>${timeline(education)}<p class="links"><a class="cta" href="#index">On my own: the builds →</a></p>` : ''}
  </article>`
}
