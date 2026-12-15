import test from 'node:test';
import assert from 'node:assert/strict';
import {parseAmount,saleTotals} from '../lib/pos.mjs';

test('PDV calcula o desconto sobre o subtotal e mantém a soma das linhas',()=>{
  const single=saleTotals([{price:425,quantity:2}],1000);
  assert.deepEqual(single,{subtotal:850,total:765,amounts:[765]});
  const split=saleTotals([{price:425,quantity:1},{price:425,quantity:1}],1000);
  assert.equal(split.total,765);
  assert.equal(split.amounts.reduce((sum,n)=>sum+n,0),765);
});
test('PDV aceita vírgula e ponto e rejeita valores negativos e frações de centavo',()=>{
  assert.equal(parseAmount('10,05'),1005);
  assert.equal(parseAmount('10.5'),1050);
  assert.equal(parseAmount('-1'),-1);
  assert.equal(parseAmount('1,001'),-1);
});
