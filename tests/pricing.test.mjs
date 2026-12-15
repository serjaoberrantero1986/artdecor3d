import test from 'node:test';
import assert from 'node:assert/strict';
import {calculatePrice,simulateDiscount} from '../lib/pricing.mjs';
const unit={mode:'unit',unit:'4,00',fixed:'0',tax:'0',payment:'0',commission:'0',margin:'30',price:''};
const batch={...unit,mode:'batch',produced:'20',lost:'2',material:'30',labor:'20',energy:'5',packaging:'5',overhead:'10'};
test('margem sobre venda e arredondamento conservador',()=>{
  assert.equal(calculatePrice(unit).suggested,572);
  assert.equal(calculatePrice({...unit,margin:'50'}).price,800);
});
test('perdas entram uma vez, sem arredondar antes da divisão',()=>{
  const r=calculatePrice(batch);
  assert.equal(r.good,18);
  assert.equal(r.suggested,556);
  assert.equal(calculatePrice({...batch,margin:'50'}).price,778);
});
test('taxas sobre venda, despesa fixa e desconto sem alterar preço',()=>{
  const r=calculatePrice({...unit,fixed:'0.50',payment:'5',commission:'5',price:'10'});
  assert.equal(r.minimum,500);
  assert.equal(r.suggested,750);
  assert.equal(r.profit,450);
  assert.equal(r.margin,45);
  assert.equal(simulateDiscount(r,'50').loss,false);
  assert.equal(simulateDiscount(r,'51').loss,true);
  assert.equal(r.price,1000);
});
test('bloqueia dados ausentes, frações de centavo, lote perdido e margem impossível',()=>{
  for(const input of [{...unit,tax:''},{...unit,unit:'0.001'},{...batch,lost:'20'},{...unit,margin:'95',tax:'5'}])
    assert.throws(()=>calculatePrice(input));
});
test('ficha preserva frações do custo, aplica taxas e mantém o desconto seguro',()=>{
  const r=calculatePrice({...unit,mode:'recipe',millis:'312500',produced:'2',tax:'10',margin:'40',price:'4'});
  assert.equal(r.cost,156.25);
  assert.equal(r.minimum,174);
  assert.equal(r.suggested,313);
  assert.equal(r.profit,203.75);
  assert.equal(r.margin,50.9375);
  assert.equal(simulateDiscount(r,String(r.discount)).loss,false);
});
