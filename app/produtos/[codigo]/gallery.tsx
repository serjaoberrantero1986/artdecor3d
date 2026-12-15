'use client';
import { useState } from 'react';
import type { Media } from '../../../lib/visuals';
export default function Gallery({ media }: { media:Media[] }) {
 const [index,setIndex]=useState(0);
 const active=media[index]??media[0];
 return <div className="detail-gallery">
  <figure className="detail-main"><img key={active.src} src={active.src} alt={active.alt} fetchPriority="high"/><figcaption>{active.illustrative?'Imagem ilustrativa · recriação digital':'Fotografia real do produto'}<span>{index+1} / {media.length}</span></figcaption></figure>
  <div className="detail-thumbs" aria-label="Galeria de imagens">{media.map((m,i)=><button key={m.src} className={i===index?'selected':''} aria-pressed={i===index} onClick={()=>setIndex(i)}><img src={m.src} alt="" loading="lazy"/><span>{m.label}</span></button>)}</div>
  <p className="fineprint">{media.some(m=>m.illustrative)?'As imagens ilustrativas podem apresentar diferenças de relevo e acabamento.':'Fotografias do produto.'}</p>
 </div>;
}
