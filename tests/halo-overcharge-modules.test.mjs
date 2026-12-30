import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
const dir=new URL('../assets/mega/modules/',import.meta.url);
const manifest=JSON.parse(readFileSync(new URL('manifest.json',dir),'utf8'));
const G={};vm.runInNewContext(readFileSync(new URL('../js/ui/mega-visual-assets.js',import.meta.url),'utf8'),{G});
test('the approved native raster package maps all nine module types and exact dimensions',()=>{
 assert.equal(manifest.assets.length,27);
 assert.equal(new Set(manifest.assets.map(x=>x.sha256)).size,27);
 assert.equal(new Set(manifest.assets.map(x=>x.type)).size,9);
 for(const asset of manifest.assets){
  const b=readFileSync(new URL(asset.file,dir));
  assert.equal(b.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.equal(b.readUInt32BE(16),asset.size);assert.equal(b.readUInt32BE(20),asset.size);
  assert.equal(b[25],6,'RGBA PNG');
  assert.equal(createHash('sha256').update(b).digest('hex'),asset.sha256);
  assert.equal(G.MegaVisualAssets.stone(asset.type,asset.size),'assets/mega/modules/'+asset.file);
 }
 for(const size of [24,32,48])assert.equal(G.MegaVisualAssets.universal(size),G.MegaVisualAssets.stone('universal',size));
 for(const invalid of ['regional:galar','regional:unknown','constructor','__proto__',null])assert.equal(G.MegaVisualAssets.stone(invalid,24),null);
 assert.equal(G.MegaVisualAssets.stone('universal',64),null);
});
