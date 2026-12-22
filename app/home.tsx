'use client';
import { useEffect, useState } from 'react';
import {scene, type Product} from '../lib/visuals';
import Buy from './buy';
import {money} from '../lib/shop';
import {CartButton} from './shopping';
import {useAccount} from './account-context';
import { mediaFor } from '../lib/visuals';


const fmt = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
const dimensions = (p: Product) => `${fmt(p.width)} × ${fmt(p.height)} cm`;
const category = (p: Product) => p.category;
function Icon({ name, size = 20 }: { name: string; size?: number }) {
 const paths: Record<string, React.ReactNode> = {
  arrow: <><path d="M5 12h14M13 6l6 6-6 6"/></>,
  bag: <><path d="M5 7h14l1 14H4L5 7Z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/></>,
  menu: <path d="M4 6h16M4 12h16M4 18h16"/>, close: <path d="m6 6 12 12M18 6 6 18"/>,
  grid: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
  ruler: <><path d="m3 16 13-13 5 5L8 21l-5-5Z"/><path d="m12 7 3 3M8 11l3 3M5 14l3 3"/></>,
  truck: <><path d="M3 5h12v12H3zM15 9h4l3 4v4h-7"/><circle cx="7" cy="18" r="2"/><circle cx="18" cy="18" r="2"/></>,
  box: <><path d="m3 7 9-4 9 4v10l-9 4-9-4V7ZM3 7l9 4 9-4M12 11v10"/></>,
  zoom: <><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5M7 10h6M10 7v6"/></>,
  check: <path d="m5 12 4 4L19 6"/>, chat: <path d="M20 11a8 8 0 0 1-8 8 9 9 0 0 1-4-.9L3 20l1.8-5A8 8 0 1 1 20 11Z"/>,
 };
 return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] || paths.arrow}</svg>;
}
export default function Home({products}:{products:Product[]}) {
 const {user}=useAccount();
 const [filter,setFilter]=useState('all'),[heroIndex,setHeroIndex]=useState(0),[menu,setMenu]=useState(false);
 const highlights=products.some(p=>p.featured)?products.filter(p=>p.featured):products.slice(0,4);
 const featured=highlights[heroIndex]??highlights[0];
 const featuredMedia=scene(featured);
 useEffect(()=>{const els=document.querySelectorAll<HTMLElement>('[data-reveal]');if(!('IntersectionObserver' in window)||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;const observer=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){(e.target as HTMLElement).dataset.visible='true';observer.unobserve(e.target);}}, {threshold:.12});els.forEach(el=>{el.dataset.animate='true';observer.observe(el);});return()=>observer.disconnect();},[filter]);
 return <>
  <a className="skip-link" href="#inicio">Ir para conteúdo</a>
  <header className="site-header"><div className="header-inner"><a href="#inicio" aria-label="ArtDecor 3D — início" className="brand"><img className="logo" src="/images/logo.png" alt="ArtDecor 3D Artefatos Decorativos"/></a><button className="menu-toggle icon-button" aria-expanded={menu} aria-controls="main-nav" aria-label={menu?'Fechar menu':'Abrir menu'} onClick={()=>setMenu(v=>!v)}><Icon name={menu?'close':'menu'}/></button><nav id="main-nav" className={menu?'nav open':'nav'} aria-label="Navegação principal"><a href="#produtos" onClick={()=>setMenu(false)}>Coleção</a><a href="/studio" onClick={()=>setMenu(false)}>Studio</a><a href="#inspiracoes" onClick={()=>setMenu(false)}>Inspirações</a><a href="#sobre" onClick={()=>setMenu(false)}>Sobre</a><a href="/conta" onClick={()=>setMenu(false)}>{user?'Minha conta':'Entrar'}</a><CartButton onOpen={()=>setMenu(false)}/></nav></div></header>
  <main id="inicio" className="shell">
   <section className="hero editorial-hero" aria-labelledby="hero-title">
    <div className="hero-copy"><span className="eyebrow"><i/> FABRICAÇÃO PRÓPRIA · SALTO DE PIRAPORA/SP</span><h1 id="hero-title">Onde a arte<br/><em>ganha forma.</em></h1><p>O relevo transforma a luz. A textura transforma o espaço. Descubra nossa coleção de placas de gesso e molduras decorativas.</p><div className="actions"><a className="primary" href="#produtos">Explorar coleção <Icon name="arrow"/></a><a className="secondary" href="/studio">Simular meu ambiente <Icon name="ruler"/></a></div><div className="hero-caption"><span className="mini-line"/> DESIGN · TEXTURA · PERSONALIDADE</div></div>
    <div className="hero-scene"><img key={featured.id} src={featuredMedia.src} alt={featuredMedia.alt} fetchPriority="high"/><span className="scene-disclaimer">{featuredMedia.illustrative?'SIMULAÇÃO DIGITAL':'FOTOGRAFIA REAL'}</span><div className="scene-overlay"/><div className="scene-caption"><span className="eyebrow">COLEÇÃO / {featured.id}</span><h3>{featured.name}</h3><p>{dimensions(featured)} · {featured.material}</p><a href={`/produtos/${featured.id.toLowerCase()}`} className="scene-link">Conhecer modelo <Icon name="arrow" size={17}/></a></div><div className="scene-controls" aria-label="Selecionar ambiente">{highlights.map((p,i)=><button key={p.id} aria-pressed={i===heroIndex} aria-label={`Exibir ${p.name}`} onClick={()=>setHeroIndex(i)} className={i===heroIndex?'active':''}>0{i+1}</button>)}</div></div>
   </section>
   <div className="strip" data-reveal><div><Icon name="grid" size={25}/><span><b>Fabricação própria</b><small>Peças em gesso decorativo</small></span></div><div><Icon name="truck" size={25}/><span><b>Entrega regional</b><small>Condições sob consulta</small></span></div><div><Icon name="box" size={25}/><span><b>Retirada combinada</b><small>Em Salto de Pirapora/SP</small></span></div></div>
   <section id="produtos" data-reveal><div className="section-head"><div><span className="eyebrow">01 / COLEÇÃO</span><h2>Texturas que definem <em>espaços.</em></h2></div><p>Conheça os modelos da nossa coleção. Use a calculadora ou o Studio para estimar as peças do seu projeto.</p></div><div className="filters" aria-label="Filtrar coleção">{[['all','Todos os modelos'],['area','Placas'],['linear','Molduras']].map(([value,label])=><button key={value} className={filter===value?'filter active':'filter'} aria-pressed={filter===value} onClick={()=>setFilter(value)}>{label}</button>)}</div><div className="catalog">{products.filter(p=>filter==='all'||p.type===filter).map(p=><article key={p.id} className="product-card"><a className={`product-image ${p.type}`} href={`/produtos/${p.id.toLowerCase()}`} aria-label={`Conhecer ${p.name}`}><img src={mediaFor(p)[0].src} alt={mediaFor(p)[0].alt} loading="lazy"/><span className="media-note">{mediaFor(p)[0].illustrative?'Imagem ilustrativa':'Fotografia real'}</span><span className="zoom-icon"><Icon name="arrow" size={18}/></span></a><div className="product-info"><div className="product-tag"><small>{p.id}</small><span>{p.material}</span></div><h3>{p.name}</h3><p className="dimensions">{dimensions(p)}</p><p>{p.description}</p><strong>{money(p.price)}{p.price?" / peça":""}</strong><Buy products={[p]}/><div className="product-actions"><a className="text-button" href={`/produtos/${p.id.toLowerCase()}`}>Ver detalhes</a><a className="secondary" href={`/produtos/${p.id.toLowerCase()}#calcular`}>Calcular <Icon name="arrow" size={16}/></a></div></div></article>)}</div></section>
   <section id="inspiracoes" className="inspiration" data-reveal><div className="section-head"><div><span className="eyebrow">02 / INSPIRAÇÕES</span><h2>Um espaço.<br/><em>Novas possibilidades.</em></h2></div><p>Explore as texturas e os acabamentos de cada modelo.</p></div><div className="inspiration-grid">{products.map(p=><a className="inspiration-card" key={p.id} href={`/produtos/${p.id.toLowerCase()}`}><img src={scene(p).src} alt={scene(p).alt} loading="lazy"/><span className="scene-disclaimer">{scene(p).illustrative?'SIMULAÇÃO DIGITAL':'FOTOGRAFIA REAL'}</span><div><span className="eyebrow">{p.id} / {category(p)}</span><h3>{p.name}</h3><span className="scene-link">Explorar acabamento <Icon name="arrow" size={17}/></span></div></a>)}</div></section>
   <section id="sobre" className="about" data-reveal><div><span className="eyebrow">03 / NOSSA ESSÊNCIA</span><h2>Arte em <em>cada detalhe.</em></h2><p>A ArtDecor 3D desenvolve placas de gesso e molduras decorativas para valorizar ambientes. Fabricamos em Salto de Pirapora/SP, com entrega regional e retirada mediante combinação.</p><a className="secondary" href="https://wa.me/5515997781470" target="_blank" rel="noreferrer">Conversar com a ArtDecor <Icon name="arrow"/></a></div><div className="about-mark"><img src="/images/logo.png" alt="ArtDecor 3D"/><span>Onde a arte ganha forma.</span></div></section>
  </main><footer><div className="footer-inner"><a href="#inicio"><img className="logo" src="/images/logo.png" alt="ArtDecor 3D — início"/></a><div>Salto de Pirapora/SP<br/><a href="mailto:artdecor3d@gmail.com">artdecor3d@gmail.com</a></div><a href="https://wa.me/5515997781470" target="_blank" rel="noreferrer">WhatsApp (15) 99778-1470</a></div></footer>
 </>;
}
