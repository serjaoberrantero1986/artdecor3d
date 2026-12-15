import Home from './home';
import {catalog} from '../lib/server/storefront';
export const dynamic='force-dynamic';
export default async function Page(){
  const products=await catalog();
  if(!products.length)return <main className="shell account-shell"><h1>ArtDecor 3D</h1><p>Coleção em atualização.</p><a className="primary" href="/conta">Minha conta</a></main>;
  return <Home products={products}/>;
}
