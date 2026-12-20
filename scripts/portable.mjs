import assert from 'node:assert/strict'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { rolldown } from 'rolldown'

// The static build stays cacheable. This second copy also opens directly from disk.
const text = name => readFileSync('dist/'+name,'utf8')
const embed = (name,mime) => 'data:'+mime+';base64,'+readFileSync('dist/'+name,'base64')
const assets = readdirSync('dist/assets')
const sheets = assets.filter(name=>name.endsWith('.css'))
assert.equal(sheets.length,1,'The offline edition expects one stylesheet')
// Recombine the exact hosted chunks for local file URLs. The portable game
// has no module requests and therefore needs no local HTTP server.
const page = text('index.html')
const entry = page.match(/<script type="module"[^>]*src="\.\/(assets\/[^"]+\.js)"/)?.[1]
assert.ok(entry, 'Missing game entry point')
const bundle = await rolldown({input:'dist/'+entry})
const {output} = await bundle.generate({format:'es',codeSplitting:false,minify:true})
await bundle.close()
assert.ok(output.length === 1 && output[0].type==='chunk' && !output[0].imports.length)
const moduleText = output[0].code.replaceAll(/<\/script/gi,'<\\/script')
const css = text('assets/'+sheets[0]).replace(/url\(\.\/([\w.-]+\.woff2)\)/g,
  (_,font) => 'url('+embed('assets/'+font,'font/woff2')+')')
const maps = {}
for (const name of readdirSync('dist/maps').filter(f=>f.endsWith('.jpg'))) {
  maps[name.slice(0,-4)] = embed('maps/'+name,'image/jpeg')
}

// Keep recordings embedded but separate so opening the portable game
// doesn't parse a huge JavaScript string or decode all nine tracks.
const tracks = ['title','coast','alpine','city','desert','sakura','aurora','cloud','grove']
const songs = tracks.map(id=>'<script type="application/octet-stream" id="music-'+id+'">'+
  readFileSync('dist/music/'+id+'.mp3','base64')+'</script>').join('\n')
const credits = text('music/CREDITS.txt')
const community = readFileSync('LICENSE','utf8')
writeFileSync('dist/LICENSE.txt',community)
const licenses = ['three','@fontsource-variable/montserrat','@fontsource-variable/space-grotesk']
  .map(pkg=>pkg+'\n'+readFileSync('node_modules/'+pkg+'/LICENSE','utf8')).join('\n\n')
writeFileSync('dist/THIRD_PARTY.txt',credits+'\n\n'+licenses)

const html = page.replace(/<link rel="modulepreload"[^>]*>/g,'')
  // A file:// copy has neither a manifest server nor install-time icon URLs.
  .replace(/<link rel="(?:apple-touch-icon|manifest)"[^>]*>|<link rel="icon"[^>]+\.ico"[^>]*>/g,'')
  .replace('./surf-or-fall.webp',embed('surf-or-fall.webp','image/webp'))
  .replace('./wave.svg',embed('wave.svg','image/svg+xml'))
  .replace(/<script type="module"[^>]+><\/script>/,()=>'<script type="module">'+moduleText+'</script>')
  .replace(/<link rel="stylesheet"[^>]+>/,()=>'<style>'+css+'</style>')
  .replace('</body>',()=>songs+'\n<script type="application/json" id="embedded-credits">'+JSON.stringify(credits).replaceAll('<','\\u003c')+'</script>\n<script type="application/json" id="embedded-maps">'+JSON.stringify(maps)
    +'</script>\n<!--\n'+community+'\n'+licenses+'\n-->\n</body>')
assert.ok(!html.includes('src="./assets/') && !html.includes('href="./assets/'))
writeFileSync('Surf-or-Fall.html',html)
console.log('Portable Surf-or-Fall.html built with',Object.keys(maps).length,'map previews.')
