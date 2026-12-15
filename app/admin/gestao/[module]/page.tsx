'use client';
import {useState,useEffect,type FormEvent} from 'react';
import {useParams} from 'next/navigation';
import {api,useAccount} from '../../../account-context';
import {modules,units,lineTotal,today,type Entry,type Records,type Summary} from '../../../../lib/management';
import {money} from '../../../../lib/shop';

import Finance from '../finance';
import Pos from '../pos';
import Production from '../production';
import Stock from '../stock';
import History from '../history';
import '../../admin.css';
import '../management.css';

const names:Record<string,string>={clientes:'cliente',fornecedores:'fornecedor',insumos:'insumo',compras:'compra'};
const empty={id:'',name:'',phone:'',email:'',category:'',city:'',notes:'',unit:'kg',revision:0,active:true};
export default function Page(){
  const {module:kind}=useParams<{module:keyof typeof modules}>();
  const {user,ready}=useAccount();
  if(!ready)return <main className="shell">Verificando acesso…</main>;
  if(user?.role!=='admin'||!Object.hasOwn(modules,kind))return <main className="shell account-shell">Área restrita. <a href="/conta">Minha conta</a></main>;
  if(kind==='financeiro')return <Finance key={user.id}/>;
  if(kind==='pdv')return <Pos key={user.id}/>;
  if(kind==='producao')return <Production key={user.id}/>;
  if(kind==='estoque')return <Stock key={user.id}/>;
  return <Management key={user.id+kind} kind={kind}/>;
}

function Management({kind}:{kind:keyof typeof modules}){
  const url='/api/admin/management/'+kind;
  const [data,setData]=useState<Records>();
  const [entry,setEntry]=useState<Entry>();
  const [busy,setBusy]=useState(false),[notice,setNotice]=useState('');
  const [search,setSearch]=useState(''),[status,setStatus]=useState(''),[category,setCategory]=useState('');
  useEffect(()=>{api<Records>(url).then(setData).catch(e=>setNotice(e.message))},[url]);
  async function save(payload:unknown){
    if(busy)return;
    setBusy(true);setNotice('');
    try{
      await api(url,'POST',payload);
      setEntry(undefined);setSearch('');setStatus('');setCategory('');
      setNotice('Registro salvo.');
      try{
        setData(await api<Records>(url));
        if(kind==='compras'){
          const panel=await api<{rows:{alert:boolean;code:string}[]}>('/api/admin/pricing?panel=1');
          const alerts=panel.rows.filter(p=>p.alert);
          if(alerts.length)setNotice('Registro salvo. Produtos com alerta de margem no catálogo: '+alerts.map(p=>p.code).join(', ')+'.');
        }
      }
      catch{setNotice('Registro salvo. Recarregue para atualizar a lista.');}
    }catch(e){setNotice((e as Error).message);}
    finally{setBusy(false);}
  }
  const list=data?.entries??[];
  const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const visible=list.filter(p=>(!status||(status==='web'?p.web:status==='manual'?!p.web:p.active===(status==='active')))&&
    (!category||category===p.category)&&normalize([p.name,p.phone,p.city,p.email,p.category,p.notes].join(' ')).includes(normalize(search.trim())));
  const categories=Array.from(new Set(list.map(p=>p.category).filter(Boolean))).sort();
  function open(p:Entry){setEntry(p);setNotice('');window.scrollTo(0,0);}
  return <main className="management registry">
    
    <section>
      <span className="eyebrow">ARTDECOR / GESTÃO</span>
      <div className="mg-head"><h1>{modules[kind]}</h1>
      {names[kind]&&!entry&&data&&<button className="primary" disabled={busy} onClick={()=>open({...empty,kind})}>
        {kind==='compras'?'+ Registrar compra':'+ Novo '+names[kind]}</button>}</div>
      {notice&&<p className="mg-note" role="status">{notice}{kind==='compras'&&<a href="/admin/rentabilidade"> Ver rentabilidade →</a>}</p>}
      {!data?!notice&&<p>Carregando…</p>:data.summary?<Dashboard summary={data.summary}/>:
        entry?<Editor entry={entry} entries={list} busy={busy} save={save} cancel={()=>{setEntry(undefined);setNotice('')}}/>:
        kind==='compras'||kind==='relatorios'?<History records={data} report={kind==='relatorios'} busy={busy} cancel={id=>save({id,cancel:true})}/>:<>
          {kind==='clientes'&&<p>Clientes da loja e cadastros manuais. Um cadastro manual não cria uma conta de acesso.</p>}
          <div className="mg-search">
            <input type="search" placeholder="Buscar por nome, contato ou categoria" aria-label="Pesquisar" value={search} onChange={e=>setSearch(e.target.value)}/>
            <select aria-label="Situação ou origem" value={status} onChange={e=>setStatus(e.target.value)}>
              <option value="">Todos</option><option value="active">Ativos</option><option value="inactive">Inativos</option>
              {kind==='clientes'&&<><option value="web">Loja</option><option value="manual">Manual</option></>}
            </select>
            {categories.length>0&&<select aria-label="Categoria" value={category} onChange={e=>setCategory(e.target.value)}>
              <option value="">Todas as categorias</option>{categories.map(c=><option key={c}>{c}</option>)}
            </select>}
          </div>
          <p>{visible.length} de {list.length} registros</p>
          {visible.map(p=><article key={p.id}><div>
            <small>{[p.web?'Loja':kind==='clientes'?'Manual':'',p.category,p.unit,p.active?'Ativo':'Inativo'].filter(Boolean).join(' · ')}</small>
            <h2>{p.name}</h2><p>{[p.phone,p.email,p.city].filter(Boolean).join(' · ')}</p>
            {p.notes&&<p>{p.notes}</p>}
          </div><button className="secondary" onClick={()=>open(p)}>Editar</button></article>)}
        </>}
    </section>
  </main>;
}

