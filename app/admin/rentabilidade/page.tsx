'use client';
import {useEffect,useState} from 'react';
import {api} from '../../account-context';
import {money} from '../../../lib/shop';
import type {calculatePrice} from '../../../lib/pricing.mjs';
import '../gestao/management.css';
import './profit.css';

type Row={id:string;code:string;name:string;internal:number|null;visible:number|null;alert:boolean;
  issue?:string;cost?:number;costBasis?:'recipe'|'manual-unit'|'manual-batch';target:number;savedMargin:number;drop:number|null;material:string;
  result?:ReturnType<typeof calculatePrice>};
const fmt=(v:number)=>v.toLocaleString('pt-BR',{maximumFractionDigits:2});
function status(p:Row){
  if(!p.result)return 'Pendente';
  if(p.result.profit<0)return 'Prejuízo';
  if(p.result.price<p.result.suggested)return 'Abaixo da meta';
  return p.alert?'Margem em queda':'Na meta';
}
export default function Profit(){
  const [rows,setRows]=useState<Row[]>([]),[loading,setLoading]=useState(true);
  const [query,search]=useState(''),[filter,select]=useState(''),[error,setError]=useState('');
  useEffect(()=>{
    let active=true,seq=0;
    function load(){
      const key=++seq;
      api<{rows:Row[]}>('/api/admin/pricing?panel=1').then(data=>{
        if(active&&key===seq){setRows(data.rows);setError('');setLoading(false)}
      }).catch(e=>{if(active&&key===seq){setError(e.message);setLoading(false)}});
    }
    load();window.addEventListener('focus',load);
    return ()=>{active=false;window.removeEventListener('focus',load)};
  },[]);
  const visible=rows.filter(p=>(p.name+' '+p.code).toLowerCase().includes(query.toLowerCase())&&
    (!filter||(filter==='alert'?p.alert:filter==='pending'?!p.result:!p.alert&&p.result)));
  return <main className="management registry profit"><section>
    <span className="eyebrow">ARTDECOR GESTÃO</span><h1>Rentabilidade</h1>
    <p>Custos da ficha atual pela última compra válida de cada insumo. Sem ficha, o painel usa a última precificação manual válida, quando disponível. Custos manuais não se atualizam com novas compras.</p>
    <p>O cálculo usa o preço publicado quando disponível. Salvar um novo preço interno exige outra publicação para alterar a loja.</p>
    {error?<p role="alert">{error} <button className="text-button" onClick={()=>location.reload()}>Tentar novamente</button></p>:loading?<p>Calculando…</p>:<>
      <div className="mg-stats"><div>Alertas de margem<strong>{rows.filter(p=>p.alert).length}</strong></div>
        <div>Com prejuízo<strong>{rows.filter(p=>p.result&&p.result.profit<0).length}</strong></div>
        <div>Dados pendentes<strong>{rows.filter(p=>!p.result).length}</strong></div></div>
      <div className="mg-search"><input aria-label="Buscar produto" placeholder="Nome ou código" value={query} onChange={e=>search(e.target.value)}/>
        <select aria-label="Situação" value={filter} onChange={e=>select(e.target.value)}>
          <option value="">Todos os produtos</option><option value="alert">Alertas de margem</option>
          <option value="pending">Dados pendentes</option><option value="ok">Na meta sem alertas</option>
        </select></div>
      {!visible.length&&<p>Nenhum produto encontrado.</p>}
      {visible.map(p=>{
        const r=p.result;
        return <article key={p.id}>
          <div><small>{p.code} · <b className={p.alert?'warning':''}>{status(p)}</b></small><h2>{p.name}</h2>
            <dl>
              <div><dt>Custo de produção</dt><dd>{p.cost==null?'—':money(p.cost)}</dd></div>
              <div><dt>Origem do custo</dt><dd>{p.costBasis==='recipe'?'Ficha atual':p.costBasis==='manual-unit'?'Manual por peça':p.costBasis==='manual-batch'?'Manual por lote':'Pendente'}</dd></div>
              <div><dt>{p.visible?'Venda na loja':'Preço interno'}</dt><dd>{money(p.visible??p.internal)}</dd></div>
              <div><dt>Margem atual</dt><dd>{r?fmt(r.margin)+'%':'—'}</dd></div>
              <div><dt>Meta</dt><dd>{r?fmt(p.target)+'%':'—'}</dd></div>
            </dl>
            {p.issue&&<p>{p.issue}</p>}
            {p.internal!=null&&p.internal!==p.visible&&<p>Preço interno de {money(p.internal)} difere do publicado. Revise antes de publicar.</p>}
            {p.costBasis?.startsWith('manual')&&<p>Estimativa baseada nos dados salvos, sem atualização automática de matéria-prima.</p>}
            {p.drop!=null&&<p className="warning">Última compra de {p.material} · queda de {fmt(p.drop)} pontos percentuais na margem, mantendo o preço de venda.</p>}
            {r&&<details open={p.alert}><summary>Resultados e limites de desconto</summary>
              <p>Equilíbrio {money(r.minimum)} · Sugestão {money(r.suggested)} · {r.profit<0?'Venda abaixo do equilíbrio':'Desconto máximo '+fmt(r.discount)+'%'}</p>
              <p>Resultado estimado de {money(r.profit)} por peça e {money(r.profit*r.good)} por lote de {r.good} peças.</p>
              <p>Margem na última precificação salva · {fmt(p.savedMargin)}%</p>
            </details>}
          </div>
          <a className="secondary" href={'/admin/precos?id='+p.id+(p.costBasis==='recipe'?'&ficha=1':'')}>Revisar preço</a>
        </article>
      })}
    </>}
  </section></main>;
}
