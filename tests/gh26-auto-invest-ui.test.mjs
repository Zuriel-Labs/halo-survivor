import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('armor detail no longer exposes manual investment or spare-copy counts',()=>{
 const detail=src('js/ui/mastery-ui.js').split('function detail(')[1].split('/* Run summary')[0];
 assert.doesNotMatch(detail,/id="st-invest|stars\.left|stars\.need|stars\.confirm/);
 assert.doesNotMatch(src('js/ui/pc-ui.js'),/<h3>\$\{esc\(L\('panel\.copies'\)\)\}<\/h3>/);
});
