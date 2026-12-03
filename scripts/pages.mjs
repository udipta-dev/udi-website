// After vite build: writes real HTML for every page, plus sitemap, robots, llms.txt and the 404.
import { createServer } from 'vite'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'

const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' })
const seo = await server.ssrLoadModule('/src/seo.js')
const today = new Date().toISOString().slice(0, 10)

let index = readFileSync('dist/index.html', 'utf8')
const css = index.match(/href="(\/assets\/[^"]+\.css)"/)?.[1]
if (!css) throw new Error('built stylesheet not found')

const put = (file, text) => {
  mkdirSync(file.slice(0, file.lastIndexOf('/')), { recursive: true })
  writeFileSync(file, text)
}
const swap = (html, from, to) => {
  if (!html.includes(from)) throw new Error(`marker missing: ${from}`)
  return html.replace(from, () => to)
}

const front = seo.home(today)
index = swap(index, '<!--head-->', seo.head(front.meta))
index = swap(index, '<!--content-->', front.body)
writeFileSync('dist/index.html', index)

const pages = seo.pages(today)
for (const page of pages) put(`dist${page.url}index.html`, seo.staticPage(page, css))
put('dist/404.html', seo.notFound(css))
put('dist/sitemap.xml', seo.sitemap(['/', ...pages.map((p) => p.url)], today))
put('dist/robots.txt', seo.robots())
put('dist/llms.txt', seo.llms())
put(`dist/${seo.INDEXNOW_KEY}.txt`, seo.INDEXNOW_KEY)
console.log(`pages: home + ${pages.length}, sitemap, robots, llms.txt, 404`)
await server.close()
