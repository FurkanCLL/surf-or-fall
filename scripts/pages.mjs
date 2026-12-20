import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'

// Serve real HTML without requiring a GPU or JavaScript to read a policy.
// The same article fragments are bundled inside the game for offline use.
for (const [slug,title] of [['privacy-policy','Privacy Policy'],['terms-of-use','Terms of Use']]) {
  const article=readFileSync('src/content/'+slug+'.html','utf8')
  const dir='dist/'+slug
  mkdirSync(dir,{recursive:true})
  const other=slug==='privacy-policy'?'<a href="/terms-of-use/">Terms of Use</a>':'<a href="/privacy-policy/">Privacy Policy</a>'
  writeFileSync(dir+'/index.html',`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title} · Surf or Fall</title>
  <link rel="canonical" href="https://surforfall.surf/${slug}/">
  <link rel="icon" href="/wave.svg">
  <style>
    body { margin:auto; padding:34px 6vw 60px; max-width:42rem; color:#d5e5f0; background:#0c192a; font:1.04rem/1.65 system-ui,sans-serif }
    h1,h2 { color:white; line-height:1.1; letter-spacing:-.03em }
    h1 { font-size:clamp(2rem,7vw,3rem); margin:28px 0 0 }
    h2 { font-size:1.28rem; margin-top:1.7em }
    .date { color:#aac7d9; font-size:.9rem }
    footer { display:flex; gap:2rem; border-top:1px solid #37526a; padding-top:20px; margin-top:36px }
    a { color:#80e7e0; text-underline-offset:.2em }
  </style>
</head>
<body>
  <a href="/"><img src="/surf-or-fall.webp" width="160" height="80" alt="Surf or Fall"></a>
  <main><h1>${title}</h1>${article}</main>
  <footer><a href="/">Play Surf or Fall</a>${other}</footer>
</body>
</html>`)
}
