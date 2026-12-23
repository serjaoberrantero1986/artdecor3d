'use client';
import {useState,useEffect,type FormEvent} from 'react';
import {api} from '../../account-context';
import {estimate,scaled,batchYield} from '../../../lib/recipe.mjs';
import {money} from '../../../lib/shop';

export type Item={id:string;name:string;code:string;unit:string;kind:string;active:boolean;tracked:boolean;
  cost:string|null;balance:string;minimum:string|null;low:boolean;valuation:string|null;revision:string;reserved?:number;available?:number;shortage?:number};
type Movement={report:Report|null;version:number|null;operation:string;item:string;action:string;delta:string;balance:string;minimum:string|null;
  reason:string;responsible:string;happened:string};
type Snapshot={recipes:Recipe[];items:Item[];events:Movement[];more:boolean};
const url='/api/admin/management/estoque';
const label=(i:Item)=>(i.code?i.code+' · ':'')+i.name;
const fmt=(n:string)=>Number(n).toLocaleString('pt-BR',{maximumFractionDigits:3});
const available=(i:Item)=>fmt(i.balance)+' '+i.unit;

export default function Stock(){
  const [data,setData]=useState<Snapshot>(),[notice,setNotice]=useState('');
  const [search,setSearch]=useState(''),[filter,setFilter]=useState('');
  const [history,setHistory]=useState(''),[page,setPage]=useState(0),[refresh,reload]=useState(0);
  const [editing,edit]=useState<{item:Item;action:string}>();
  useEffect(()=>{
    let live=true;
    setData(undefined);
    api<Snapshot>(url+'?page='+page+'&item='+history).then(r=>{if(live)setData(r)})
      .catch(e=>{if(live)setNotice(e.message)});
    return ()=>{live=false};
  },[history,page,refresh]);
  useEffect(()=>{const code=new URLSearchParams(location.search).get('produto');if(code){setSearch(code);setFilter('produto');}},[]);
  const items=data?.items??[];
  const missing=items.filter(i=>Number(i.balance)>0&&i.valuation===null).length;
  const visible=items.filter(i=>label(i).toLowerCase().includes(search.toLowerCase())&&
    (!filter||i.kind===filter||(filter==='low'&&i.low)));
  function update(){
    edit(undefined);setPage(0);reload(n=>n+1);
  }
  return <main className="management registry"><section>
    <span className="eyebrow">ARTDECOR GESTÃO</span><h1>Estoque</h1>
    <p>Comece pelo inventário físico. Compras anteriores à implantação não entram no saldo.</p>
    {notice&&<p role="status" className="mg-note">{notice}</p>}
    {!editing&&<button className="text-button" onClick={()=>{setNotice('');update()}}>Atualizar dados</button>}
    {data&&<>
      <div className="mg-stats">
        <div>Peças em estoque físico<strong>{fmt(String(items.filter(i=>i.code&&i.active).reduce((n,i)=>n+Number(i.balance),0)))}</strong></div>
        <div>Reposição necessária<strong>{items.filter(i=>i.low).length}</strong></div>
        <div>Valor estimado<strong>{money(items.reduce((n,i)=>n+Number(i.valuation),0))}</strong></div>
      </div>
      <p>Estimativa pela última compra válida de cada insumo e pelo último custo de produção salvo na precificação. {missing>0&&<b>Itens com saldo sem custo, fora da soma: {missing}.</b>}</p>
      {editing?<Editor recipes={data.recipes.filter(r=>r.product===editing.item.id)} {...editing} items={items} close={(saved)=>{
        edit(undefined);if(saved){setNotice(editing.action==='ficha'?'Ficha técnica salva.':'Movimentação registrada.');setHistory('');update()}
      }}/>:<>
        <div className="mg-search">
          <input aria-label="Buscar item" placeholder="Buscar nome ou código" value={search} onChange={e=>setSearch(e.target.value)}/>
          <select aria-label="Filtrar estoque" value={filter} onChange={e=>setFilter(e.target.value)}>
            <option value="">Todos os itens</option><option value="produto">Produtos acabados</option>
            <option value="insumo">Insumos</option><option value="low">Repor estoque</option>
          </select>
        </div>
        {!visible.length&&<p>Nenhum item encontrado.</p>}
        {visible.map(i=><article key={i.id}>
          <div><small>{i.kind.toUpperCase()}{!i.active?' · INATIVO':''}{i.low?' · REPOR':''}</small>
            <h2>{label(i)}</h2><b>{i.tracked?available(i):'Sem movimentação'}</b>
            {i.code&&<p>Comprometidas: {i.reserved??0} · Livres: {i.available??0}{(i.shortage??0)>0?' · Falta para pedidos: '+i.shortage:''}</p>}
            <p>Mínimo {i.minimum===null?'não definido':fmt(i.minimum)+' '+i.unit} · {i.valuation===null?'Custo pendente':money(Number(i.valuation))}</p>
          </div>
          {['inventário','mínimo',...(i.code&&i.active?['ficha','produção']:[])].map(action=>
            <button key={action} className={action==='produção'?'secondary':'text-button'} onClick={()=>{
              setNotice('');edit({item:i,action});window.scrollTo(0,0);
            }}>{action==='produção'?'Registrar produção':action==='mínimo'?'Definir mínimo':action==='ficha'?'Ficha técnica':'Inventário'}</button>)}
        </article>)}
        <h2>Histórico de movimentações</h2>
        <label>Item<select value={history} onChange={e=>{setHistory(e.target.value);setPage(0)}}>
          <option value="">Todos os itens</option>{items.map(i=><option key={i.id} value={i.id}>{label(i)}</option>)}
        </select></label>
        {!data.events.length&&<p>Nenhuma movimentação registrada.</p>}
        {data.events.map(e=>{
          const i=items.find(i=>i.id===e.item);
          return <article key={e.operation+e.item+e.action}><div>
            <small>{new Date(e.happened).toLocaleString('pt-BR')} · {e.responsible} · #{e.operation.slice(0,8)}</small>
            <h2>{i?label(i):e.item} · {e.action}</h2><p>{e.reason}</p>
            {e.action==='produção'&&e.report&&<details><summary>{e.version?'Ficha v'+e.version:'Lote manual'} · {e.report.cost?money(e.report.cost.total)+' por lote · '+(e.report.pieces?money(e.report.cost.unit)+' por peça':'perda total'):'Custo pendente'}</summary>
              {e.report.lost!=null&&<p>Fabricadas · {e.report.pieces+e.report.lost} · Boas · {e.report.pieces} · Perdas · {e.report.lost}{e.report.lossReason?' · '+e.report.lossReason:''}</p>}
              {e.report.expected&&<><p>Consumo previsto</p><Details lines={e.report.expected}/></>}
              <p>Consumo registrado</p><Details lines={e.report.lines}/><p>Outros custos · {money(e.report.extra)}</p>
            </details>}</div>
            <b>{e.minimum!==null?'Mínimo '+fmt(e.minimum):(Number(e.delta)>0?'+':'')+fmt(e.delta)} {i?.unit} · Saldo {fmt(e.balance)} {i?.unit}</b>
          </article>
        })}
        {page>0&&<button className="secondary" onClick={()=>setPage(page-1)}>Anterior</button>}
        {data.more&&<button className="secondary" onClick={()=>setPage(page+1)}>Próxima</button>}
      </>}
    </>}
  </section></main>;
}

