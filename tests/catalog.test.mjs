import test from 'node:test';
import assert from 'node:assert/strict';
import { products, calculate } from '../lib/catalog.mjs';
test('four approved products',()=>assert.equal(products.length,4));
test('Diamante area with reserve',()=>assert.equal(calculate(products[0],4,2.7,0,10).quantity,83));
test('Ripado area and deduction',()=>assert.equal(calculate(products[1],3,2,1,10).quantity,37));
test('linear molding',()=>assert.equal(calculate(products[2],10,1,0,10).quantity,23));
test('exact piece boundary',()=>assert.equal(calculate(products[0],.38,.38,0,0).quantity,1));
test('invalid data rejected',()=>{for(const v of [[0,2,0,10],[3,2,6,10],[3,2,0,31],[NaN,2,0,10]])assert.throws(()=>calculate(products[0],...v));});
