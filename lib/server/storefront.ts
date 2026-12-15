import {cache} from 'react';
import {db} from './db.mjs';
import type {Product} from '../visuals';

export const catalog=cache(async():Promise<Product[]>=>{
  const {rows}=await db().query(`SELECT storefront AS product FROM ad_products
    WHERE published AND status='active' AND storefront IS NOT NULL
    ORDER BY (storefront->>'featured')::boolean DESC,
    array_position(ARRAY['PD01','PR01','MM01','ME01'],code),code`);
  return rows.map((row:{product:Product})=>row.product);
});
