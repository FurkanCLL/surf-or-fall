import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { courses } from '../src/game/courses'

const read = (file:string) => readFileSync(file,'utf8')
const home = read('index.html')

test('the share card and installed game use real assets at the declared sizes',()=>{
  const listing = JSON.parse(read('public/site.webmanifest'))
  const game = JSON.parse(home.match(/application\/ld\+json">([\s\S]*?)<\/script>/)![1])
  assert.equal(game.name,listing.name)
  assert.ok(game.description.includes(courses.length+' maps'))
  assert.ok(listing.description.includes(courses.length+' maps'))
  assert.ok(home.includes('property="og:image" content="'+game.image+'"'))
  assert.ok(home.includes('name="twitter:image" content="'+game.image+'"'))
  assert.equal(new URL(game.image).origin,new URL(game.url).origin)
  // Chrome's share capture is a baseline JPEG. Check its frame, not just its name.
  const share = readFileSync('public'+new URL(game.image).pathname)
  const frame = share.indexOf(Buffer.from([0xff,0xc0]))
  assert.ok(frame>=0)
  assert.equal(share.readUInt16BE(frame+5),630)
  assert.equal(share.readUInt16BE(frame+7),1200)
  assert.ok(listing.icons.some((icon:{purpose?:string})=>icon.purpose==='maskable'))
  for (const icon of [...listing.icons,{src:'/apple-touch-icon.png',sizes:'180x180'}]) {
    const bytes=readFileSync('public'+icon.src)
    assert.equal(bytes.readUInt32BE(0),0x89504e47)
    assert.equal(bytes.readUInt32BE(16)+'x'+bytes.readUInt32BE(20),icon.sizes)
  }
  assert.equal(readFileSync('public/favicon.ico').readUInt16LE(4),3)
})

test('published policies match the contact and discovery links in the game',()=>{
  const sitemap = read('public/sitemap.xml')
  assert.ok(read('public/robots.txt').includes('https://surforfall.surf/sitemap.xml'))
  for(const name of ['privacy-policy','terms-of-use']) {
    const page = read('src/content/'+name+'.html')
    assert.ok(page.includes('https://github.com/FurkanCLL'))
    assert.ok(!page.includes('mailto:'))
    assert.ok(sitemap.includes('https://surforfall.surf/'+name+'/'))
    assert.ok(home.includes('https://surforfall.surf/'+name+'/'))
  }
})
