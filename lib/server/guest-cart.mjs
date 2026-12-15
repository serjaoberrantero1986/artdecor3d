import {cookies} from 'next/headers';
import {newToken,digest} from './security.mjs';
import {HttpError} from './http.mjs';

const key='artdecor_guest';
export async function guestKey(create=false){
  const jar=await cookies();
  const token=jar.get(key)?.value;
  if(token&&/^[a-f0-9]{64}$/.test(token))return digest(token);
  if(!create)return null;
  const next=newToken();
  jar.set(key,next,{httpOnly:true,path:'/',sameSite:'lax',secure:process.env.APP_ORIGIN?.startsWith('https://'),maxAge:604800});
  return digest(next);
}
export async function mergeGuest(c,owner){
  const hash=await guestKey();
  if(!hash)return;
  const {rows:[guest]}=await c.query('DELETE FROM ad_guest_carts WHERE token_hash=$1 AND expires_at>now() RETURNING items',[hash]);
  if(!guest)return;
  await c.query('INSERT INTO ad_carts(owner_id) VALUES($1) ON CONFLICT DO NOTHING',[owner]);
  const {rows:[cart]}=await c.query('SELECT items FROM ad_carts WHERE owner_id=$1 FOR UPDATE',[owner]);
  for(const [code,n] of Object.entries(guest.items)){
    cart.items[code]=(cart.items[code]??0)+n;
  }
  if(Object.keys(cart.items).length>100||Object.values(cart.items).some(n=>n>1000000))
    throw new HttpError(409,'Reduza os itens do carrinho antes de entrar. O limite da conta seria excedido.');
  await c.query('UPDATE ad_carts SET items=$2,revision=revision+1 WHERE owner_id=$1',[owner,cart.items]);
}
export async function clearGuest(){
  const jar=await cookies();
  if(jar.has(key))jar.delete(key);
}
