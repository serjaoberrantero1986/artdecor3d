import test from 'node:test';
import assert from 'node:assert/strict';
import {scaled,estimate} from '../lib/recipe.mjs';

test('Ficha técnica escala insumos ao milésimo e despesas ao centavo',()=>{
  assert.equal(scaled('1.250',3,2),'1,875');
  assert.equal(scaled('1',1,6),'0,167');
  assert.equal(scaled('101',1,2,0),'51');
  assert.equal(scaled('3',0,2),'');
});
test('Custo agrega frações antes de arredondar e não inventa preços',()=>{
  const line={quantity:'0,5',cost:101};
  assert.deepEqual(estimate([line,line],100,'2'),{total:201,unit:101});
  assert.equal(estimate([{...line,cost:null}],100,'2'),null);
  assert.equal(estimate([line],0,'0'),null);
});
