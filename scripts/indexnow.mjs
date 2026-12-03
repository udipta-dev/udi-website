// Tells Bing, and the other IndexNow engines, that pages changed. Run after a deploy: npm run indexnow
import { readFileSync } from 'node:fs'

const urls = [...readFileSync('dist/sitemap.xml', 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
const key = '7f3a9c1e5b8d42f6a0c4e2917bd58a63'
const response = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'content-type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: 'udipta.com', key, keyLocation: `https://udipta.com/${key}.txt`, urlList: urls }),
})
console.log(`IndexNow: ${response.status} ${response.statusText} for ${urls.length} pages`)
