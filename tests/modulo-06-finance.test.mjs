import test from 'node:test';
import assert from 'node:assert/strict';
import {canReceive} from '../lib/order-finance.mjs';
test('MOD06 recebimento parcial e integral não excedem o saldo',()=>{
  assert.equal(canReceive(850,0,300),true);
  assert.equal(canReceive(850,300,550),true);
  assert.equal(canReceive(850,300,551),false);
  assert.equal(canReceive(850,850,1),false);
});
test('MOD06 centavos inválidos e totais acima do limite rejeitados',()=>{
  for(const x of [0,-1,1.5,'1',NaN,Infinity,Number.MAX_SAFE_INTEGER+1])assert.equal(canReceive(850,0,x),false);
  assert.equal(canReceive(0,0,1),false);
  assert.equal(canReceive(1000000000000,0,1),false);
  assert.equal(canReceive(850,-1,1),false);
  assert.equal(canReceive(850,851,1),false);
});