type Input={item:string;quantity:string};
type Line=Input&{name:string;unit:string;cost:number|null};
export type Report={planned?:number;pieces:number;lost?:number;lossReason?:string;lines:Line[];expected?:Line[];extra:number;cost:{total:number;unit:number}|null};
export type Recipe={product:string;version:number;pieces:number;inputs:Line[];extra:string;responsible:string;created_at:string};
const decimal=(v:string)=>v.replace('.',',');
export function Details({lines}:{lines:Line[]}){
  return <ul>{lines.map(l=><li key={l.item}>{l.name} · {decimal(l.quantity)} {l.unit}</li>)}</ul>
}
export function Editor({item,items,action,recipes,close,job}:{job?:{id:string;stage:string;planned:number};item:Item;items:Item[];action:string;recipes:Recipe[];close:(saved:boolean)=>void}){
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const [id]=useState(()=>crypto.randomUUID());
  const materials=items.filter(i=>!i.code&&i.active);
  const production=action==='produção',recipe=action==='ficha',minimum=action==='mínimo';
  const batch=recipe||production;
  const current=recipes[0];
  const [lost,setLost]=useState('0');
  const [qty,setQty]=useState(job?String(job.planned):recipe?String(current?.pieces??1):'');
  const [extra,setExtra]=useState(job&&current?decimal(String(Number(scaled(current.extra,job.planned,current.pieces,0))/100)):recipe&&current?decimal(String(Number(current.extra)/100)):'0');
  const [lines,setLines]=useState<Input[]>(()=>batch&&current?current.inputs.map(l=>({item:l.item,quantity:job?scaled(l.quantity,job.planned,current.pieces):recipe?decimal(l.quantity):''})):[{item:'',quantity:''}]);
  const [changed,setChanged]=useState(false);
  function suggest(q:string){
    if(!current)return;
    setLines(current.inputs.map(l=>({item:l.item,quantity:scaled(l.quantity,q,current.pieces)})));
    const cents=scaled(current.extra,q,current.pieces,0);
    setExtra(cents?decimal(String(Number(cents)/100)):'0');
    setChanged(false);
  }
  function patch(index:number,line:Partial<Input>){
    setLines(lines.map((v,i)=>i===index?{...v,...line}:v));setChanged(true);
  }
  const inputs=lines.map(l=>{
    const m=materials.find(i=>i.id===l.item);
    return {...l,cost:m?.cost==null?null:Number(m.cost)};
  });
  const cents=/^\d{1,7}([.,]\d{1,2})?$/.test(extra)?Math.round(Number(extra.replace(',','.'))*100):-1;
  const yieldInfo=production?batchYield(qty,lost):null;
  const good=yieldInfo?.good;
  const result=production?(yieldInfo?estimate(inputs,cents,String(good||1)):null):estimate(inputs,cents,qty);
  async function save(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    if(busy)return;
    if(production&&!yieldInfo){setError('Confira o total fabricado e as perdas.');return;}
    if(production&&!confirm('Registrar lote, perdas e consumo no estoque? Esta operação não pode ser repetida.'))return;
    const form=new FormData(e.currentTarget);
    setBusy(true);setError('');
    try{
      await api(job?'/api/admin/management/producao':url,'POST',{item:item.id,revision:item.revision,action,id:job?.id??id,
        stage:'done',from:job?.stage,...(production?{lost,lossReason:form.get('lossReason')}:{}),version:current?.version??0,
        reason:form.get('reason'),quantity:qty,inputs:batch?inputs:[],extra:cents});
      close(true);
    }catch(e){setError((e as Error).message);setBusy(false)}
  }
  return <form onSubmit={save}><fieldset disabled={busy}>
    <div className="wide"><h2>{label(item)} · {recipe?'Ficha técnica':action}</h2>
      {batch?<p>{recipe?'Informe os totais para o rendimento indicado. Salvar cria uma versão sem movimentar o estoque.':
        current?'Ficha v'+current.version+' · Informe a quantidade para calcular o consumo. Confira os valores antes de confirmar.':
        'Sem ficha cadastrada. Informe o consumo total deste lote.'}</p>:<p>Saldo registrado · {available(item)}</p>}
    </div>
    {job&&<p className="wide">OP {job.id.slice(0,8)} · Meta de {job.planned} peças. Informe o total fabricado, incluindo defeitos. Confira o consumo real antes de concluir.</p>}
    <label>{production?'Total fabricado (incluindo perdas)':recipe?'Rendimento da ficha':minimum?'Avisar quando o saldo atingir ou ficar abaixo de':'Quantidade total contada'} ({item.unit})
      <input name="quantity" inputMode={item.code?'numeric':'decimal'} required value={qty} onChange={e=>{
        setQty(e.target.value);if(production&&!changed)suggest(e.target.value);
      }}/>
    </label>
    {production&&<>
      <label>Peças perdidas<input required name="lost" inputMode="numeric" value={lost} onChange={e=>setLost(e.target.value)}/></label>
      {Number(lost)>0&&<label className="wide">Motivo das perdas<input name="lossReason" required maxLength={200}/></label>}
      <p className="wide">{yieldInfo?yieldInfo.good+(yieldInfo.good===1?' peça boa entrará no estoque.':' peças boas entrarão no estoque.'):'Confira as quantidades.'}</p>
    </>}
    {!recipe&&!job&&<label>{production?'Identificação do lote':'Justificativa'}<input name="reason" maxLength={200} required/></label>}
    {batch&&<>
      {production&&current&&changed&&<div className="wide"><p>Consumo ajustado manualmente. Mudar o número de peças mantém os ajustes.</p>
        <button type="button" className="secondary" onClick={()=>suggest(qty)}>Recalcular pela ficha</button></div>}
      {!materials.length&&<a href="/admin/gestao/insumos">Cadastre um insumo ativo</a>}
      {lines.map((l,n)=>{
        const m=materials.find(i=>i.id===l.item);
        const short=m&&production&&Number(l.quantity.replace(',','.'))>Number(m.balance);
        return <div key={n} className="wide">
          <label>Insumo {n+1}<select name={'item'+n} required value={l.item} onChange={e=>patch(n,{item:e.target.value,quantity:''})}>
            <option value="">Selecione</option>
            {l.item&&!m&&<option value={l.item}>Inativo · substitua o insumo</option>}
            {materials.map(m=><option key={m.id} value={m.id}>{m.name} · {available(m)}</option>)}
          </select></label>
          <label>Quantidade total {m?'('+m.unit+')':''}<input inputMode="decimal" name={'used'+n} required value={l.quantity} onChange={e=>patch(n,{quantity:e.target.value})}/></label>
          {m&&<p>{m.cost===null?'Sem preço de compra':money(Number(m.cost))+' / '+m.unit}{short&&' · Saldo insuficiente'}</p>}
          {lines.length>1&&<button type="button" className="text-button" onClick={()=>{setLines(lines.filter((_,k)=>k!==n));setChanged(true)}}>Remover insumo</button>}
        </div>
      })}
      {lines.length<Math.min(materials.length,40)&&<button type="button" className="text-button wide" onClick={()=>{setLines([...lines,{item:'',quantity:''}]);setChanged(true)}}>+ Outro insumo</button>}
      <label className="wide">Outros custos do lote (R$) · mão de obra, energia e demais despesas
        <input name="extra" required inputMode="decimal" value={extra} onChange={e=>{setExtra(e.target.value);setChanged(true)}}/>
      </label>
      <div className="wide" aria-live="polite"><h2>{result?'Custo estimado · '+money(result.total)+' por lote · '+(production&&good===0?'perda total':money(result.unit)+' por peça boa'):'Estimativa pendente'}</h2>
        <p>Base de cálculo · última compra válida de cada insumo e outros custos. O preço de venda não será alterado.</p></div>
      {recipe&&recipes.length>0&&<details className="wide"><summary>Versões salvas ({recipes.length})</summary>
        {recipes.map(r=><div key={r.version}><p>v{r.version} · {r.pieces} un · {r.responsible} · {new Date(r.created_at).toLocaleString('pt-BR')}</p>
          <Details lines={r.inputs}/><p>Outros custos · {money(Number(r.extra))}</p></div>)}
      </details>}
    </>}
    {error&&<p className="wide" role="alert">{error}</p>}
    <button className="primary" disabled={(batch&&!materials.length)||(production&&!yieldInfo)}>{busy?'Salvando…':job?'Concluir ordem':recipe?'Salvar ficha técnica':'Confirmar '+action}</button>
    <button className="secondary" type="button" onClick={()=>close(false)}>Cancelar</button>
  </fieldset></form>
}
