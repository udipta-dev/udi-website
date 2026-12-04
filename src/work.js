// Career: what the job is today, as one chart, then everything before it.
// Used on the middle screen, on the plain site and on /career/.
import './about.css'
import { work, career, education } from './content.js'
import { schematicSVG, legendHTML } from './schematic.js'
import { timeline } from './ui.js'

export function careerHTML({ heading = 'h2' } = {}) {
  return `
  <article class="about work">
    <p class="kicker">${work.tag}</p>
    <${heading} class="wk-title">${work.line}</${heading}>
    <p class="wk-intro">${work.intro}</p>
    <p class="wk-arc"><b>AI I've taken to market since 2014:</b> Efficient Frontier ML bidding → deep-learning bidding → Salesforce Einstein → Adobe Firefly → agentic AI</p>
    ${legendHTML()}<div class="b-diagram">${schematicSVG(work)}</div>
    <h3>Before that</h3>${timeline(career.slice(1))}
    <h3>Education</h3>${timeline(education)}
    <p class="links"><a class="cta" href="#index">On my own: the builds →</a></p>
  </article>`
}
