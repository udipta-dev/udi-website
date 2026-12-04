# Getting udipta.com found

## Already live (checked 4 Dec 2026)
- Real HTML for the home page, About, Projects, Talks and one page per project. Most AI crawlers do not run JavaScript, so this is what they read.
- Titles, descriptions, canonical links, share image, structured data (Person, ProfilePage, WebSite, CreativeWork, breadcrumbs).
- `sitemap.xml`, `robots.txt` that welcomes search and AI crawlers, `llms.txt`, a 404 page, an IndexNow key.
- Questions and answers on the About page.

## Your steps

### 1. Google Search Console (about 5 minutes)
1. Open https://search.google.com/search-console and add a **Domain** property: `udipta.com`.
2. Verify with the DNS record. Google offers to do it through Cloudflare for you.
3. Sitemaps: submit `https://udipta.com/sitemap.xml`.
4. URL inspection: request indexing for `/`, `/about/`, and the NK BigStar, Is My Job Screwed? and 18 Days pages.
5. Test `https://udipta.com/about/` in https://search.google.com/test/rich-results

### 2. Bing Webmaster Tools (about 2 minutes)
1. Open https://www.bing.com/webmasters and choose **Import from Google Search Console**.
2. Check the sitemap came across.
3. Tell Bing about every page at once: `npm run indexnow`

### 3. Point your profiles back at the site (matters most for your name)
Add `https://udipta.com` as the website on: LinkedIn, GitHub profile, GitNation, X and Instagram (@thelandloper_), YouTube channel, the Google Play developer page, and every speaker bio you can edit (Cebu, Pune, B2B Marketing Leaders Forum).

### 4. Cloudflare, quick checks
- Security settings: make sure any "block AI bots" option is **off**.
- Optional: turn on Web Analytics for udipta.com to see visitors.
- Optional: redirect `www.udipta.com` to `udipta.com` with a redirect rule.

## What to expect
Indexing takes days, sometimes weeks. Submitting does not guarantee a ranking. Google says no special AI file or markup is needed for its AI results; ordinary good pages are what count.

## After any change
```bash
npm run ship      # build and deploy
npm run indexnow  # tell Bing
```
After a new Blender bake, run `npm run optimize` before shipping.
