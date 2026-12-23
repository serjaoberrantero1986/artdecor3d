'use client';
import {useEffect,useState} from 'react';
import {api} from '../../account-context';
import {channels,payments,saleTotals,parseAmount} from '../../../lib/pos.mjs';
import {money} from '../../../lib/shop';
import './pos.css';

type Product={id:string;code:string;name:string;balance:number;physical?:number;reserved?:number;price:number|null;minimum:number|null};
type Customer={name:string;id:string;phone:string};
type Line={id:string;name:string;code:string;quantity:number;price:number;amount:number};
type Sale={id:string;created_at:string;responsible:string;customer:Customer|null;items:Line[];
  payment:keyof typeof payments;channel:keyof typeof channels;subtotal:number;total:number;received:number;
  cancelled_at:string|null;cancelled_name:string;reason:string};
type Data={products:Product[];customers:Customer[];sales:Sale[];more:boolean;orders:{id:string;status:string;total:number;linked:boolean;returned:boolean;received:number}[]};
const url='/api/admin/management/pdv';
const number=(s:Sale)=>s.id.slice(0,8).toUpperCase();
const date=(s:string)=>new Date(s).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'});
const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();

export default function Pos(){
  const [data,setData]=useState<Data>(),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const [receipt,show]=useState<Sale>(),[history,list]=useState(false),[page,setPage]=useState(0);
  const [query,search]=useState(''),[channel,setChannel]=useState('loja'),[customer,setCustomer]=useState('');
  const [payment,pay]=useState('pix'),[cash,setCash]=useState(''),[discount,reduce]=useState('0');
  const [cart,setCart]=useState<Record<string,string>>({});
  const [id,setId]=useState('');
  async function load(n=0){
    setBusy(true);setError('');
    try{setData(await api<Data>(url+'?page='+n));setPage(n)}
    catch(e){setError((e as Error).message)}
    finally{setBusy(false)}
  }
  useEffect(()=>{setId(crypto.randomUUID());void load()},[]);
  const rate=parseAmount(discount||'0');
  const products=data?.products??[];
  const found=products.filter(p=>normalize(p.code+' '+p.name).includes(normalize(query.trim())));
  const raw=Object.entries(cart).map(([key,value])=>{
    const p=products.find(i=>i.id===key);
    const quantity=/^\d{1,7}$/.test(value)?Number(value):0;
    return {id:key,price:p?.price,minimum:p?.minimum,quantity,p};
  });
  const {total,subtotal,amounts}=saleTotals(raw,rate);
  const lines=raw.map((i,n)=>({...i,amount:amounts[n],
    invalid:!i.p||!i.quantity||i.quantity>i.p.balance||amounts[n]<i.quantity,
    loss:i.minimum!=null&&amounts[n]<i.minimum*i.quantity}));
  const received=payment==='dinheiro'?parseAmount(cash):total;
  const loss=lines.some(i=>i.loss);
  const invalid=rate<0||rate>=10000||!lines.length||lines.some(i=>i.invalid)||received<total||received>999999999999||subtotal>999999999999||lines.length>80;
  function change(key:string,value:string|null){
    const next={...cart};
    if(value===null)delete next[key];else next[key]=value;
    setCart(next);setError('');
  }
  async function submit(){
    if(busy||invalid)return;
    if(!confirm((loss?'Há itens abaixo do preço de equilíbrio. ':'')+'Confirmar o recebimento de '+money(total)+' e dar baixa no estoque?'))return;
    setBusy(true);setError('');
    try{
      const sale=await api<Sale>(url,'POST',{id,action:'sell',channel,payment,customer,rate,total,received,acceptLoss:loss,
        items:lines.map(({id,price,minimum,quantity})=>({id,price,minimum,quantity}))});
      show(sale);setCart({});search('');setCash('');reduce('0');setCustomer('');pay('pix');setChannel('loja');
      setId(crypto.randomUUID());window.scrollTo(0,0);await load();
    }catch(e){setError((e as Error).message)}finally{setBusy(false)}
  }
  async function cancel(s:Sale){
    const reason=prompt('Motivo do cancelamento da venda #'+number(s)+' (obrigatório)');
    if(reason===null)return;
    if(!reason.trim()||reason.length>200){setError('Informe um motivo de até 200 caracteres.');return}
    if(!confirm('Devolver as peças ao estoque? O reembolso deve ser feito separadamente.'))return;
    setBusy(true);setError('');
    try{show(await api<Sale>(url,'POST',{action:'cancel',id:s.id,reason}));await load(page)}
    catch(e){setError((e as Error).message)}finally{setBusy(false)}
  }
  return <main className="management registry pos"><section>
    <div className="mg-head"><div><span className="eyebrow">ARTDECOR GESTÃO</span><h1>Ponto de venda</h1></div>
      <button className="secondary" disabled={busy} onClick={()=>{show(undefined);list(!history);void load()}}>
        {history?'Voltar à venda':'Histórico de vendas'}</button></div>
    <p>Registre o pagamento após recebê-lo. O PDV não processa cobranças ou reembolsos. Não lance aqui pedidos já registrados pela loja.</p>
    {data&&<details className="mg-note"><summary>Pedidos da loja · consultar sem repetir venda</summary>{data.orders.map(o=><p key={o.id}><a href={'/admin/pedidos#'+o.id}>#{o.id.slice(0,8)}</a> · {money(o.total)} · {o.returned||o.status==='cancelled'?'Reembolso pendente '+money(o.received):o.linked?'Recebido '+money(o.received)+' / saldo '+money(o.total-o.received):o.status==='completed'?'Legado sem vínculo: revisar':'Adiantamento '+money(o.received)}</p>)}<a href="/admin/gestao/financeiro">Conferir financeiro</a></details>}
    {error&&<p className="mg-note" role="alert">{error} <button className="text-button" onClick={()=>void load(page)}>Atualizar dados</button></p>}
    {receipt?<><Receipt sale={receipt}/>
      <div className="pos-buttons">
        <button className="primary" onClick={()=>window.print()}>Imprimir comprovante</button>
        <button className="secondary" disabled={busy} onClick={()=>show(undefined)}>{history?'Voltar ao histórico':'Nova venda'}</button>
        {!receipt.cancelled_at&&<button className="text-button" disabled={busy} onClick={()=>cancel(receipt)}>Cancelar venda</button>}
      </div></>:!data?busy&&<p>Carregando…</p>:history?<><h2>Histórico de vendas</h2>
      {!data.sales.length&&<p>Nenhuma venda registrada.</p>}
      {data.sales.map(s=><article key={s.id}><div><small>#{number(s)} · {date(s.created_at)} · {channels[s.channel]}</small>
        <h2>{s.customer?.name||'Consumidor'} · {money(s.total)}</h2>
        <p>{payments[s.payment]} · {s.cancelled_at?'Cancelada':'Registrada'}</p></div>
        <button className="secondary" disabled={busy} onClick={()=>{show(s);window.scrollTo(0,0)}}>Ver comprovante</button></article>)}
      {page>0&&<button className="secondary" disabled={busy} onClick={()=>load(page-1)}>Anterior</button>}
      {data.more&&<button className="secondary" disabled={busy} onClick={()=>load(page+1)}>Próxima</button>}
    </>:<div className="pos-columns">
      <div>
        <h2>Produtos</h2><label>Nome ou código<input type="search" value={query} onChange={e=>search(e.target.value)} placeholder="Buscar produto"/></label>
        <p>Preço interno por peça · <button className="text-button" disabled={busy} onClick={()=>void load()}>Atualizar saldos</button></p>
        {!found.length&&<p>Nenhum produto ativo encontrado.</p>}
        <div className="pos-products">{found.map(p=><article key={p.id}>
          <div><small>{p.code} · {p.balance} livres · {p.reserved??0} comprometidas</small><h2>{p.name}</h2>
            <b>{p.price?money(p.price):'Sem preço'}</b></div>
          <button className="secondary" disabled={busy||!p.price||!p.balance||Number(cart[p.id]||0)>=p.balance}
            onClick={()=>change(p.id,String((Number(cart[p.id])||0)+1))}>Adicionar</button>
        </article>)}</div>
      </div>
      <fieldset disabled={busy}>
        <h2 className="wide">Venda atual</h2>
        <label>Origem<select value={channel} onChange={e=>setChannel(e.target.value)}>{Object.entries(channels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
        <label>Cliente opcional<select value={customer} onChange={e=>setCustomer(e.target.value)}>
          <option value="">Consumidor</option>{data.customers.map(c=><option key={c.id} value={c.id}>{c.name} {c.phone}</option>)}
        </select></label>
        {!lines.length&&<p className="wide">Adicione um produto para começar.</p>}
        {lines.map(i=><div key={i.id} className="wide pos-line">
          <b>{i.p?.name??'Produto indisponível'} · {money(i.amount)}</b>
          <label>Quantidade<input inputMode="numeric" maxLength={7} value={cart[i.id]} onChange={e=>change(i.id,e.target.value.replace(/\D/g,''))}/></label>
          <button className="text-button" onClick={()=>change(i.id,null)}>Remover</button>
          {i.invalid?<p role="alert">Confira a quantidade, o saldo e o preço após desconto.</p>:
            i.loss?<p role="alert">Prejuízo · valor abaixo do equilíbrio de {money(Number(i.minimum)*i.quantity)} para esta quantidade.</p>:
            i.minimum==null?<p>Sem custo suficiente para avaliar a margem.</p>:null}
        </div>)}
        <label>Desconto (%)<input inputMode="decimal" value={discount} onChange={e=>reduce(e.target.value)}/></label>
        <label>Pagamento<select value={payment} onChange={e=>pay(e.target.value)}>{Object.entries(payments).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
        {payment==='dinheiro'&&<label className="wide">Valor recebido (R$)<input inputMode="decimal" value={cash} onChange={e=>setCash(e.target.value)}/></label>}
        <div className="wide" aria-live="polite">
          {rate<0||rate>=10000?<p>Informe um desconto entre 0 e 99,99%.</p>:<>
            <small>Subtotal {money(subtotal)} · Desconto {money(subtotal-total)}</small>
            <h2>Total · {money(total)}</h2>
            {payment==='dinheiro'&&<p>{received<total?'Valor recebido insuficiente':'Troco · '+money(received-total)}</p>}
          </>}
          {lines.length>80&&<p>Limite de 80 modelos por venda.</p>}
        </div>
        <button className="primary wide" disabled={invalid||busy} onClick={submit}>{busy?'Aguarde…':'Registrar venda'}</button>
        {error&&<p className="wide">{error}</p>}
      </fieldset>
    </div>}
  </section></main>
}

function Receipt({sale:s}:{sale:Sale}){
  return <div className="pos-receipt">
    <h2>ArtDecor 3D</h2>
    <strong>COMPROVANTE NÃO FISCAL</strong>
    {s.cancelled_at&&<h2>VENDA CANCELADA</h2>}
    <p>#{number(s)} · {date(s.created_at)} · {channels[s.channel]}</p>
    <p>Atendimento · {s.responsible}<br/>Cliente · {s.customer?.name||'Consumidor'}</p>
    {s.items.map(i=><div key={i.id}><b>{i.code} · {i.name}</b><p>{i.quantity} × {money(i.price)} = {money(i.price*i.quantity)}</p></div>)}
    <p>Subtotal · {money(s.subtotal)}<br/>Desconto · {money(s.subtotal-s.total)}</p>
    <h2>Total · {money(s.total)}</h2><p>{payments[s.payment]} · {money(s.received)}</p>
    {s.payment==='dinheiro'&&<p>Troco · {money(s.received-s.total)}</p>}
    {s.cancelled_at&&<p>Cancelada em {date(s.cancelled_at)} por {s.cancelled_name}. Motivo · {s.reason}</p>}
  </div>
}
