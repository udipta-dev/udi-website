// The camera shelf: photographs from the road, in the owner's order. Used on the middle screen,
// on the plain site and on /photos/. The index is written by scripts/photos.mjs.
import './gallery.css'
import photos from './photos.json'
import { profile } from './content.js'

const insta = profile.links.find((l) => l.label === 'Instagram').url

export { photos }

const tile = (p, i) => `<a class="tile${i ? '' : ' lead'}" href="/photos/${p.id}.${p.video ? 'mp4' : 'webp'}" data-photo="${i}" style="--r:${(p.w / p.h).toFixed(3)}">
  <img src="/photos/s/${p.id}.webp" alt="${p.caption}" width="${p.w}" height="${p.h}" loading="lazy" decoding="async"><span>${p.video ? '▶ ' : ''}${p.caption}</span></a>`

export const galleryHTML = ({ heading = 'h2' } = {}) => `
  <article class="gallery">
    <p class="kicker">The camera shelf</p>
    <${heading}>Photography</${heading}>
    <p>Frames from the road. <a href="${insta}" target="_blank" rel="me noopener">@thelandloper_ on Instagram ↗</a></p>
    <p><a class="cta play" href="#guess">Play: Where was I? →</a></p>
    <div class="gal">${photos.map(tile).join('')}</div>
  </article>`

export const lightboxHTML = (i) => {
  const p = photos[i]
  const media = p.video
    ? `<video src="/photos/${p.id}.mp4" poster="/photos/${p.id}.webp" controls autoplay muted loop playsinline></video>`
    : `<img src="/photos/${p.id}.webp" alt="${p.caption}">`
  return `<figure class="lb">${media}<figcaption>${p.caption}<small>${i + 1} of ${photos.length}</small></figcaption></figure>
    <div class="lb-nav"><button class="cta ghost" data-step="-1" aria-label="Previous photo">←</button><button class="cta ghost" data-step="1" aria-label="Next photo">→</button></div>`
}
