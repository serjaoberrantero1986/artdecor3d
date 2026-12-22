import test from 'node:test';
import assert from 'node:assert/strict';
import {calculatePrice,MAX_PRICE_CENTS} from '../lib/pricing.mjs';
import {evaluate} from '../lib/server/profit.mjs';
const unit={mode:'unit',unit:'4',fixed:'0',tax:'0',payment:'0',commission:'0',margin:'20',price:''};
const batch={...unit,mode:'batch',produced:'10',lost:'2',material:'8',labor:'4',energy:'2',packaging:'2',overhead:'0'};
const row={id:'synthetic',code:'TEST',name:'Produto fictício',internal:'500',visible:null,version:null,inputs:unit};
test('MOD03 limites monetários comuns a todos os modos, antes de converter BigInt',()=>{
  assert.equal(calculatePrice({...unit,unit:'99999999.99',margin:'0'}).price,MAX_PRICE_CENTS);
  for(const x of [
    {...unit,unit:'99999999.99',margin:'99.99'},
    {...unit,unit:'99999999.99',fixed:'1',margin:'0'},
    {...batch,material:'99999999.99',produced:'1',lost:'0'},
    {...unit,mode:'recipe',millis:'9999999999999999999',produced:'1'},
    {...unit,mode:'recipe',millis:1000,produced:'1'},
    {...unit,mode:'recipe',millis:'9999999999999',produced:'1',margin:'99.99'}
  ])assert.throws(()=>calculatePrice(x));
});
test('MOD03 custo manual unitário sem ficha tem rentabilidade, preço publicado prevalece',()=>{
  const r=evaluate({...row,visible:'450'});
  assert.equal(r.costBasis,'manual-unit');assert.equal(r.internal,500);assert.equal(r.visible,450);
  assert.equal(r.result.cost,400);assert.equal(r.result.profit,50);assert.equal(r.alert,true);
  assert.equal(evaluate(row).alert,false);
  assert.equal(evaluate({...row,visible:'350'}).result.profit,-50);
});
test('MOD03 custo manual por lote considera perdas, não assume atualização de compra',()=>{
  const r=evaluate({...row,inputs:batch,internal:'250'});
  assert.equal(r.costBasis,'manual-batch');assert.equal(r.result.good,8);
  assert.equal(r.result.cost,200);assert.equal(r.result.margin,20);assert.equal(r.drop,null);
});
test('MOD03 sem preço ou custo válido permanece pendente, sem estimativa fabricada',()=>{
  assert.equal(evaluate({...row,internal:null}).result,undefined);
  assert.equal(evaluate({...row,inputs:null}).result,undefined);
  assert.equal(evaluate({...row,inputs:{...unit,unit:''}}).result,undefined);
  assert.equal(evaluate({...row,version:1,lines:[{name:'Insumo',active:true,cost:null}]}).result,undefined);
  assert.equal(evaluate({...row,version:1,lines:null}).result,undefined);
});
test('MOD03 ficha atual prevalece sobre custo manual antigo quando completa',()=>{
  const p={...row,version:1,pieces:2,extra:0,lines:[{name:'Insumo fictício',active:true,cost:300,quantity:'1',changed:'2026-01-01'}],result:calculatePrice(unit)};
  const r=evaluate(p);assert.equal(r.costBasis,'recipe');assert.equal(r.cost,150);
  assert.equal(r.source.recipeVersion,'1');assert.equal(r.result.price,500);
});
