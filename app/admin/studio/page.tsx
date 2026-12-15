import {catalog} from '../../../lib/server/storefront';
import Studio from '../../studio';
export const dynamic='force-dynamic';
export default async function Page(){
  const products=await catalog();
  return <main className="shell admin-studio"><h1>Studio</h1>
    {products.length?<Studio products={products}/>:<p>Publique um modelo para iniciar um orçamento.</p>}
  </main>;
}
