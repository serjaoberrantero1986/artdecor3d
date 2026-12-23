'use client';
import {createContext,useContext,useEffect,useRef,useState} from 'react';
import {usePathname} from 'next/navigation';
import {api,useAccount} from './account-context';
import {money,availabilityLabel,type Cart} from '../lib/shop';

const Shopping=createContext({count:0,open:(_cart?:Cart)=>{},contact:(_text?:string)=>{}});
export function CartButton({onOpen}:{onOpen?:()=>void}){
  const {count,open}=useContext(Shopping);
  const {checkout}=useAccount();
  if(!checkout)return null;
  return <button className="nav-cart basket-link" onClick={()=>{onOpen?.();open()}}>Carrinho <span>{count}</span></button>;
}
export function Contact({message}:{message:string}){
  const {contact}=useContext(Shopping);
  return <button className="primary" onClick={()=>contact(message)}>Consultar pelo WhatsApp</button>;
}
export function Add({code,quantity,price}:{code:string;quantity:number;price:number}){
  const {open}=useContext(Shopping);
  const {checkout}=useAccount();
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  async function add(){
    setBusy(true);setError('');
    try{open(await api<Cart>('/api/shop/add','POST',{items:{[code]:quantity},prices:{[code]:price}}));}
    catch(e){setError((e as Error).message);}finally{setBusy(false);}
  }
  if(!checkout)return <p className="fineprint">Compras online em preparação.</p>;
  return <div className="shop-buy"><button className="primary" disabled={busy} onClick={add}>
    {busy?'Adicionando…':'Adicionar ao carrinho'}</button>{error&&<p role="alert">{error}</p>}</div>;
}

export default function ShoppingProvider({children}:{children:React.ReactNode}){
  const path=usePathname();
  const {user,ready,checkout}=useAccount();
  const [cart,setCart]=useState<Cart>(),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const [message,setMessage]=useState('');
  const drawer=useRef<HTMLDialogElement>(null),support=useRef<HTMLDialogElement>(null);
  const generation=useRef(0);
  const admin=path.startsWith('/admin');
  async function refresh(){
    const key=++generation.current;
    setError('');
    try{
      const next=await api<Cart>('/api/shop/basket');
      if(key===generation.current)setCart(next);
    }catch(e){if(key===generation.current)setError((e as Error).message);}
  }
  useEffect(()=>{if(ready&&checkout&&!admin){setCart(undefined);void refresh();}else{generation.current++;setCart(undefined);drawer.current?.close();}},[ready,checkout,user?.id,admin,path]);
  function open(next?:Cart){
    if(!checkout)return;
    if(next){generation.current++;setCart(next);setError('');}else void refresh();
    drawer.current?.showModal();
  }
  function contact(text?:string){
    const product=document.querySelector<HTMLElement>('[data-product]')?.dataset.product;
    setMessage(text??(product?'Olá! Tenho uma dúvida sobre '+product+'.':'Olá! Gostaria de falar com a ArtDecor 3D.'));
    drawer.current?.close();
    support.current?.showModal();
  }
  async function change(code:string,quantity:number){
    if(!cart||busy)return;
    setBusy(true);setError('');generation.current++;
    try{setCart(await api<Cart>('/api/shop/cart','POST',{revision:cart.revision,items:{[code]:quantity}}));}
    catch(e){setError((e as Error).message);}finally{setBusy(false);}
  }
  const count=cart?.items.reduce((sum,item)=>sum+item.quantity,0)??0;
  return <Shopping.Provider value={{count,open,contact}}>{children}
    {!admin&&<>
    <button className="wa-button" aria-label="Atendimento pelo WhatsApp" onClick={()=>contact()}>
      <svg viewBox="0 0 32 32" width="34" height="34" aria-hidden="true">
        <path d="M5 23a13 13 0 1 1 5 5l-7 2z" stroke="white" strokeWidth="2.2" fill="none"/>
        <path fill="white" d="M11 8q1 0 2 3l1 2-2 2q2 4 6 5l2-2 5 2q0 5-5 5Q9 22 7.8 12 8 8 11 8"/>
      </svg>
    </button>
    <dialog className="contact-box" ref={support} aria-label="Atendimento pelo WhatsApp">
      <div className="drawer-title"><b>ArtDecor 3D · Atendimento</b><button aria-label="Fechar atendimento" onClick={()=>support.current?.close()}>×</button></div>
      <p>Como podemos ajudar?</p>
      <div className="support-topics">{['Calcular as medidas','Consultar entrega','Acompanhar pedido'].map(t=><button key={t} onClick={()=>setMessage('Olá! Preciso de ajuda para '+t.toLowerCase()+'.')}>{t}</button>)}</div>
      <label>Mensagem<textarea rows={5} maxLength={1800} value={message} onChange={e=>setMessage(e.target.value)}/></label>
      <small>Você revisa e envia a mensagem no WhatsApp para (15) 99778-1470.</small>
      <a className="primary" href={message.trim()?'https://wa.me/5515997781470?text='+encodeURIComponent(message.trim()):undefined} target="_blank" rel="noreferrer">Continuar no WhatsApp ↗</a>
    </dialog>
    {checkout&&<dialog className="basket-drawer" ref={drawer} aria-label="Seu carrinho">
      <div className="drawer-title"><h2>Seu carrinho</h2><button aria-label="Fechar carrinho" onClick={()=>drawer.current?.close()}>×</button></div>
      {error&&<p role="alert">{error} <button className="text-button" onClick={refresh}>Atualizar</button></p>}
      {!cart&&!error&&<p>Carregando…</p>}
      {cart&&!count&&<p>Seu carrinho está vazio.</p>}
      {cart?.items.map(i=><article key={i.code}>
        <b>{i.name}</b><p>{i.price?money(i.price)+' por peça':'Sem preço disponível'}</p><small>{availabilityLabel(i.availability)}{i.enough===false?' · saldo livre insuficiente':''}</small>
        <div className="basket-actions">
          <button disabled={busy||i.quantity<=1||!i.price} aria-label={'Diminuir '+i.code} onClick={()=>change(i.code,i.quantity-1)}>−</button>
          {i.quantity}
          <button disabled={busy||!i.price} aria-label={'Aumentar '+i.code} onClick={()=>change(i.code,i.quantity+1)}>+</button>
          <button disabled={busy} onClick={()=>change(i.code,0)}>Remover</button>
        </div>
      </article>)}
      {!!count&&cart&&<>
        <strong>Subtotal · {money(cart.total)}</strong>
        {cart.total&&cart.canCheckout!==false&&!busy?<a className="primary" href={user?'/carrinho':'/conta?checkout=1'}>{user?'Finalizar pedido':'Entrar para finalizar'}</a>:!busy&&<small>Remova os itens indisponíveis para continuar.</small>}
        <button className="text-button" onClick={()=>contact('Olá! Tenho dúvidas sobre meu carrinho.\n'+cart.items.map(i=>i.quantity+' × '+i.name+' ('+i.code+')').join('\n'))}>Consultar pelo WhatsApp</button>
      </>}
      <button className="secondary" onClick={()=>drawer.current?.close()}>Continuar comprando</button>
    </dialog>}</>}
  </Shopping.Provider>;
}
