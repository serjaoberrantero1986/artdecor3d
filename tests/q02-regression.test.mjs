import test from 'node:test';
import assert from 'node:assert/strict';
import {calculatePrice,simulateDiscount} from '../lib/pricing.mjs';
import {lotMillis,estimate} from '../lib/recipe.mjs';
import {parseAmount,saleTotals} from '../lib/pos.mjs';
import {validPassword,allowedOrigin,canManage,canViewUsers} from '../lib/server/security.mjs';
import {validRevision,validQuote,validId} from '../lib/server/validation.mjs';

const money=n=>(n/100).toFixed(2);
const input={mode:'unit',unit:'4',fixed:'0',tax:'0',payment:'0',commission:'0',margin:'30',price:''};
test('Q02 preço unitário: mínimo e margem são os menores centavos admissíveis',()=>{
  for(const cost of [1,2,99,100,425,99999]) for(const fixed of [0,1,35]) for(const rates of [0,1,1250,3333]) for(const target of [0,1,3000,5000]){
    const r=calculatePrice({...input,unit:money(cost),fixed:money(fixed),tax:money(rates),margin:money(target)});
    const numerator=BigInt(cost+fixed)*10000n;
    for(const [price,denominator] of [[r.minimum,10000-rates],[r.suggested,10000-rates-target]]){
      assert.ok(Number.isSafeInteger(price));
      assert.ok(BigInt(price)*BigInt(denominator)>=numerator);
      assert.ok(BigInt(price-1)*BigInt(denominator)<numerator);
    }
    assert.ok(r.suggested>=r.minimum);
  }
});
test('Q02 preço abaixo do custo preserva prejuízo e não oferece desconto seguro',()=>{
  const r=calculatePrice({...input,unit:'4',price:'3.99'});
  assert.equal(r.minimum,400);assert.equal(r.profit,-1);assert.equal(r.discount,0);
  assert.deepEqual(simulateDiscount(r,'0'),{price:399,loss:true});
});
test('Q02 taxas e margem limítrofes; desconto e modos inválidos',()=>{
  assert.equal(calculatePrice({...input,unit:'0.01',margin:'99.99'}).suggested,10000);
  for(const x of [{...input,margin:'100'},{...input,mode:'other'},{...input,price:'0'},{...input,payment:'-1'}])assert.throws(()=>calculatePrice(x));
  const r=calculatePrice(input);
  for(const d of ['100','-1','1.001',''])assert.throws(()=>simulateDiscount(r,d));
});
test('Q02 ficha técnica agrega milésimos e recusa consumo inválido',()=>{
  const lines=[{quantity:'0,001',cost:101},{quantity:'0.002',cost:199}];
  assert.equal(lotMillis(lines,1,'2'),'1499');
  assert.deepEqual(estimate(lines,1,'2'),{total:1,unit:1});
  for(const q of ['0','-1','0.0001',''])assert.equal(lotMillis([{quantity:q,cost:100}],0,'1'),null);
  assert.equal(lotMillis([],0,'1'),null);assert.equal(lotMillis(lines,-1,'1'),null);
});
test('Q02 PDV: desconto em centavos independe da divisão das linhas',()=>{
  for(const price of [1,3,99,425])for(const rate of [0,1,3333,5000,9999]){
    const lines=[{price,quantity:1},{price,quantity:2},{price,quantity:4}];
    const r=saleTotals(lines,rate),one=saleTotals([{price,quantity:7}],rate);
    const expected=price*7-Math.floor((price*7*rate+5000)/10000);
    assert.equal(r.subtotal,price*7);assert.equal(r.total,expected);
    assert.equal(r.total,one.total);assert.equal(r.amounts.reduce((a,b)=>a+b,0),r.total);
    assert.ok(r.amounts.every(n=>Number.isSafeInteger(n)&&n>=0));
  }
});
test('Q02 PDV parser: centavos e limite textual',()=>{
  assert.equal(parseAmount('9999999999,99'),999999999999);
  assert.equal(parseAmount('0.01'),1);
  for(const v of ['10000000000','1e3','1.234',' 1','NaN',null])assert.equal(parseAmount(v),-1);
});
test('Q02 segurança: limites de senha em bytes UTF-8 e papéis desconhecidos',()=>{
  assert.equal(validPassword('a'.repeat(14)),false);
  assert.equal(validPassword('a'.repeat(15)),true);
  assert.equal(validPassword('é'.repeat(128)),true);
  assert.equal(validPassword('é'.repeat(129)),false);
  for(const role of [null,'ADMIN','__proto__','administrator',{}]){
    assert.equal(canManage(role),false);assert.equal(canViewUsers(role),false);
  }
});
test('Q02 segurança: origem e limites de identificador/revisão/orçamento',()=>{
  for(const v of ['https://example.invalid.evil.test','null','https://example.invalid:444','https://example.invalid/path',null])assert.equal(allowedOrigin(v,'https://example.invalid'),false);
  assert.equal(allowedOrigin('https://example.invalid','https://example.invalid/path'),true);
  assert.equal(validRevision(2147483646),true);assert.equal(validRevision(2147483647),false);
  assert.equal(validQuote({PD01:10000000}),true);assert.equal(validQuote({PD01:10000001}),false);
  assert.equal(validId('a'.repeat(100)),true);assert.equal(validId('a'.repeat(101)),false);assert.equal(validId('../x'),false);
});
