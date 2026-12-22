'use client';
import Link from 'next/link';
import {useEffect,useState,type FormEvent} from 'react';
import {api,useAccount} from '../account-context';
import './admin.css';


const empty={code:'',name:'',category:'',material:'',application:'',description:'',kind:'area',
  width_cm:'',height_cm:'',thickness_cm:'',weight_grams:'',availability:'unspecified',featured:false,status:'draft'};
type Product=typeof empty & {id?:string;revision?:number;published?:boolean};
const states:Record<string,string>={active:'Ativo',draft:'Rascunho',inactive:'Inativo'};
const endpoint='/api/admin/products';
const format=(n:number)=>n.toLocaleString('pt-BR',{maximumFractionDigits:4});

export default function Admin(){
  const {ready,user}=useAccount();
  if(!ready)return <main className="shell">Verificando acesso…</main>;
  if(user?.role!=='admin')return <main className="shell account-shell">Área exclusiva do administrador. <a className="secondary" href="/conta">Minha conta</a></main>;
  return <Catalog key={user.id}/>;
}

function Catalog(){
  const [items,setItems]=useState<Product[]|null>(null);
  const [form,setForm]=useState<Product|null>(null);
  const [query,setQuery]=useState(''),[status,setStatus]=useState('');
  const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
  useEffect(()=>{
    api<{products:Product[]}>(endpoint).then(({products})=>setItems(products)).catch(e=>setMessage(e.message));
  },[]);
  const rows=items??[];
  const visible=rows.filter(p=>(!status||status===p.status)&&
    [p.code,p.name,p.category].some(v=>v.toLowerCase().includes(query.trim().toLowerCase())));
  function create(source=empty){
    let n=1;
    while(rows.some(p=>p.code==='AD'+String(n).padStart(3,'0')))n++;
    setMessage('');
    setForm({...source,id:undefined,revision:undefined,code:'AD'+String(n).padStart(3,'0'),
      name:source.name?source.name.slice(0,92)+' (cópia)':'',status:'draft',featured:false});
  }
  async function save(e:FormEvent){
    e.preventDefault();
    if(!form||busy)return;
    setBusy(true);setMessage('');
    try{
      const {product}=await api<{product:Product}>(endpoint,'PUT',form);
      setItems([product,...rows.filter(p=>p.id!==product.id)]);
      setForm(null);setQuery('');setStatus('');setMessage(product.code+' salvo com sucesso.');
    }catch(error){setMessage((error as Error).message);}
    finally{setBusy(false);}
  }
  const linear=form?.kind==='linear';
  const size=Number(form?.width_cm)*(linear?1:Number(form?.height_cm))/(linear?100:10000);
  const unit=linear?'m':'m²';
  function input(key:keyof typeof empty,label:string,maxLength:number,required=false,numeric=false){
    if(!form)return null;
    return <label>{label}{required?' *':''}<input required={required} maxLength={maxLength}
      readOnly={key==='code'&&!!form.id} pattern={key==='code'?'[A-Za-z0-9][A-Za-z0-9_\\-]{0,23}':undefined}
      type={numeric?'number':'text'} min={numeric?key==='weight_grams'?1:0.01:undefined}
      step={numeric?key==='weight_grams'?1:0.01:undefined} value={String(form[key]??'')}
      onChange={e=>setForm({...form,[key]:key==='code'?e.target.value.toUpperCase():e.target.value})}/></label>;
  }
  return <main className="management">
    
    <section>
      <span className="eyebrow">CATÁLOGO INTERNO</span>
      <div className="mg-head"><h1>{form?form.id?'Editar produto':'Novo produto':'Produtos'}</h1>
      {!form&&<button className="primary" disabled={!items} onClick={()=>create()}>+ Novo produto</button>}</div>
      <p>Para enviar as alterações à loja e ao Studio, abra Fotos e publicação. Produtos inativos saem da vitrine.</p>
      {message&&<p role="status" className="mg-note">{message}</p>}
      {form?<form onSubmit={save}><fieldset disabled={busy}>
        {input('code','Código',24,true)}{input('name','Nome',100,true)}
        {input('category','Categoria',60,true)}{input('material','Material',60,true)}
        {input('application','Aplicação',100)}
        <label>Situação<select value={form.status} onChange={e=>setForm({...form,status:e.target.value})}>
          {Object.entries(states).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
        <label className="wide">Descrição<textarea maxLength={2000} rows={3} value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label>
        <label>Cálculo por peça<select value={form.kind} onChange={e=>setForm({...form,kind:e.target.value})}><option value="area">Área (m²)</option><option value="linear">Comprimento (m)</option></select></label>
        <label>Disponibilidade<select value={form.availability} onChange={e=>setForm({...form,availability:e.target.value})}><option value="unspecified">A definir</option><option value="ready">Pronta entrega</option><option value="order">Sob encomenda</option></select></label>
        {input('width_cm',linear?'Comprimento útil (cm)':'Largura (cm)',10,true,true)}
        {input('height_cm','Altura (cm)',10,true,true)}
        {input('thickness_cm','Espessura (cm)',10,false,true)}
        {input('weight_grams','Peso (g)',9,false,true)}
        <output className="wide">{size>0?format(size)+' '+unit+' por peça · '+format(1/size)+' peças por '+unit:'Informe as medidas para calcular o rendimento teórico.'}</output>
        <label className="wide"><span><input type="checkbox" checked={form.featured} onChange={e=>setForm({...form,featured:e.target.checked})}/> Marcar para destaque</span></label>
        <small className="wide">* Obrigatório. O código fica fixo após o cadastro. Para desativar, escolha Inativo.</small>
        <div className="mg-head wide"><button type="button" className="secondary" onClick={()=>{setForm(null);setMessage('')}}>Cancelar</button><button className="primary">{busy?'Salvando…':'Salvar'}</button></div>
        {message&&<p role="alert" className="wide">{message}</p>}
      </fieldset></form>:items?<><div className="mg-stats">
        {Object.entries(states).map(([k,v])=><div key={k}>{v}s<strong>{rows.filter(p=>p.status===k).length}</strong></div>)}
      </div>
      <div className="mg-search"><input aria-label="Buscar produtos" placeholder="Buscar nome, código ou categoria" value={query} onChange={e=>setQuery(e.target.value)}/>
      <select aria-label="Filtrar situação" value={status} onChange={e=>setStatus(e.target.value)}><option value="">Todas as situações</option>{Object.entries(states).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></div>
      {!visible.length&&<p>Nenhum produto encontrado.</p>}
      {visible.map(p=><article key={p.id}><div><small>{p.code} · {p.category}</small><h2>{p.name}</h2>
      <p>{format(+p.width_cm)} × {format(+p.height_cm)} cm · {p.material}</p></div><span>{states[p.status]} · {p.published?'Publicado':'Fora da loja'}</span>
      <div><Link className="secondary" href={'/admin/fotos?id='+p.id}>Fotos e publicação</Link> <Link className="primary" href={'/admin/precos?id='+p.id}>Precificar</Link> <Link className="secondary" href={'/admin/gestao/estoque?produto='+encodeURIComponent(p.code)}>Ficha técnica</Link> <button className="secondary" onClick={()=>{setMessage('');setForm(p)}}>Editar</button> <button className="text-button" onClick={()=>create(p)}>Duplicar</button></div></article>)}</>:!message&&<p>Carregando catálogo…</p>}
    </section>
  </main>;
}
