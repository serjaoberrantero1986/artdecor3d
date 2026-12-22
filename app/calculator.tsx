'use client';
import {useState} from 'react';
import type {Product} from '../lib/visuals';
import {scene} from '../lib/visuals';
import {calculateSurface,type Surface,type Result,type Opening} from '../lib/studio.mjs';
import {money} from '../lib/shop';
import {Models,Drawing,Scene,Field,palette} from './visualizer';
import Buy from './buy';
import {Contact} from './shopping';
import {useAccount} from './account-context';

function blank(code:string,id:string):Surface{
  return {code,id,name:'',width:'',height:'',deduction:'0',mode:'direct',reserve:10,color:'#f5f2eb',openings:[]};
}
const uid=()=>crypto.randomUUID();
export default function Calculator({product:p}:{product:Product}){
  const {checkout}=useAccount();
  const [walls,setWalls]=useState([blank(p.id,'first')]);
  const [manual,setManual]=useState(false),[pieces,setPieces]=useState('1');
  const results=walls.map(surface=>{
    try{return {result:calculateSurface(surface,[p]),error:''};}
    catch(e){return {result:null,error:(e as Error).message};}
  });
  const count=manual?Number(pieces):results.every(x=>x.result)?results.reduce((n,x)=>n+x.result!.quantity,0):0;
  const valid=Number.isSafeInteger(count)&&count>0&&count<=1000000;
  const linear=p.type==='linear';
  return <Models.Provider value={[p]}><section className="studio simple-calc" id="calcular" data-product={p.name+' ('+p.id+')'}>
    <h2>Quantas peças você precisa?</h2>
    <div className="studio-tabs">
      <button aria-pressed={!manual} className={!manual?'active':''} onClick={()=>setManual(false)}>Calcular pelas medidas</button>
      <button aria-pressed={manual} className={manual?'active':''} onClick={()=>setManual(true)}>Já sei a quantidade</button>
    </div>
    {manual?<label>Quantidade de peças<input type="number" min={1} max={1000000} value={pieces} onChange={e=>setPieces(e.target.value)}/></label>:<>
      {walls.map((surface,i)=><Measurements key={surface.id} surface={surface} p={p} {...results[i]}
        change={patch=>setWalls(old=>old.map(s=>s.id===surface.id?{...s,...patch}:s))}
        remove={walls.length>1?()=>setWalls(old=>old.filter(s=>s.id!==surface.id)):undefined} index={i}/>)}
      <button className="text-button" disabled={walls.length>=30} onClick={()=>setWalls(old=>[...old,blank(p.id,uid())])}>
        {linear?'+ Adicionar outro trecho':'+ Adicionar outra parede'}
      </button>
    </>}
    <div className="calc-end">
      <div aria-live="polite">{valid?<><strong>{count} {count===1?'peça':'peças'}</strong>
        <p>{p.price?Number.isSafeInteger(p.price*count)?money(p.price*count)+' em produtos (estimativa)':'Preço sob consulta':'Preço sob consulta'}</p></>:<p>{manual?'Informe um número inteiro de peças.':'Preencha as medidas para calcular.'}</p>}</div>
      {!checkout?<p className="fineprint">Compras online em preparação. Esta é uma estimativa de materiais.</p>:p.price?(valid?<Buy products={[p]} counts={{[p.id]:count}}/>:<button className="primary" disabled>Adicionar ao carrinho</button>):
        <Contact message={'Olá! Gostaria de consultar o preço de '+(valid?count+' peças de ':'')+p.name+' ('+p.id+').'} />}
    </div>
  </section></Models.Provider>;
}