function Dashboard({summary:s}:{summary:Summary}){
  const links=[
    ['Contas vencidas',s.overdue,'financeiro'],['Ordens em aberto',s.production,'producao'],['Reposição necessária',s.low,'estoque'],['Alertas de margem',s.warnings,'/admin/rentabilidade'],
    ['Clientes ativos',s.customers,'clientes'],['Fornecedores ativos',s.suppliers,'fornecedores'],
    ['Insumos ativos',s.materials,'insumos'],['Produtos publicados',s.products,'/admin'],
    ['Pedidos de teste',s.orders,'/admin/pedidos'],['Aguardando confirmação',s.pending,'/admin/pedidos']
  ] as const;
  return <>
    <p>Dados da operação local · {new Date().toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'})}</p>
    <div className="mg-stats">{links.map(([label,n,path])=><a key={label} href={path.startsWith('/')?path:'/admin/gestao/'+path}><div>{label}<strong>{n}</strong></div></a>)}</div>
    <article><div><small>COMPRAS DE INSUMOS · MÊS ATUAL</small><h2>{money(Number(s.month))}</h2><p>{s.count} lançamentos válidos</p></div>
    <a className="primary" href="/admin/gestao/compras">Ver compras</a></article>
    <p>Pedidos de teste não geram receita. Compras canceladas ficam fora dos totais.</p>
    <a className="text-button" href="/admin/gestao/relatorios">Consultar preços e exportar relatório →</a>
  </>;
}

function Editor({entry,entries,busy,save,cancel}:{entry:Entry;entries:Entry[];busy:boolean;save:(body:unknown)=>void;cancel:()=>void}){
  const [form,setForm]=useState(entry);
  const [purchase,setPurchase]=useState(()=>({id:crypto.randomUUID(),supplier_id:'',material_id:'',bought:today(),price:'',quantity:'',reference:''}));
  const purchaseMode=form.kind==='compras',material=form.kind==='insumos';
  const selected=entries.find(e=>e.id===purchase.material_id);
  function select(key:'supplier_id'|'material_id',kind:string,label:string){
    const options=entries.filter(e=>e.kind===kind&&e.active);
    return <label>{label}<select required value={purchase[key]} onChange={e=>setPurchase({...purchase,[key]:e.target.value})}>
      <option value="">Selecione</option>{options.map(e=><option key={e.id} value={e.id}>{e.name} {e.unit||e.city}</option>)}
    </select>{!options.length&&<a className="text-button" href={'/admin/gestao/'+kind}>Cadastrar {label.toLowerCase()}</a>}</label>;
  }
  function submit(e:FormEvent){e.preventDefault();save(purchaseMode?purchase:form);}
  return <form onSubmit={submit}><fieldset disabled={busy}>
    <h2 className="wide">{entry.id?'Editar':'Cadastrar'} {names[form.kind]}</h2>
    {purchaseMode?<>{select('supplier_id','fornecedores','Fornecedor')}{select('material_id','insumos','Insumo')}
      <label>Data da compra<input type="date" required max={today()} value={purchase.bought} onChange={e=>setPurchase({...purchase,bought:e.target.value})}/></label>
      <label>Referência ou nota fiscal<input maxLength={120} value={purchase.reference} onChange={e=>setPurchase({...purchase,reference:e.target.value})}/></label>
      <label>Quantidade {selected?.unit}<input inputMode="decimal" required value={purchase.quantity} onChange={e=>setPurchase({...purchase,quantity:e.target.value})}/></label>
      <label>Preço unitário (R$)<input inputMode="decimal" required value={purchase.price} onChange={e=>setPurchase({...purchase,price:e.target.value})}/></label>
      <output className="wide">Total · {money(lineTotal(purchase.quantity,purchase.price))}</output>
      <small className="wide">Registre um insumo por lançamento. Use a mesma referência para agrupar itens da mesma nota. Novas compras dão entrada no estoque e geram contas a pagar. Defina o vencimento e confirme o pagamento em Financeiro.</small>
    </>:<>
      <label>Nome<input required maxLength={120} value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label>
      {material?<label>Unidade<select disabled={!!entry.id} value={form.unit} onChange={e=>setForm({...form,unit:e.target.value})}>{units.map(u=><option key={u}>{u}</option>)}</select></label>:<>
        <label>Telefone com DDD<input type="tel" required={form.web} maxLength={24} value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/></label>
        <label>E-mail<input type="email" readOnly={form.web} maxLength={254} value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></label>
        <label>Cidade<input readOnly={form.web} maxLength={120} value={form.city} onChange={e=>setForm({...form,city:e.target.value})}/></label>
      </>}
      {form.web?<small className="wide">Nome e telefone atualizam o cadastro de compras. E-mail, endereços e pedidos anteriores são preservados.</small>:<>
        <label>Categoria<input maxLength={120} value={form.category} onChange={e=>setForm({...form,category:e.target.value})}/></label>
        <label>Situação<select value={form.active?'active':'inactive'} onChange={e=>setForm({...form,active:e.target.value==='active'})}><option value="active">Ativo</option><option value="inactive">Inativo</option></select></label>
        <label className="wide">Observações<textarea maxLength={500} rows={3} value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})}/></label>
      </>}
    </>}
    <div className="mg-head wide"><button className="secondary" type="button" onClick={cancel}>Cancelar</button><button className="primary">{busy?'Salvando…':'Salvar'}</button></div>
  </fieldset></form>;
}
