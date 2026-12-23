'use client';
import {useState,useEffect} from 'react';
import {api,useAccount} from './account-context';
import {type Order,addressText,labels,money,transitions,availabilityLabel} from '../lib/shop';
import './shop.css';

export default function Orders({admin}:{admin:boolean}){
  const {user,ready}=useAccount();
  return <main className="shop">
    <nav><a href={admin?'/admin':'/conta'}>← {admin?'Gestão':'Minha conta'}</a><a href="/">Loja</a>{!admin&&<a href="/carrinho">Carrinho</a>}</nav>
    <span className="eyebrow">ARTDECOR 3D / {admin?'GESTÃO':'MINHA CONTA'}</span>
    <h1>{admin?'Gerenciar pedidos':'Meus pedidos'}</h1>
    {!ready?'Verificando sessão…':!user?<a href="/conta">Entre na sua conta</a>:admin&&user.role!=='admin'?'Acesso restrito.':<List key={user.id} admin={admin}/>}
  </main>;
}
function List({admin}:{admin:boolean}){
  const [page,setPage]=useState(0),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const [data,setData]=useState<{orders:Order[];more:boolean}>();
  useEffect(()=>{
    let current=true;
    setData(undefined);setError('');
    api<{orders:Order[];more:boolean}>('/api/shop/'+(admin?'manage':'orders')+'?page='+page)
      .then(r=>{if(current)setData(r)}).catch(e=>{if(current)setError(e.message)});
    return ()=>{current=false};
  },[admin,page]);
  async function move(order:Order,to:string){
    if(!confirm((to==='completed'?'A conclusão dará baixa nas peças e gerará uma conta a receber, sem cobrança automática. ':to==='confirmed'?'A confirmação compromete as quantidades do pedido. ':to==='cancelled'?'O cancelamento libera as quantidades comprometidas; adiantamentos exigem reembolso separado. ':'')+'Alterar o pedido '+order.id.slice(0,8)+' para '+labels[to]+'?'))return;
    setBusy(true);setError('');
    try{
      await api('/api/shop/manage','POST',{id:order.id,from:order.status,to});
      setData(old=>old&&({...old,orders:old.orders.map(o=>o.id===order.id?{...o,status:to}:o)}));
    }catch(e){setError((e as Error).message);}finally{setBusy(false);}
  }
  async function refundStock(o:Order){
    const reason=prompt('Motivo da devolução integral');if(!reason?.trim())return;
    if(!confirm('Todas as peças foram fisicamente devolvidas e estão aptas à revenda? O reembolso será registrado separadamente.'))return;
    setBusy(true);setError('');try{await api('/api/shop/manage','POST',{id:o.id,from:'completed',to:'returned',reason,allSaleable:true});setData(old=>old&&({...old,orders:old.orders.map(x=>x.id===o.id?{...x,returned:true}:x)}));}catch(e){setError((e as Error).message)}finally{setBusy(false)}
  }
  return <>
    <p className="shop-test">Pedidos · Sem cobrança. Solicitações pendentes não reservam estoque; pedidos confirmados comprometem quantidades até conclusão ou cancelamento.</p>
    {error&&<p role="alert">{error}</p>}
    {!data&&!error&&<p>Carregando pedidos…</p>}
    {data&&!data.orders.length&&<p>Nenhum pedido registrado.</p>}
    {data?.orders.map(o=><section id={o.id} key={o.id}>
      <small>{new Date(o.created_at).toLocaleString('pt-BR')} · Site</small>
      <h2>Pedido #{o.id.slice(0,8).toUpperCase()} · {o.returned?'Devolvido':labels[o.status]}</h2>
      {admin&&<p>{o.customer.name} · {o.customer.phone} · {o.customer.email}</p>}
      <p>{o.customer.address?'Entrega · '+addressText(o.customer.address)+' · Frete a combinar':'Retirada combinada'}</p>
      {o.items.map(i=><div className="shop-line" key={i.code}><span>{i.code} · {i.name} · {i.quantity} × {money(i.price)} · {availabilityLabel(i.availability)}</span>
        <b>{money(i.quantity*Number(i.price))}</b></div>)}
      <strong>Total dos produtos · {money(o.total)}</strong>
      {admin&&['confirmed','preparing','ready','completed','cancelled'].includes(o.status)&&<p><a href="/admin/gestao/financeiro">Conferir recebimentos no financeiro</a> · Não relançar no PDV.</p>}
      {admin&&o.status==='completed'&&!o.returned&&<button className="secondary" disabled={busy} onClick={()=>refundStock(o)}>Registrar devolução integral</button>}
      {admin&&<div className="shop-buttons">{['confirmed','preparing'].includes(o.status)&&<a className="secondary" href={'/admin/gestao/producao?pedido='+o.id}>Planejar produção</a>}{transitions[o.status].map(to=><button disabled={busy} key={to}
        className={to==='cancelled'?'text-button':'secondary'} onClick={()=>move(o,to)}>{to==='cancelled'?'Cancelar pedido':'Avançar para '+labels[to]}</button>)}</div>}
    </section>)}
    <div className="shop-buttons">
      {page>0&&<button className="secondary" disabled={busy} onClick={()=>setPage(page-1)}>Anterior</button>}
      {data?.more&&<button className="secondary" disabled={busy} onClick={()=>setPage(page+1)}>Próxima</button>}
    </div>
  </>;
}
