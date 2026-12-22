import test from 'node:test';
import assert from 'node:assert/strict';
import {batchYield,scaled,estimate} from '../lib/recipe.mjs';
import {materialPlan} from '../lib/production-plan.mjs';

test('MOD04 rendimento bruto, perdas inteiras e perda total',()=>{
  assert.deepEqual(batchYield('10','2'),{gross:10,lost:2,good:8});
  assert.deepEqual(batchYield('2','2'),{gross:2,lost:2,good:0});
  for(const [total,lost] of [['0','0'],['2','3'],['2','-1'],['2','0.5'],['2.5','1'],[2,'1'],['10000000','0']])assert.equal(batchYield(total,lost),null);
});
test('MOD04 custo desconhecido ou inválido não vira valor fictício',()=>{
  for(const cost of [null,-1,1.5,Infinity,Number.MAX_SAFE_INTEGER+1])assert.equal(estimate([{quantity:'1',cost}],0,'1'),null);
  assert.equal(scaled('1.2345',1,1),'');
  assert.equal(scaled('1',1,0),'');
  assert.equal(scaled('1.000',3,2),'1,5');
  assert.equal(scaled('9999999.999',9999999,1),'99999989990000,001');
});
test('MOD04 previsão soma fichas fixadas, exclui encerradas e indica faltas',()=>{
  const items=[{id:'m',name:'Insumo fictício',unit:'kg',active:true,tracked:true,balance:'0.500'}];
  const recipes=[{product:'p',version:1,pieces:2,inputs:[{item:'m',quantity:'0.5'}]},
    {product:'p',version:2,pieces:2,inputs:[{item:'m',quantity:'1'}]}];
  const jobs=[{stage:'planned',product:'p',version:1,planned:2},{stage:'started',product:'p',version:2,planned:1},
    {stage:'done',product:'p',version:2,planned:20},{stage:'cancelled',product:'p',version:1,planned:20},
    {stage:'drying',product:'p',version:null,planned:1}];
  const r=materialPlan(jobs,recipes,items);
  assert.equal(r.pending,1);assert.deepEqual(r.rows,[{id:'m',name:'Insumo fictício',unit:'kg',active:true,tracked:true,required:'1',balance:'0,5',shortage:'0,5'}]);
  assert.equal(materialPlan(jobs,recipes,[{...items[0],tracked:false}]).pending,3);
});
