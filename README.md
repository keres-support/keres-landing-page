# Keres AI landing page

The page our ads point to, for Houston remodelers, in English and Spanish.

**Use in ads:** https://go.keresai.com/ (Cloudflare Worker `keres-landing`)
**Copy for looking at:** https://keres-support.github.io/keres-landing-page/

| Link ending | Who sees it |
|---|---|
| (nothing) | Remodelers, English |
| `?lang=es` | Remodelers, Spanish |
| `?v=pm` | Property managers |
| `?v=price` | Price first |
| `?v=any` | Any local business |

Add `&video=off` to show a photo in place of the video.

It is one file, `index.html`, with its pictures, fonts and videos beside it. Headlines, videos and links are in the `PAGE` block at the top.

On go.keresai.com the form emails us and the Meta Pixel runs. `cloudflare/worker.js` is that form's backend; it sends through the same mailer as keresai.com.

On the GitHub copy nothing is emailed or tracked. The form there ends on the calendar, so a request reaches us only when the visitor books a time.

A change here updates the GitHub copy by itself. go.keresai.com has to be published again.
