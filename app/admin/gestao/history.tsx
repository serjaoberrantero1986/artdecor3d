import {useState} from 'react';
import type {Records,Purchase} from '../../../lib/management';
import {money} from '../../../lib/shop';

const date=(s:string)=>s.split('-').reverse().join('/');
const number=(n:number)=>n.toLocaleString('pt-BR',{maximumFractionDigits:3});
function exportCsv(rows:Purchase[]){
  const lines=[['Data','Fornecedor','Insumo','Unidade','Quantidade','Preço unitário (R$)','Total (R$)','Referência','Situação'],
    ...rows.map(r=>[date(r.bought),r.supplier,r.material,r.unit,r.quantity.replace('.',','),(r.unit_cents/100).toFixed(2).replace('.',','),
      (Number(r.total_cents)/100).toFixed(2).replace('.',','),r.reference,r.cancelled?'Cancelada':'Registrada'])];
  const cell=(s:string)=>'"'+(/^[\s]*[=+@-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"';
  const csv=lines.map(row=>row.map(cell).join(';')).join('\r\n');
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));
  link.download='artdecor-compras.csv';link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}

export default function History({records,report,busy,cancel}:{records:Records;report:boolean;busy:boolean;cancel:(id:string)=>void}){
  const [from,setFrom]=useState(''),[to,setTo]=useState(''),[supplier,setSupplier]=useState(''),[material,setMaterial]=useState('');
  const [search,setSearch]=useState(''),[state,setState]=useState(report?'valid':'');
  const rows=records.purchases.filter(r=>(!from||r.bought>=from)&&(!to||r.bought<=to)&&
    (!supplier||supplier===r.supplier_id)&&(!material||material===r.material_id)&&(!state||r.cancelled===(state==='cancelled'))&&
    [r.reference,r.material,r.supplier].some(s=>s.toLowerCase().includes(search.toLowerCase().trim())));
  const valid=rows.filter(r=>!r.cancelled);
  const total=valid.reduce((n,r)=>n+Number(r.total_cents),0);
  const groups=new Map<string,Purchase[]>();
  for(const r of valid){
    const key=r.material_id+'-'+r.supplier_id;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key)!.push(r);
  }
  return <>
    <p>Filtre o histórico de compras por período, fornecedor ou material. Totais excluem cancelamentos.</p>
    <div className="mg-filters">
      <label>De<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label>
      <label>Até<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label>
      <label>Fornecedor<select value={supplier} onChange={e=>setSupplier(e.target.value)}><option value="">Todos</option>
        {records.entries.filter(e=>e.kind==='fornecedores').map(e=><option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
      <label>Insumo<select value={material} onChange={e=>setMaterial(e.target.value)}><option value="">Todos</option>
        {records.entries.filter(e=>e.kind==='insumos').map(e=><option key={e.id} value={e.id}>{e.name} · {e.unit}</option>)}</select></label>
      <label>Situação<select value={state} onChange={e=>setState(e.target.value)}><option value="">Todas</option><option value="valid">Registradas</option><option value="cancelled">Canceladas</option></select></label>
      <label>Buscar<input type="search" placeholder="Nome ou referência" value={search} onChange={e=>setSearch(e.target.value)}/></label>
    </div>
    {from&&to&&from>to&&<p role="alert">A data inicial deve vir antes da final.</p>}
    <div className="mg-head"><h2>{money(total)} · {valid.length} lançamentos válidos</h2>
      <button className="secondary" disabled={!rows.length} onClick={()=>exportCsv(rows)}>Exportar CSV</button></div>
    {report&&valid.length>0&&<div className="mg-comparison"><h2>Comparativo por insumo e fornecedor</h2>
      {Array.from(groups,([key,items])=>{
        const [last,prev]=items;
        const q=items.reduce((n,r)=>n+Number(r.quantity),0);
        const sum=items.reduce((n,r)=>n+Number(r.total_cents),0);
        return <article key={key}><div><h2>{last.material} · {last.supplier}</h2>
          <p>{number(q)} {last.unit} · Total {money(sum)} · Média ponderada {money(sum/q)}/{last.unit}</p>
          <small>Último preço {money(last.unit_cents)}/{last.unit} em {date(last.bought)}
          {prev&&' · Anterior '+money(prev.unit_cents)+' · Variação '+number((last.unit_cents/prev.unit_cents-1)*100)+'%'}</small>
        </div></article>;
      })}</div>}
    <h2>Histórico de compras</h2>
    {!rows.length&&<p>Nenhum lançamento encontrado.</p>}
    {rows.map(r=><article key={r.id}>
      <div><small>{date(r.bought)} · {r.cancelled?'Cancelada':'Registrada'} {r.reference&&' · '+r.reference}</small>
        <h2>{r.material} · {r.supplier}</h2>
        <p>{number(Number(r.quantity))} {r.unit} × {money(r.unit_cents)}</p></div>
      <span>{money(Number(r.total_cents))}</span>
      {!report&&!r.cancelled&&<button className="text-button" disabled={busy} onClick={()=>{
        if(confirm('Cancelar a compra de '+r.material+' por '+money(Number(r.total_cents))+'? O lançamento ficará no histórico e sairá dos totais.'))cancel(r.id);
      }}>Cancelar compra</button>}
    </article>)}
  </>;
}
