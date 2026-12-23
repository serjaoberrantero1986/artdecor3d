'use client';
import {useEffect,useState} from 'react';
import {api,useAccount} from '../account-context';
import {type Address,type Cart,type Customer,money,addressText,availabilityLabel} from '../../lib/shop';
import '../shop.css';
import {CartButton} from '../shopping';

const fields={zip:'CEP',street:'Rua ou avenida',number:'Número',extra:'Complemento (opcional)',district:'Bairro',city:'Cidade',state:'UF'};
const blank:Address={street:'',number:'',extra:'',district:'',city:'',state:'',zip:''};
type Info={profile:Customer;revision:number};
export default function Page(){
  const {user,ready,checkout}=useAccount();
  return <main className="shop">
    <nav><a href="/">← Loja</a><a href="/conta">Minha conta</a><a href="/pedidos">Meus pedidos</a></nav>
    <span className="eyebrow">ARTDECOR 3D / LOJA</span><h1>Carrinho</h1>
    {!ready?'Verificando sessão…':!checkout?<><p className="shop-test">Compras online em preparação. Nenhum pedido pode ser finalizado nesta etapa.</p><a className="secondary" href="/studio">Calcular materiais no Studio</a></>:user?<Checkout key={user.id}/>:<CartButton/>}
  </main>;
}
function Checkout(){
  const [cart,setCart]=useState<Cart>(),[info,setInfo]=useState<Info>();
  const [dirty,setDirty]=useState(false),[busy,setBusy]=useState(false);
  const [delivery,setDelivery]=useState('pickup'),[index,setIndex]=useState(0);
  const [notice,setNotice]=useState(''),[error,setError]=useState('');
  useEffect(()=>{
    Promise.all([api<Cart>('/api/shop/cart'),api<Info>('/api/shop/profile')])
      .then(([c,p])=>{setCart(c);setInfo(p)}).catch(e=>setError(e.message));
  },[]);
  if(!cart||!info)return <p>{error||'Carregando…'}</p>;
  const {profile}=info;
  const addresses=profile.addresses;
  function edit(patch:Partial<Customer>){
    setInfo(old=>old&&({...old,profile:{...old.profile,...patch}}));
    setDirty(true);setNotice('');
  }
  async function run(fn:()=>Promise<void>){
    if(busy)return;
    setBusy(true);setError('');setNotice('');
    try{await fn();}catch(e){setError((e as Error).message);}finally{setBusy(false);}
  }
  function quantity(code:string,n:number){
    void run(async()=>setCart(await api<Cart>('/api/shop/cart','POST',{revision:cart?.revision,items:{[code]:n}})));
  }
  async function save(){
    const saved=await api<Info>('/api/shop/profile','POST',info);
    setInfo(saved);setDirty(false);setNotice('Cadastro salvo.');
  }
  async function checkout(){
    if(!cart||!info||!confirm('Enviar pedido de teste de '+money(cart.total)+' em produtos? Não haverá cobrança. A disponibilidade será confirmada pela administração.'))return;
    const result=await api<{id:string}>('/api/shop/checkout','POST',{
      revision:cart.revision,total:cart.total,prices:Object.fromEntries(cart.items.map(i=>[i.code,i.price])),
      profileRevision:info.revision,delivery,index
    });
    window.location.replace('/pedidos#'+result.id);
  }
  const needsProfile=dirty||!info.revision;
  return <>
    <p className="shop-test">Ambiente de teste. Use dados fictícios. Sem cobrança. Solicitações pendentes não reservam; a confirmação administrativa compromete o estoque.</p>
    <fieldset disabled={busy}>
      <div className="shop-columns"><div>
      <section><h2>Produtos</h2>
        {!cart.items.length&&<p>Seu carrinho está vazio. <a href="/#produtos">Ver coleção →</a></p>}
        {cart.items.map(i=><article key={i.code} className="shop-line">
          {i.image&&<img alt="" src={i.image}/>}
          <div><b>{i.name}</b><p>{i.code} · {i.price?money(i.price)+' por peça':'Indisponível para compra'}</p>
          <p>{availabilityLabel(i.availability)}{i.enough===false?' · saldo livre insuficiente':''}</p>
          <div className="shop-buttons">
            <button aria-label={'Diminuir '+i.code} disabled={i.quantity<=1||!i.price} onClick={()=>quantity(i.code,i.quantity-1)}>−</button>
            <b>{i.quantity}</b><button aria-label={'Aumentar '+i.code} disabled={!i.price} onClick={()=>quantity(i.code,i.quantity+1)}>+</button>
            <button className="text-button" onClick={()=>quantity(i.code,0)}>Remover</button>
          </div></div>
          {i.price&&<strong>{money(i.price*i.quantity)}</strong>}
        </article>)}
        <small>As quantidades são salvas na sua conta.</small>
      </section>
      <section><h2>Dados do cliente</h2>
        <div className="shop-fields">
          <label>Nome<input maxLength={100} value={profile.name} onChange={e=>edit({name:e.target.value})}/></label>
          <label>Telefone com DDD<input type="tel" maxLength={24} value={profile.phone} onChange={e=>edit({phone:e.target.value})}/></label>
        </div>
        {addresses.map((a,i)=><div key={i} className="shop-address">
          <h3>Endereço {i+1}</h3>
          <div className="shop-fields">{(Object.keys(fields) as (keyof Address)[]).map(k=><label key={k}>{fields[k]}
            <input value={a[k]} maxLength={k==='state'?2:k==='zip'?9:100} onChange={e=>edit({addresses:addresses.map((v,n)=>n===i?{...v,[k]:e.target.value}:v)})}/>
          </label>)}</div>
          <button className="text-button" onClick={()=>{setIndex(0);edit({addresses:addresses.filter((_,n)=>n!==i)})}}>Remover endereço</button>
        </div>)}
        <div className="shop-buttons">
          <button className="secondary" disabled={addresses.length>=8} onClick={()=>{setIndex(addresses.length);edit({addresses:[...addresses,blank]})}}>+ Endereço</button>
          <button className="primary" disabled={!needsProfile} onClick={()=>run(save)}>Salvar cadastro</button>
        </div><p role="status">{notice}</p>
      </section></div>
      <section><h2>Resumo do pedido</h2>
        <label>Recebimento<select value={delivery} onChange={e=>setDelivery(e.target.value)}>
          <option value="pickup">Retirada combinada</option><option value="delivery">Entrega regional</option>
        </select></label>
        {delivery==='delivery'?<>
          {addresses.length?<label>Entregar em<select value={index} onChange={e=>setIndex(+e.target.value)}>
            {addresses.map((a,i)=><option value={i} key={i}>{addressText(a)}</option>)}
          </select></label>:<p>Cadastre um endereço para entrega.</p>}
          <p>Frete não incluído. Região atendida, valor e prazo sujeitos à confirmação.</p>
        </>:<p>Retirada em Salto de Pirapora/SP mediante agendamento.</p>}
        <p>Total dos produtos</p><strong className="shop-total">{money(cart.total)}</strong>
        {cart.total===null&&<p>Remova os itens indisponíveis para continuar.</p>}
        {cart.canCheckout===false&&cart.items.length>0&&<p>Confira preços e quantidades antes de solicitar o pedido. Prazo e frete a combinar.</p>}
        {needsProfile&&<p>Salve o cadastro antes de finalizar.</p>}
        <button className="primary" disabled={!cart.total||cart.canCheckout===false||needsProfile||(delivery==='delivery'&&!addresses[index])}
          onClick={()=>run(checkout)}>Finalizar pedido de teste</button>
      </section></div>
    </fieldset>
    {error&&<p role="alert">{error} <a href="/carrinho">Recarregar</a></p>}
  </>;
}
