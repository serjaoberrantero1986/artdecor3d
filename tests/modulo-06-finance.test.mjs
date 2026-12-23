import test from 'node:test';
import assert from 'node:assert/strict';
import {canReceive,canRefund,installmentPlan,allocateInstallments} from '../lib/order-finance.mjs';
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

test('MOD06 plano preserva centavos, dia e mês, e aloca recebimento sem duplicar',()=>{
  const p=installmentPlan(850,3,'2027-01-31');assert.deepEqual(p,[{due:'2027-01-31',amount:284},{due:'2027-02-28',amount:283},{due:'2027-03-31',amount:283}]);
  assert.deepEqual(allocateInstallments(p,300).map(i=>i.remaining),[0,267,283]);
  assert.equal(installmentPlan(2,3,'2027-01-31'),null);assert.equal(installmentPlan(850,25,'2027-01-31'),null);assert.equal(installmentPlan(850,3,'2027-02-30'),null);
});
test('MOD06 reembolso limitado ao recebido líquido',()=>{assert.equal(canRefund(200,200),true);assert.equal(canRefund(200,201),false);assert.equal(canRefund(0,1),false);assert.equal(canRefund(200,-1),false)});
