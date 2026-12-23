import test from 'node:test';
import assert from 'node:assert/strict';
import {canSupply,availability,stockLock} from '../lib/server/order-stock.mjs';
test('MOD05 disponibilidade agrega demanda repetida, recusa saldo insuficiente e quantidades inválidas',()=>{
  const stock=new Map([['A',{available:3}],['B',{available:1}]]);
  assert.equal(canSupply([{code:'A',quantity:2},{code:'A',quantity:1},{code:'B',quantity:1}],stock),true);
  assert.equal(canSupply([{code:'A',quantity:2},{code:'A',quantity:2}],stock),false);
  for(const q of [0,-1,1.5,'1',NaN,Infinity,Number.MAX_SAFE_INTEGER+1])assert.equal(canSupply([{code:'A',quantity:q}],stock),false);
  assert.equal(canSupply([{code:'missing',quantity:1}],stock),false);
});
test('MOD05 parâmetros de reserva: compromissos ativos, exclusão do próprio pedido e prioridade de pronta entrega',async()=>{
  const calls=[],c={query:async(sql,args)=>{calls.push({sql,args});return {rows:[{code:'A',physical:5,reserved:2,available:3,shortage:0}]}}};
  await stockLock(c);
  assert.match(calls[0].sql,/pg_advisory_xact_lock\(38008\)/);
  const result=await availability(c,['A'],'00000000-0000-0000-0000-000000000001',true);
  assert.deepEqual(calls[1].args,[['A'],'00000000-0000-0000-0000-000000000001',['confirmed','preparing','ready'],true]);
  assert.match(calls[1].sql,/o.status='ready' OR l->>'availability'='ready'/);
  assert.equal(result.get('A').available,3);
});
