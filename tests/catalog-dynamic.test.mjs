import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateSurface,summarizeProject} from '../lib/studio.mjs';
import {validQuote,validProject,cleanProject} from '../lib/server/validation.mjs';

const model={id:'TEST01',type:'area',width:50,height:25,name:'Modelo de teste'};
const surface={id:'s',name:'Parede',code:model.id,width:'2',height:'1',deduction:'0',reserve:0,mode:'direct',openings:[],color:'#ffffff'};
const project={id:'p',name:'Teste',rooms:[{name:'Sala',id:'r',surfaces:[surface]}]};
test('catálogo publicado alimenta cálculo, validação e orçamento',()=>{
  const allowed=new Set([model.id]);
  assert.equal(summarizeProject(project,[model]).totals.TEST01,16);
  assert.ok(validQuote({TEST01:16},allowed));
  assert.ok(validProject(project,allowed));
  assert.equal(validProject(project,new Set()),false);
  assert.equal(validQuote({TEST01:16},new Set()),false);
});
test('projeto mantém medidas antigas e o servidor descarta medidas enviadas pelo cliente',()=>{
  const saved={...surface,model};
  assert.equal(calculateSurface(saved,[]).quantity,16);
  assert.equal(calculateSurface(surface,[{...model,width:100}]).quantity,8);
  const payload=structuredClone(project);
  payload.rooms[0].surfaces[0]=saved;
  assert.equal(cleanProject(payload,new Set([model.id])).rooms[0].surfaces[0].model,undefined);
});
test('paginação recusa grades excessivas antes de percorrer as posições',()=>{
  assert.throws(()=>calculateSurface(surface,[{...model,width:0.01,height:0.01}]),/Divida/);
});
