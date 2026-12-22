import type {Metadata} from 'next';
import Studio from '../studio';
import {catalog} from '../../lib/server/storefront';

export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Studio de projetos | ArtDecor 3D',description:'Calcule materiais e visualize placas e molduras decorativas em seus ambientes.'};

export default async function PublicStudio(){
 const products=await catalog();
 return <>
   <a className="skip-link" href="#studio-content">Ir para o Studio</a>
   <header className="site-header"><div className="header-inner"><a href="/" aria-label="ArtDecor 3D — início"><img className="logo" src="/images/logo.png" alt="ArtDecor 3D"/></a><div className="product-public-nav"><a className="secondary" href="/#produtos">Coleção</a><a className="secondary" href="/conta">Minha conta</a></div></div></header>
   <main className="shell public-studio" id="studio-content"><span className="eyebrow">ARTDECOR / STUDIO</span><h1>Imagine seu <em>ambiente.</em></h1>
     <p className="fineprint">Planeje paredes e molduras, visualize a distribuição e estime quantidades. Valores sujeitos a confirmação; compras online em preparação.</p>
     {products.length?<Studio products={products} publicMode/>:<p>Catálogo em atualização. <a className="secondary" href="/">Voltar à coleção</a></p>}
   </main>
 </>;
}
