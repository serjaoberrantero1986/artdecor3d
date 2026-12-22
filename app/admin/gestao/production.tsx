'use client';
import {useState,useEffect,type FormEvent} from 'react';
import {api} from '../../account-context';
import {today} from '../../../lib/management';
import {money} from '../../../lib/shop';
import {scaled} from '../../../lib/recipe.mjs';
import {materialPlan} from '../../../lib/production-plan.mjs';
import {Details,Editor,type Item,type Recipe,type Report} from './stock';

const url='/api/admin/management/producao';
const labels:Record<string,string>={planned:'Planejada',started:'Em fabricação',drying:'Em secagem',done:'Concluída',cancelled:'Cancelada'};
type Job={id:string;product:string;version:number|null;planned:number;sale:string|null;sale_status:string;stage:string;
  deadline:string;history:{stage:string;at:string;name:string}[];report:Report|null};
type Data={jobs:Job[];sales:{id:string;items:{code:string;quantity:number}[]}[];items:Item[];recipes:Recipe[]};
const short=(id:string)=>id.slice(0,8).toUpperCase();

export default function Production(){
  const [data,setData]=useState<Data>(),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
  const [sale,setSale]=useState(''),[product,setProduct]=useState(''),[qty,setQty]=useState('');
  const [planning,plan]=useState(false),[finish,setFinish]=useState<Job>(),[filter,setFilter]=useState('');
  async function load(){
    try{setData(await api<Data>(url))}catch(e){setNotice((e as Error).message)}
  }
  useEffect(()=>{
    const id=new URLSearchParams(location.search).get('pedido');
    if(id){setSale(id);plan(true)}
    void load();
  },[]);
  async function save(payload:unknown){
    if(busy)return;
    setBusy(true);setNotice('');
    try{
      await api(url,'POST',payload);
      plan(false);setProduct('');setQty('');setFilter('');setNotice('Ordem atualizada.');
      await load();
    }catch(e){setNotice((e as Error).message)}
    finally{setBusy(false)}
  }
  function create(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const due=new FormData(e.currentTarget).get('due');
    void save({id:crypto.randomUUID(),stage:'planned',sale,product,planned:qty,due});
  }
  const jobs=data?.jobs??[],items=data?.items??[];
  const selected=data?.sales.find(s=>s.id===sale);
  function pending(i:Item){
    const ordered=selected?.items.find(l=>l.code===i.code)?.quantity??0;
    return ordered-jobs.filter(j=>j.sale===sale&&j.product===i.id&&j.stage!=='cancelled')
      .reduce((sum,j)=>sum+(j.report?.pieces??j.planned),0);
  }
  const products=items.filter(i=>i.code&&i.active&&(!sale||pending(i)>0));
  const recipe=data?.recipes.find(r=>r.product===product);
  const open=jobs.filter(j=>!['done','cancelled'].includes(j.stage));
  const lost=jobs.reduce((n,j)=>n+(j.report?.lost??0),0);
  const forecast=materialPlan(jobs,data?.recipes??[],items);
  return <main className="management registry"><section>
    <span className="eyebrow">ARTDECOR GESTÃO</span><h1>Ordens de produção</h1>
    {notice&&<p role="status" className="mg-note">{notice}</p>}
    {!data?!notice&&<p>Carregando…</p>:finish?
      <Editor job={finish} action="produção" item={items.find(i=>i.id===finish.product)!} items={items}
        recipes={data.recipes.filter(r=>r.product===finish.product&&r.version===finish.version)}
        close={saved=>{setFinish(undefined);if(saved){setNotice('Ordem concluída e estoque atualizado.');setFilter('')}void load()}}/>:
    planning?<form onSubmit={create}><fieldset disabled={busy}>
      <h2 className="wide">Planejar produção</h2>
      <label>Destino<select name="sale" value={sale} onChange={e=>{setSale(e.target.value);setProduct('');setQty('')}}>
        <option value="">Reposição do estoque</option>
        {sale&&!selected&&<option value={sale}>Pedido indisponível</option>}
        {data.sales.map(s=><option key={s.id} value={s.id}>Pedido #{short(s.id)}</option>)}
      </select></label>
      <label>Produto<select name="product" required value={product} onChange={e=>{
        setProduct(e.target.value);const i=products.find(p=>p.id===e.target.value);setQty(i&&sale?String(pending(i)):'');
      }}>
        <option value="">Selecione</option>{products.map(i=><option key={i.id} value={i.id}>{i.code} · {i.name}{sale?' · '+pending(i)+' pendentes':''}</option>)}
      </select></label>
      {!products.length&&<p className="wide">Não há produtos ativos pendentes para este destino.</p>}
      <label>Peças planejadas<input name="planned" required inputMode="numeric" value={qty} onChange={e=>setQty(e.target.value)}/></label>
      <label>Conclusão prevista<input name="due" required type="date" defaultValue={today()}/></label>
      {product&&<div className="wide">
        <p>Saldo atual · {Number(products.find(i=>i.id===product)?.balance??0)} peças</p>
        {recipe?<><p>Consumo previsto · ficha v{recipe.version}</p>
          {Number(qty)>0&&<Details lines={recipe.inputs.map(l=>({...l,quantity:scaled(l.quantity,qty,recipe.pieces)}))}/>}</>:
          <p>Sem ficha técnica. Informe o consumo manualmente na conclusão.</p>}
      </div>}
      <small className="wide">Planejar não reserva insumos nem peças. O estoque será movimentado somente na conclusão.</small>
      <button className="primary">Criar ordem</button><button className="secondary" type="button" onClick={()=>plan(false)}>Voltar</button>
    </fieldset></form>:<>
      <div className="mg-stats"><div>Em aberto<strong>{open.length}</strong></div>
        <div>Em atraso<strong>{open.filter(j=>j.deadline<today()).length}</strong></div>
        <div>Peças perdidas<strong>{lost}</strong></div></div>
      <details className="mg-note"><summary>Necessidade de insumos nas ordens abertas</summary>
        <p>Estimativa pela ficha fixada em cada ordem. Não reserva estoque; compare o consumo real na conclusão.</p>
        {forecast.pending>0&&<p role="status">{forecast.pending} ordem(ns) sem previsão completa: confira ficha, insumos e quantidades.</p>}
        {!forecast.rows.length&&<p>Nenhuma necessidade calculável.</p>}
        {forecast.rows.map(m=><p key={m.id}><b>{m.name}</b> · previsto {m.required} {m.unit} · saldo {m.balance} {m.unit} · {m.active?m.shortage==='0'?'sem falta estimada':'falta estimada '+m.shortage+' '+m.unit:'insumo inativo'}</p>)}
      </details>
      <div className="mg-search">
        <button disabled={busy} className="primary" onClick={()=>{setNotice('');setSale('');setProduct('');setQty('');plan(true)}}>+ Nova ordem</button>
        <select aria-label="Etapa" value={filter} onChange={e=>setFilter(e.target.value)}>
          <option value="">Todas as etapas</option>{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}
        </select>
        <button className="text-button" disabled={busy} onClick={()=>void load()}>Atualizar</button>
      </div>
      {!jobs.some(j=>!filter||j.stage===filter)&&<p>Nenhuma ordem nesta seleção.</p>}
      {jobs.filter(j=>!filter||j.stage===filter).map(j=>{
        const i=items.find(i=>i.id===j.product)!;
        const r=j.report;
        const step=(stage:string,title:string)=><button className={stage==='cancelled'?'text-button':'secondary'} disabled={busy}
          onClick={()=>{
            if(stage==='cancelled'&&!confirm('Cancelar a ordem planejada?'))return;
            if(stage==='done'){setFinish(j);setNotice('');window.scrollTo(0,0);return}
            void save({id:j.id,from:j.stage,stage});
          }}>{title}</button>;
        return <article key={j.id}><div>
          <small>OP {short(j.id)} · {labels[j.stage]}{j.deadline<today()&&open.includes(j)?' · ATRASADA':''}</small>
          <h2>{i.code} · {i.name}</h2>
          <p>{j.planned} {j.planned===1?'peça prevista':'peças previstas'} · {j.deadline.split('-').reverse().join('/')} · {j.sale?'Pedido #'+short(j.sale):'Estoque'}</p>
          {j.sale_status==='cancelled'&&<p>Pedido cancelado. A produção já iniciada entrará no estoque livre.</p>}
          {r&&<>
            <b>{r.pieces} {r.pieces===1?'boa':'boas'} · {r.lost} {r.lost===1?'perdida':'perdidas'}</b>
            <p>Perda de {((r.lost??0)*100/(r.pieces+(r.lost??0))).toLocaleString('pt-BR',{maximumFractionDigits:2})}% do total fabricado.</p>
            {r.lossReason&&<p>Motivo · {r.lossReason}</p>}
            <p>{r.cost?money(r.cost.total)+' por lote · '+(r.pieces?money(r.cost.unit)+' por peça boa':'perda total'):'Custo pendente'}</p>
          </>}
          <details><summary>Consumo e etapas</summary>
            {j.version&&<p>Ficha v{j.version}</p>}
            {data.recipes.filter(f=>f.product===j.product&&f.version===j.version).map(f=><div key={f.version}><p>Previsto</p>
              <Details lines={f.inputs.map(l=>({...l,quantity:scaled(l.quantity,j.planned,f.pieces)}))}/></div>)}
            {r&&<><p>Realizado</p><Details lines={r.lines}/></>}
            {j.history.map(h=><p key={h.stage}>{labels[h.stage]} · {new Date(h.at).toLocaleString('pt-BR')} · {h.name}</p>)}
          </details>
        </div>
        {j.stage==='planned'&&<>{(!j.sale||['confirmed','preparing'].includes(j.sale_status))?step('started','Iniciar fabricação'):<p>Pedido indisponível para iniciar a fabricação.</p>}{step('cancelled','Cancelar ordem')}</>}
        {j.stage==='started'&&step('drying','Iniciar secagem')}
        {['started','drying'].includes(j.stage)&&step('done','Conferir lote')}
        </article>
      })}
    </>}
  </section></main>
}
