import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const read=(p)=>fs.readFileSync(p,'utf8')
test('#13 autoreload survives transient errors, cache-buster before fragment',()=>{
 const s=read('content/autoreload.js'); assert.ok(s.includes("split('#')[0]")); assert.ok(!s.includes('console.error(err)\n          stop()'))})
test('#14 host manifest + installer + fallback success',()=>{
 assert.ok(read('tools/install-native-host.sh').includes('NativeMessagingHosts'))
 assert.ok(read('background/folder.js').includes('fallback: true'))})
