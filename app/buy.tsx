'use client';
import {Add} from './shopping';
import type {Product} from '../lib/visuals';

export default function Buy({products,counts}:{products:Product[];counts?:Record<string,number>}){
  const [p]=products;
  return p.price?<Add code={p.id} quantity={counts?.[p.id]??1} price={p.price}/>:null;
}
