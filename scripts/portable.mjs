import assert from 'node:assert/strict'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'

// The static build stays cacheable. This second copy also opens directly from disk.
const text = name => readFileSync('dist/'+name,'utf8')
const embed = (name,mime) => 'data:'+mime+';base64,'+readFileSync('dist/'+name,'base64')
const assets = readdirSync('dist/assets')
const modules = assets.filter(name=>name.endsWith('.js'))
const sheets = assets.filter(name=>name.endsWith('.css'))
assert.equal(modules.length,1,'The offline edition expects one JS module')
assert.equal(sheets.length,1,'The offline edition expects one stylesheet')
const moduleText = text('assets/'+modules[0]).replaceAll(/<\/script/gi,'<\\/script')
const css = text('assets/'+sheets[0]).replace(/url\(\.\/([\w.-]+\.woff2)\)/g,
  (_,font) => 'url('+embed('assets/'+font,'font/woff2')+')')
const maps = {}
for (const name of readdirSync('dist/maps').filter(f=>f.endsWith('.jpg'))) {
  maps[name.slice(0,-4)] = embed('maps/'+name,'image/jpeg')
}

const licenses = ['three','@fontsource-variable/montserrat','@fontsource-variable/space-grotesk']
  .map(pkg=>pkg+'\n'+readFileSync('node_modules/'+pkg+'/LICENSE','utf8')).join('\n\n')
writeFileSync('dist/THIRD_PARTY.txt',licenses)

const html = text('index.html')
  .replace('./wave.svg',embed('wave.svg','image/svg+xml'))
  .replace(/<script type="module"[^>]+><\/script>/,()=>'<script type="module">'+moduleText+'</script>')
  .replace(/<link rel="stylesheet"[^>]+>/,()=>'<style>'+css+'</style>')
  .replace('</body>',()=>'<script type="application/json" id="embedded-maps">'+JSON.stringify(maps)
    +'</script>\n<!--\n'+licenses+'\n-->\n</body>')
assert.ok(!html.includes('src="./assets/') && !html.includes('href="./assets/'))
writeFileSync('WebSurf.html',html)
console.log('Portable WebSurf.html built with',Object.keys(maps).length,'map previews.')
