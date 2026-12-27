import test from 'node:test';
import assert from 'node:assert/strict';
import {partialReturnQuote,renegotiateBalance,manualSettlementAllowed} from '../lib/m06-policy.mjs';
const base={total:20000,received:18000,items:[{code:'A',quantity:4,price:5000,unitCost:2000}],selection:[{code:'A',quantity:1,condition:'quarantine'}]};
test('M06 política parcial calcula crédito e obrigação sem caixa',()=>{
 const q=partialReturnQuote(base);assert.equal(q.net,15000);assert.equal(q.refundDue,3000);assert.equal(q.remaining,0);assert.equal(q.restoredCost,0);
});
test('M06 bloqueia repetição, excesso, integral e custo desconhecido',()=>{
 for(const d of [{alreadyReturned:true},{selection:[{code:'A',quantity:5,condition:'resale'}]},{selection:[{code:'A',quantity:4,condition:'resale'}]},{items:[{...base.items[0],unitCost:null}]}])assert.equal(partialReturnQuote({...base,...d}),null);
});
test('M06 só repõe custo de peça apta',()=>assert.equal(partialReturnQuote({...base,selection:[{code:'A',quantity:1,condition:'resale'}]}).restoredCost,2000));
test('M06 renegociação apenas saldo sem juros ou descontos',()=>{
 const d={net:60000,received:20000,count:4,first:'2027-01-31'};
 assert.equal(renegotiateBalance(d).reduce((n,p)=>n+p.amount,0),40000);
 assert.equal(renegotiateBalance({...d,interest:1}),null);assert.equal(renegotiateBalance({...d,discount:1}),null);
});
test('M06 conta manual somente integral e cancelamento sem pagamento',()=>{
 assert.equal(manualSettlementAllowed({amount:500,requested:500}),true);
 assert.equal(manualSettlementAllowed({amount:500,requested:200}),false);
 assert.equal(manualSettlementAllowed({amount:500,paid:200,requested:0,cancel:true}),false);
 assert.equal(manualSettlementAllowed({amount:500,requested:0,cancel:true}),true);
});