function Measurements({surface,p,change,remove,index,result:r,error}:{surface:Surface;p:Product;change:(v:Partial<Surface>)=>void;remove?:()=>void;index:number;result:Result|null;error:string}){
  const [tab,setTab]=useState<'plan'|'3d'|'photo'>('plan');
  const live=p;
  const fmt=(n:number)=>n.toLocaleString('pt-BR',{maximumFractionDigits:3});
 const updateOpening=(id:string,patch:Partial<Opening>)=>change({openings:surface.openings.map(o=>o.id===id?{...o,...patch}:o)});
 const addOpening=(label:string)=>{if(surface.openings.length>=20)return;change({openings:[...surface.openings,{id:uid(),label,x:'0',y:label==='Porta'?String(Math.max(0,Number(surface.height.replace(',','.'))-2.1)||0).replace('.',','):'0,8',width:'0,8',height:label==='Porta'?'2,1':'1'}]});};
  return <div className="measure">
    {remove&&<div className="studio-row"><b>{p.type==='area'?'Parede':'Trecho'} {index+1}</b><button className="text-button" onClick={remove}>Remover</button></div>}
 {p.type==='linear'&&<label>Tipo de cálculo<select value={surface.mode} onChange={e=>change({mode:e.target.value as Surface['mode']})}><option value="direct">Trecho reto / comprimento total</option><option value="perimeter">Perímetro de cômodo retangular</option></select></label>}
 <div className="fields"><Field label={p.type==='area'?'Largura da parede (m)':'Comprimento (m)'} value={surface.width} onChange={width=>change({width})}/>{(p.type==='area'||surface.mode==='perimeter')&&<Field label={p.type==='area'?'Altura da parede (m)':'Largura do cômodo (m)'} value={surface.height} onChange={height=>change({height})}/>}</div>
    <details><summary>{p.type==='area'?'Descontar portas e janelas':'Descontar trechos sem moldura'}</summary>
 {p.type==='linear'?<Field label="Trechos sem moldura (m)" value={surface.deduction} onChange={deduction=>change({deduction})}/>:<div className="studio-openings"><div className="studio-row"><h4>Portas e janelas</h4><div className="studio-actions"><button className="secondary" onClick={()=>addOpening('Porta')} disabled={surface.openings.length>=20}>+ Porta</button><button className="secondary" onClick={()=>addOpening('Janela')} disabled={surface.openings.length>=20}>+ Janela</button></div></div><p className="fineprint">Posições X e Y medidas a partir do canto superior esquerdo da parede. Ajuste cada abertura às medidas reais.</p>{surface.openings.map((o,i)=><div className="studio-opening" key={o.id}><div className="studio-row"><b>{o.label} {i+1}</b><button className="text-button" onClick={()=>change({openings:surface.openings.filter(a=>a.id!==o.id)})}>Remover</button></div><div className="fields"><Field label="Largura (m)" value={o.width} onChange={width=>updateOpening(o.id,{width})}/><Field label="Altura (m)" value={o.height} onChange={height=>updateOpening(o.id,{height})}/><Field label="X da esquerda (m)" value={o.x} onChange={x=>updateOpening(o.id,{x})}/><Field label="Y do topo (m)" value={o.y} onChange={y=>updateOpening(o.id,{y})}/></div></div>)}</div>}
    </details>
 <label className="range-label"><span>Reserva para recortes e perdas <b>{surface.reserve}%</b></span><input type="range" min="0" max="30" step="1" value={surface.reserve} onChange={e=>change({reserve:+e.target.value})}/></label>
    {r?<><p>{fmt(r.net)} {r.type==='area'?'m²':'m'} · {r.quantity} peças com reserva</p>
      <details><summary>Ver distribuição das peças, cores e perspectiva</summary>
 <div className="studio-preview"><div className="step-title"><span>02</span><h3>Visualizar acabamento</h3></div><div className="studio-tabs">{([['plan','Paginação 2D'],['3d','Perspectiva 3D'],['photo','Imagem do modelo']] as const).map(([t,label])=><button key={t} className={tab===t?'active':''} aria-pressed={tab===t} onClick={()=>setTab(t)}>{label}</button>)}</div>{r?(tab==='plan'?<Drawing surface={surface} r={r}/>:tab==='3d'?<Scene surface={surface} r={r}/>:!live?<p>Foto indisponível.</p>:<figure className="studio-photo"><img src={scene(p).src} alt={scene(p).alt}/><figcaption>{scene(p).illustrative?'Simulação digital':'Fotografia real'} · a cor selecionada é aplicada somente às vistas 2D/3D.</figcaption></figure>):<p className="error" role="alert">{error}</p>}
 <div className="studio-palette"><b>Simulação de cor</b><div>{palette.map(([name,color])=><button key={color} aria-label={name} title={name} aria-pressed={surface.color===color} className={surface.color===color?'active':''} style={{background:color}} onClick={()=>change({color})}/>)}<label>Personalizar <input type="color" value={surface.color} onChange={e=>change({color:e.target.value})}/></label></div><small>Cor ilustrativa, sem correspondência garantida a uma tinta comercial.</small></div>
 {r&&<><div className="studio-metrics"><div><small>Medida líquida</small><strong>{fmt(r.net)} {r.type==='area'?'m²':'m'}</strong></div><div><small>Mínimo teórico</small><strong>{r.base} un.</strong></div><div><small>{r.type==='area'?'Posições ocupadas':'Peças por trecho'}</small><strong>{r.grid} un.</strong></div><div className="studio-highlight"><small>Com reserva</small><strong>{r.quantity} un.</strong></div></div><p className="fineprint">{r.type==='area'?`${r.cols} colunas × ${r.rows} linhas; ${r.cut} posições com recorte. Grade parte do canto superior esquerdo, sem juntas e sem reaproveitar sobras.`:surface.mode==='perimeter'?'Perímetro calculado por quatro lados. A estimativa conservadora não reduz as peças por lado devido a descontos sem posição definida.':'Trecho linear com arredondamento para peças inteiras.'} A instalação deve ser conferida por profissional.</p></>}</div>
      </details></>:surface.width&&<p role="alert" className="error">{error}</p>}
  </div>;
}
