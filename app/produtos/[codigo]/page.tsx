import Calculator from '../../calculator';
import {CartButton} from '../../shopping';
import {money} from '../../../lib/shop';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {catalog} from '../../../lib/server/storefront';
import { category, dimensions, mediaFor } from '../../../lib/visuals';
import Gallery from './gallery';
type Props={params:Promise<{codigo:string}>};
export const dynamic='force-dynamic';
export async function generateMetadata({params}:Props):Promise<Metadata>{const products=await catalog();const {codigo}=await params;const p=products.find(p=>p.id.toLowerCase()===codigo.toLowerCase());return p?{title:`${p.name} (${p.id}) | ArtDecor 3D`,description:`${p.description} ${dimensions(p)}. Conheça o produto e calcule seu projeto.`}:{title:'Produto não encontrado | ArtDecor 3D'};}
export default async function ProductPage({params}:Props){
 const products=await catalog();const {codigo}=await params;
 const p=products.find(p=>p.id.toLowerCase()===codigo.toLowerCase());if(!p)notFound();
 const isArea=p.type==='area';const coverage=isArea?p.width*p.height/10000:p.width/100;
 return <><header className="site-header"><div className="header-inner"><a href="/"><img className="logo" src="/images/logo.png" alt="ArtDecor 3D"/></a><div className="product-public-nav"><a className="secondary" href="/#produtos">Coleção</a><a className="secondary" href="/studio">Studio</a><CartButton/></div></div></header>
 <main className="shell detail-page"><div className="breadcrumb"><a href="/">Início</a> / <a href="/#produtos">Coleção</a> / {p.id}</div>
 <div className="detail-grid"><Gallery media={mediaFor(p)}/><div className="detail-copy"><span className="eyebrow">{p.id} / {category(p)}</span><h1>{p.name}</h1><p className="detail-description">{p.description}</p><div className="detail-spec"><span className="eyebrow">FICHA TÉCNICA</span><dl><div><dt>Dimensões</dt><dd>{dimensions(p)}</dd></div><div><dt>Material</dt><dd>{p.material}</dd></div><div><dt>Indicação</dt><dd>{p.application||'Sob consulta'}</dd></div><div><dt>Cobertura teórica por peça</dt><dd>{coverage.toLocaleString('pt-BR',{maximumFractionDigits:4})} {isArea?'m²':'m linear'}</dd></div><div><dt>Preço</dt><dd>{money(p.price)}{p.price?" / peça":""}</dd></div></dl></div><p className="fineprint">Entrega regional e retirada em Salto de Pirapora/SP mediante combinação. Frete e prazos sob consulta.</p></div></div>
 <Calculator product={p}/><p className="fineprint">Quer calcular vários ambientes? <a className="secondary" href="/studio">Abrir Studio</a></p>
 <section className="related"><div className="section-head"><div><span className="eyebrow">EXPLORE A COLEÇÃO</span><h2>Outras <em>possibilidades.</em></h2></div></div><div className="catalog">{products.filter(q=>q.id!==p.id).map(q=><article className="product-card" key={q.id}><a className={`product-image ${q.type}`} href={`/produtos/${q.id.toLowerCase()}`}><img src={mediaFor(q)[0].src} alt={mediaFor(q)[0].alt} loading="lazy"/><span className="media-note">{mediaFor(q)[0].illustrative?'Imagem ilustrativa':'Fotografia real'}</span></a><div className="product-info"><small>{q.id}</small><h3>{q.name}</h3><p>{dimensions(q)}</p><a className="secondary" href={`/produtos/${q.id.toLowerCase()}`}>Conhecer modelo →</a></div></article>)}</div></section></main><footer><div className="footer-inner"><a href="/"><img className="logo" src="/images/logo.png" alt="ArtDecor 3D"/></a><span>Salto de Pirapora/SP</span><a href="mailto:artdecor3d@gmail.com">artdecor3d@gmail.com</a></div></footer></>;
}
