// The invitation to book time: the page on the desk computer, the line under "Say hello" and on the plain
// site, and one quiet card for somebody who has been looking around. Once closed, the card stays closed.
import { learn, profile } from './content.js'

const CLOSED = 'invite-closed'
const AFTER = 2 // things opened before the card is offered

// until there is a calendar link, the button writes an email with the question already asked
const mail = () => `mailto:${profile.email}?subject=${encodeURIComponent('Learn to build with AI')}&body=${encodeURIComponent('Hi Udipta,\n\nI would like to build:\n\nTimes that work for me:\n')}`

export const bookButton = () =>
  learn.booking
    ? `<a class="cta" href="${learn.booking}" target="_blank" rel="noopener">Pick a time ↗</a>`
    : `<a class="cta" href="${mail()}">Email me to pick a time</a>`

export const learnTeaser = () =>
  `<a class="learn-teaser" href="#learn"><strong>${learn.ask}</strong><span>${learn.offer}</span><em>Learn with me →</em></a>`

export const learnSection = () => `<h2>Learn to build with AI</h2><p>${learn.ask} ${learn.offer}</p><p class="links">${bookButton()}</p>`

// the desk computer's page: the calendar is only fetched if somebody asks for it
export const learnHTML = () => `
  <div class="l-page">
    <p class="kicker">Learn with me</p>
    <h2>${learn.ask}</h2>
    <p class="l-offer">${learn.offer}</p>
    <ul>${learn.topics.map(([title, text]) => `<li><strong>${title}</strong><span>${text}</span></li>`).join('')}</ul>
    <div class="l-cal">${learn.booking ? '<button class="cta" data-book>Pick a time</button>' : bookButton()}</div>
  </div>`

export function openCalendar(button) {
  button.closest('.l-cal').innerHTML = `<iframe src="${learn.booking}" title="Pick a time" referrerpolicy="strict-origin-when-cross-origin"></iframe>
    <p><a href="${learn.booking}" target="_blank" rel="noopener">Open the calendar in a new tab ↗</a></p>`
}

// ready: says whether the visitor is standing in the room with nothing else going on
export function createInvite(stage, { ready }) {
  const opened = new Set()
  let closed = false
  let card = null
  let timer
  try {
    closed = localStorage.getItem(CLOSED) === '1'
  } catch {}

  function hide() {
    clearTimeout(timer)
    card?.remove()
    card = null
    document.body.classList.remove('inviting')
  }
  function dismiss() {
    closed = true
    try {
      localStorage.setItem(CLOSED, '1')
    } catch {}
    hide()
  }
  function show() {
    if (card || closed || !ready()) return
    card = document.createElement('aside')
    card.id = 'invite'
    card.setAttribute('aria-label', 'Learn with me')
    card.innerHTML = `<button class="i-x" aria-label="Close">×</button><strong><i aria-hidden="true"></i>${learn.ask}</strong><p>${learn.offer}</p>
      <p class="i-row"><a class="cta" href="#learn">Pick a time</a><button class="cta ghost">Not now</button></p>`
    card.addEventListener('click', (e) => {
      if (e.target.closest('button')) dismiss()
    })
    stage.append(card)
    document.body.classList.add('inviting')
  }

  return {
    // called with each address: '' is the room itself
    visit(id) {
      hide()
      if (closed) return
      if (id === 'learn') return dismiss() // they have seen the offer
      if (id && id !== 'plain') opened.add(id)
      else if (!id && opened.size >= AFTER) timer = setTimeout(show, 1200)
    },
  }
}
