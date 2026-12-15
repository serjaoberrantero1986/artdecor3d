import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { products } from '../lib/catalog.mjs';
for(const p of products) test(`Imagens individuais ${p.id}`,()=>{
 for(const f of ['catalogo','ambiente','detalhe','real-1','real-2','real-3']){
  const path=new URL(`../public/images/premium/${p.id.toLowerCase()}/${f}.webp`,import.meta.url);
  assert.ok(existsSync(path),`${p.id}/${f} ausente`);assert.ok(statSync(path).size>1000);
 }
});
