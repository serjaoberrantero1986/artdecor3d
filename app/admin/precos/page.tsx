'use client';
import {useEffect,useState} from 'react';
import {api,useAccount} from '../../account-context';
import {calculatePrice,costs,fees,simulateDiscount} from '../../../lib/pricing.mjs';
import '../admin.css';
import './pricing.css';

type Inputs=Record<string,string>;
type Entry={version:number;created_at:string;inputs:Inputs;result:ReturnType<typeof calculatePrice>};
type Data={live:{source?:Inputs;issue?:string;cost:number;extra:number;visible:number|null;internal:number|null};product:{code:string;name:string;revision:number;kind:string;width_cm:string;height_cm:string};history:Entry[]};
const initial:Inputs={mode:'unit',price:''};
const money=(n:number)=>(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const percent=(n:number)=>n.toLocaleString('pt-BR',{maximumFractionDigits:2})+'%';

export default function Pricing(){
  const {user,ready}=useAccount();
  if(!ready)return <main className="shell">Verificando acesso…</main>;
  if(user?.role!=='admin')return <main className="shell account-shell">Área exclusiva do administrador. <a href="/conta">Minha conta</a></main>;
  return <Calculator key={user.id}/>;
}

function Calculator(){
  const [data,setData]=useState<Data|null>(null);
  const [inputs,setInputs]=useState<Inputs>(initial);
  const [discount,setDiscount]=useState('');
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const [url,setUrl]=useState('');
  const [dirty,setDirty]=useState(false);
  useEffect(()=>{
    const endpoint='/api/admin/pricing?id='+encodeURIComponent(new URLSearchParams(location.search).get('id')??'');
    setUrl(endpoint);
    api<Data>(endpoint).then(d=>{
      const saved=d.history[0]?.inputs??initial;
      const auto=d.live.source&&(saved.mode==='recipe'||new URLSearchParams(location.search).has('ficha'));
      setInputs(auto?{...saved,...d.live.source}:saved.mode==='recipe'?{...saved,mode:'unit',unit:''}:saved);
      setData(d);
    }).catch(e=>setNotice(e.message));
  },[]);
  useEffect(()=>{
    if(!dirty)return;
    function warn(e:BeforeUnloadEvent){e.preventDefault();e.returnValue=true;}
    window.addEventListener('beforeunload',warn);
    return ()=>window.removeEventListener('beforeunload',warn);
  },[dirty]);
  const product=data?.product;
  const latest=data?.history[0];
  const linear=product?.kind==='linear';
  const coverage=product?Number(product.width_cm)*(linear?1:Number(product.height_cm))/(linear?100:10000):1;
  const recipe=inputs.mode==='recipe';
  const batch=recipe||inputs.mode==='batch';
  function change(key:string,value:string){
    setInputs(old=>({...old,[key]:value}));setNotice('');setDirty(true);
  }
  function field(key:string,label:string,unit='R$'){
    return <label key={key}>{label} ({unit})
      <input inputMode={unit==='un.'?'numeric':'decimal'} maxLength={11} value={inputs[key]??''}
        placeholder={key==='price'?'Usar sugestão':'Preencher'} onChange={e=>change(key,e.target.value)}/>
    </label>;
  }
  let result:Entry['result']|undefined,reason='',simulation;
  try{result=calculatePrice(inputs);}catch(e){reason=(e as Error).message;}
  if(result&&discount){
    try{simulation=simulateDiscount(result,discount);}catch{simulation=null;}
  }
  async function save(){
    if(!result||!product||busy)return;
    if(!window.confirm('Salvar PREÇO INTERNO de '+money(result.price)+' por peça para '+product.code+'? A loja não será atualizada até nova publicação.'+(result.profit<0?' Este preço gera prejuízo.':'')))return;
    setBusy(true);setNotice('');
    try{
      const entry=await api<Entry>(url,'PUT',{inputs,version:latest?.version??0,revision:product.revision});
      setData(old=>old&&({...old,live:{...old.live,internal:entry.result.price},history:[entry,...old.history].slice(0,50)}));
      setDirty(false);
      setNotice('Preço interno salvo. A vitrine não foi alterada.');
    }catch(e){setNotice((e as Error).message);}
    finally{setBusy(false);}
  }
  return <main className="pricing">
    <a href="/admin">← Produtos</a> · <a href="/admin/rentabilidade">Rentabilidade</a>
    <header><span className="eyebrow">GESTÃO / PRECIFICAÇÃO</span>
      <h1>{product?product.code+' · '+product.name:'Precificação'}</h1>
      {data&&<div className="pr-snapshot"><div><small>PREÇO INTERNO</small><b>{data.live.internal==null?'Não definido':money(data.live.internal)}</b></div><div><small>PREÇO PUBLICADO</small><b>{data.live.visible==null?'Sob consulta / não publicado':money(data.live.visible)}</b></div></div>}
      {data&&data.live.internal!==data.live.visible&&<p>Preço interno e vitrine diferentes. A publicação é uma ação separada.</p>}
      {dirty&&<p role="status">Simulação com alterações não salvas.</p>}
      {!data&&<p>{notice||'Carregando…'}</p>}
    </header>
    {data&&<><div className="pr-grid"><fieldset disabled={busy}>
      <legend>Produção</legend>
      <label className="full">Como informar o custo?
        <select value={inputs.mode} onChange={e=>{if(e.target.value==='recipe'){setInputs({...inputs,...data.live.source});setDirty(true);setNotice('');}else change('mode',e.target.value)}}>
          {(data.live.source||recipe)&&<option value="recipe">Ficha técnica</option>}
          <option value="unit">Custo por peça</option><option value="batch">Custo por lote</option>
        </select>
      </label>
      <small className="full">Preencha todos os custos e taxas aplicáveis. Digite 0 quando não houver despesa.</small>
      <small className="full">{data.live.source?'Ficha técnica disponível.':data.live.issue||'Sem custo atualizado de ficha técnica.'} · <a href={'/admin/gestao/estoque?produto='+encodeURIComponent(product?.code??'')}>Conferir ficha e insumos</a></small>
      {recipe?<p className="full">Ficha v{inputs.recipeVersion} · {inputs.produced} peças aproveitáveis · {money(Number(inputs.millis)/1000)} por lote. O total inclui os outros custos da ficha. Informe abaixo apenas despesas adicionais.</p>:batch?<>{field('produced','Peças produzidas','un.')}{field('lost','Perdas','un.')}
        <small className="full">Inclua as perdas na quantidade produzida. Informe os custos totais do lote abaixo.</small>
        {Object.entries(costs).map(([k,v])=>field(k,v))}</>:field('unit','Custo unitário')}
      {field('fixed','Despesa adicional por peça')}
      <h2 className="full">Taxas e margem</h2>
      {Object.entries(fees).map(([k,v])=>field(k,v,'%'))}
      {field('margin','Margem desejada','%')}
      <h2 className="full">Preço de venda</h2>
      {field('price','Preço manual opcional')}
      <small>Deixe em branco para usar o preço sugerido. A margem é calculada sobre a venda.</small>
    </fieldset>
    <aside><span className="eyebrow">SUGESTÃO POR PEÇA</span>
      <strong>{result?money(result.suggested):'—'}</strong>
      {result?<><dl>
        {batch&&<><dt>Peças aproveitáveis</dt><dd>{result.good}</dd><dt>Custo do lote</dt><dd>{money(result.total)}</dd></>}
        <dt>Produção por peça</dt><dd>{money(result.cost)}</dd>
        <dt>Preço de equilíbrio</dt><dd>{money(result.minimum)}</dd>
        <dt>Venda por peça</dt><dd>{money(result.price)}</dd>
        <dt>Venda por {linear?'m':'m²'}</dt><dd>{money(result.price/coverage)}</dd>
        {batch&&<><dt>Resultado por lote</dt><dd>{money(result.profit*result.good)}</dd></>}
        <dt>Resultado por peça</dt><dd>{money(result.profit)}</dd>
        <dt>Resultado por {linear?'m':'m²'}</dt><dd>{money(result.profit/coverage)}</dd>
        <dt>Margem estimada</dt><dd>{percent(result.margin)}</dd>
      </dl>
      {result.profit<0?<p role="alert">Preço abaixo do equilíbrio. Há prejuízo estimado.</p>:result.price<result.suggested&&<p role="alert">Preço abaixo da margem desejada.</p>}
      <small>Estimativas com os custos informados. Rendimento teórico sem reserva ou cortes.</small>
      <label>Simular desconto (%)<input inputMode="decimal" value={discount} onChange={e=>setDiscount(e.target.value)}/></label>
      {result.profit>=0&&<small>Limite sem prejuízo · {percent(result.discount)}</small>}
      {simulation?<p>{money(simulation.price)} por peça · {simulation.loss?'Com prejuízo':'Sem prejuízo'}</p>:simulation===null&&<p>Informe de 0 a 99,99%.</p>}
      </>:<p>{reason}</p>}
      <button className="primary" disabled={!result||busy} onClick={save}>{busy?'Salvando…':'Salvar preço interno'}</button>
      <small>O desconto simulado não altera o preço salvo. Para exibir o preço, marque a opção em Fotos e publicação e publique novamente.</small>
      <a href={'/admin/fotos?id='+new URLSearchParams(url.split('?')[1]).get('id')}>Fotos e publicação</a>
      <p role="status">{notice}</p>
    </aside></div>
    <h2>Histórico de custos e preços</h2>
    {!latest&&<p>Nenhuma precificação salva.</p>}
    {data.history.map(h=><details key={h.version}>
      <summary>{new Date(h.created_at).toLocaleString('pt-BR')} · {money(h.result.price)} · {percent(h.result.margin)}</summary>
      <p>Produção por peça {money(h.result.cost)} · Sugestão {money(h.result.suggested)} · Resultado por peça {money(h.result.profit)}</p>
      <button className="secondary" disabled={busy} onClick={()=>{setInputs(h.inputs);setDirty(true);setDiscount('');setNotice('Versão histórica para simulação. Para salvar com custos atuais, selecione novamente o modo de cálculo.');window.scrollTo(0,0)}}>Simular esta versão</button>
    </details>)}</>}
  </main>;
}
