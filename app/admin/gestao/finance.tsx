'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {api} from '../../account-context';
import {today} from '../../../lib/management';
import {money} from '../../../lib/shop';
import {payments,parseAmount} from '../../../lib/pos.mjs';
import './finance.css';

type Entry={id:string;order_id?:string;advance?:boolean;planned?:boolean;reconciliation?:string;reference?:string;reason?:string;source:string;category:string;description:string;amount:number;due:string|null;
  paid_at:string|null;voided_at:string|null;method:keyof typeof payments;responsible:string;paid_name:string};
type Month={month:string;income:number;outgoing:number;revenue:number;costs:number;missing:number;expenses:number;other:number;balance:number};
type Drawer={id:string;opener:string;opened_at:string;opening:number;expected:number};
type Closed=Drawer&{closer:string;closed_at:string;counted:number;note:string};
type OrderAccount={id:string;status:string;total:number;received:number;returned:boolean;linked:boolean;installments:{due:string;amount:number;paid:number;remaining:number}[]};
type Data={orderAccounts:OrderAccount[];months:Month[];entries:Entry[];drawer:Drawer|null;closed:Closed[];commercialEnabled:boolean;reconciliation:{legacy:number;divergent:number;excessive:number}};
const url='/api/admin/management/financeiro';
const date=(s:string)=>new Date(s).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'});
const monthLabel=(m:string)=>m.split('-').reverse().join('/');
const tabs=['Visão geral','Contas','Extrato','Caixa diário'];
const options=['Energia','Água','Aluguel','Transporte','Manutenção','Serviços','Outras receitas','Outras despesas'];
const sum=(entries:Entry[])=>entries.reduce((n,e)=>n+e.amount,0);

export default function Finance(){
  const [month,select]=useState(()=>today().slice(0,7)),[tab,go]=useState(0);
  const [data,setData]=useState<Data>(),[busy,setBusy]=useState(false),[message,notice]=useState('');
  const [search,query]=useState(''),[filter,choose]=useState(''),[version,reload]=useState(0);
  const [editing,edit]=useState<Entry>(),[amount,count]=useState(''),[adding,add]=useState(false);
  const [token,setToken]=useState('');
  useEffect(()=>{
    let live=true;
    setData(undefined);setToken(crypto.randomUUID());
    api<Data>(url+'?month='+month).then(d=>{if(live)setData(d)})
      .catch(e=>{if(live)notice(e.message)});
    return ()=>{live=false};
  },[month,version]);
  function reset(){edit(undefined);add(false);count('');notice('');query('');choose('')}
  async function save(payload:Record<string,unknown>){
    if(busy)return;
    setBusy(true);notice('');
    try{
      await api(url,'POST',payload);
      reset();notice('Registro salvo.');reload(n=>n+1);
    }catch(e){notice((e as Error).message)}
    finally{setBusy(false)}
  }
  function submit(e:FormEvent<HTMLFormElement>,action:string,id:string){
    e.preventDefault();
    const fields=Object.fromEntries(new FormData(e.currentTarget));
    if(action==='settle'&&!confirm('Confirmar que o valor de '+money(Math.abs(editing!.amount))+' já foi pago ou recebido?'))return;
    if(action==='order_refund'&&!confirm('Confirma que o reembolso já foi realizado? O sistema não movimentará dinheiro.'))return;
    if(action==='order_receive'&&!confirm('Confirmar que '+money(parseAmount(String(fields.amount)))+' foi efetivamente recebido? Nenhuma cobrança será processada.'))return;
    if(action==='close'&&!confirm('Encerrar a conferência deste caixa?'))return;
    void save({...fields,action,id,...(['order_receive','order_refund'].includes(action)?{order:editing!.id}:{}),expected:data?.drawer?.expected});
  }
  const orderEntry=editing?.source==='order'||editing?.source==='order_refund_due';
  const pending=data?.entries.filter(e=>!e.paid_at&&!e.voided_at)??[];
  const m=data?.months.at(-1),drawer=data?.drawer;
  const overdue=(e:Entry)=>!!e.due&&e.due<today();
  const categories=new Map<string,number>();
  for(const e of data?.entries??[]){
    if(e.paid_at&&e.amount<0)categories.set(e.category,(categories.get(e.category)??0)-e.amount);
  }
  const max=Math.max(1,...(data?.months??[]).flatMap(r=>[r.income,r.outgoing]));
  const entries=(tab===1?pending:data?.entries.filter(e=>e.paid_at||e.voided_at)??[]).filter(e=>
    (e.description+' '+e.category).toLowerCase().includes(search.toLowerCase())&&
    (!filter||(filter==='late'?overdue(e):filter==='in'?e.amount>0:e.amount<0)));
  return <main className="management registry finance"><section>
    <span className="eyebrow">ARTDECOR GESTÃO</span><h1>Financeiro</h1>
    <div className="mg-search">
      <label>Mês de referência<input type="month" value={month} disabled={busy} onChange={e=>{
        if(/^\d{4}-\d{2}$/.test(e.target.value)){reset();select(e.target.value)}
      }}/></label>
      <button className="text-button" disabled={busy} onClick={()=>{reset();reload(n=>n+1)}}>Atualizar dados</button>
    </div>
    <div className="fin-tabs">{tabs.map((text,i)=><button key={text} className={tab===i?'primary':'secondary'}
      disabled={busy} aria-pressed={tab===i} onClick={()=>{reset();go(i)}}>{text}</button>)}</div>
    {message&&<p className="mg-note" role="status">{message}</p>}
    {!data||!m?!message&&<p>Carregando…</p>:tab===0?<>
      <h2>Fluxo de caixa · {monthLabel(month)}</h2>
      <div className="mg-stats">{[['Entradas',m.income],['Saídas',m.outgoing],['Saldo do mês',m.income-m.outgoing],['Saldo acumulado',m.balance]].map(([k,v])=>
        <div key={k}>{k}<strong>{money(Number(v))}</strong></div>)}</div>
      <p>Valores confirmados em todas as formas de pagamento. O acumulado parte de zero e inclui os registros anteriores ao mês selecionado.</p>
      <div className="mg-comparison"><h2>Últimos seis meses</h2>
        {data.months.map(r=><div className="fin-chart" key={r.month}>
          <b>{monthLabel(r.month)}</b>
          <div><small>Entradas · {money(r.income)}</small><i style={{width:r.income/max*100+'%'}}/>
            <small>Saídas · {money(r.outgoing)}</small><i style={{width:r.outgoing/max*100+'%'}}/></div>
        </div>)}
      </div>
      {categories.size>0&&<details><summary>Saídas por categoria</summary>
        {[...categories.entries()].sort((a,b)=>b[1]-a[1]).map(([category,value])=>
          <article key={category}><div>{category}</div><b>{money(value)}</b></article>)}
      </details>}
      <h2>Resultado estimado · {monthLabel(month)}</h2>
      <article><div>Vendas e pedidos concluídos, menos cancelamentos e devoluções</div><b>{money(m.revenue)}</b></article>
      <article><div>Custos e taxas estimados das vendas</div><b>{m.missing?'Incompletos':money(m.costs)}</b></article>
      <article><div>Outras receitas recebidas</div><b>{money(m.other)}</b></article>
      <article><div>Despesas manuais pagas</div><b>{money(m.expenses)}</b></article>
      <article><div>Lucro estimado</div><b>{m.missing?'Custo pendente':money(m.revenue+m.other-m.costs-m.expenses)}</b></article>
      <p>As vendas usam os custos previstos e as taxas da precificação na data do registro. O cancelamento reverte o resultado. Compras afetam o caixa quando pagas. Evite repetir em despesas valores já incluídos na precificação.</p>
      <h2>Conferência de pedidos</h2>
      <p>Pedidos concluídos anteriores sem vínculo: {data.reconciliation.legacy} · Divergentes: {data.reconciliation.divergent} · Recebimentos acima do total: {data.reconciliation.excessive}.</p>
      <p>Pedidos antigos exigem revisão individual; não são lançados novamente. Receita do pedido é reconhecida na conclusão; adiantamentos entram no caixa, sem antecipar receita. Devolução integral reverte o resultado; reembolso só entra no caixa quando registrado.</p>
      <details><summary>Pedidos, adiantamentos e parcelas</summary>
        {data.orderAccounts.map(o=><article key={o.id}><div><h2><a href={'/admin/pedidos#'+o.id}>Pedido #{o.id.slice(0,8)}</a></h2>
          <p>{o.returned?'Devolvido':o.status==='cancelled'?'Cancelado':o.status==='completed'?'Concluído':'Em andamento'} · Total {money(o.total)} · Recebido líquido {money(o.received)}</p>
          {o.installments.map(i=><p key={i.due}>{i.due.split('-').reverse().join('/')} · {money(i.amount)} · Pago {money(i.paid)} · Saldo {money(i.remaining)}</p>)}
          {!o.returned&&o.status!=='cancelled'&&!o.installments.length&&<button disabled={busy||!data.commercialEnabled} className="secondary" onClick={()=>{
            const count=prompt('Número de parcelas (1 a 24)');if(count===null)return;
            const first=prompt('Primeiro vencimento (AAAA-MM-DD)',today());if(!first)return;
            if(confirm('Registrar plano de parcelas, sem cobrança automática?'))void save({action:'order_plan',id:o.id,count:Number(count),first});
          }}>Programar parcelas</button>}
          {o.received>0&&<button disabled={busy||!data.commercialEnabled} className="secondary" onClick={()=>{edit({id:o.id,order_id:o.id,source:'order_refund_due',category:'Pedidos',description:'Reembolso pedido #'+o.id.slice(0,8),amount:-o.received,due:null,paid_at:null,voided_at:null,method:'pix',responsible:'',paid_name:''});go(1);}}>Registrar reembolso efetivo</button>}
        </div></article>)}
      </details>
      {pending.some(overdue)&&<p className="mg-note">Contas vencidas · {pending.filter(overdue).length}</p>}
      <button className="secondary" onClick={()=>go(1)}>Ver contas em aberto ({pending.length})</button>
    </>:tab===3?<>
      <h2>Conferência do dinheiro físico</h2>
      <p>Somente movimentos em dinheiro registrados durante a abertura entram na conferência. O fundo inicial não é uma receita. Pix e cartões ficam no extrato.</p>
      {drawer&&<div className="mg-comparison">
        <p>Aberto por {drawer.opener} · {date(drawer.opened_at)}</p>
        <p>Fundo inicial {money(drawer.opening)} · Movimento {money(drawer.expected-drawer.opening)}</p>
        <h2>Esperado · {money(drawer.expected)}</h2>
      </div>}
      <form onSubmit={e=>submit(e,drawer?'close':'open',drawer?.id??token)}><fieldset disabled={busy}>
        <label>{drawer?'Dinheiro contado':'Fundo inicial'} (R$)<input name="amount" inputMode="decimal" required value={amount} onChange={e=>count(e.target.value)}/></label>
        {drawer&&parseAmount(amount)>=0&&parseAmount(amount)!==drawer.expected&&
          <label>Justifique a diferença de {money(parseAmount(amount)-drawer.expected)}<input required name="note" maxLength={200}/></label>}
        <button className="primary">{drawer?'Fechar caixa':'Abrir caixa'}</button>
      </fieldset></form>
      <h2>Fechamentos · {monthLabel(month)}</h2>
      {!data.closed.length&&<p>Nenhum fechamento neste mês.</p>}
      {data.closed.map(d=><article key={d.id}><div><b>{date(d.closed_at)} · {d.closer}</b>
        <p>Abertura · {date(d.opened_at)} · {d.opener} · {money(d.opening)}</p>
        <p>Esperado {money(d.expected)} · Contado {money(d.counted)}</p><p>{d.note}</p></div>
        <strong>Diferença · {money(d.counted-d.expected)}</strong></article>)}
    </>:<>
      {tab===1?<><h2>Contas em aberto · todos os vencimentos</h2>
        <div className="mg-stats"><div>A receber<strong>{money(sum(pending.filter(e=>e.amount>0)))}</strong></div>
          <div>A pagar<strong>{money(-sum(pending.filter(e=>e.amount<0))||0)}</strong></div>
          <div>Vencidas<strong>{pending.filter(overdue).length}</strong></div></div>
        <p>Novas compras geram contas a pagar. Confirme somente pagamentos ou recebimentos já realizados. O sistema não movimenta dinheiro no banco.</p>
        {!adding&&!editing&&<button className="primary" onClick={()=>{reset();add(true)}}>+ Nova conta</button>}
        {adding&&<form onSubmit={e=>submit(e,'create',token)}><fieldset disabled={busy}>
          <label>Tipo<select name="direction"><option value="out">A pagar</option><option value="in">A receber</option></select></label>
          <label>Categoria<input name="category" required maxLength={50} list="categories"/></label>
          <datalist id="categories">{options.map(v=><option key={v} value={v}/>)}</datalist>
          <label>Descrição ou referência<input required name="description" maxLength={120}/></label>
          <label>Valor (R$)<input name="amount" inputMode="decimal" required/></label>
          <label>Vencimento<input type="date" required name="due" defaultValue={today()}/></label>
          <button className="primary">Salvar conta</button><button type="button" className="text-button" onClick={reset}>Voltar</button>
        </fieldset></form>}
        {editing&&<><h2>{editing.description} · {money(Math.abs(editing.amount))}</h2>
          {orderEntry&&!data.commercialEnabled&&<p>Recebimentos de pedidos bloqueados até liberação comercial.</p>}
          {editing.source!=='order_refund_due'&&!editing.advance&&!editing.planned&&<form onSubmit={e=>submit(e,editing.source==='order'?'order_due':'due',editing.id)}><fieldset disabled={busy||(orderEntry&&!data.commercialEnabled)}>
            <label>Vencimento<input type="date" name="due" required defaultValue={editing.due??today()}/></label>
            <button className="secondary">Salvar vencimento</button>
          </fieldset></form>}
          <form onSubmit={e=>submit(e,editing.source==='order_refund_due'?'order_refund':editing.source==='order'?'order_receive':'settle',orderEntry?token:editing.id)}><fieldset disabled={busy||(orderEntry&&!data.commercialEnabled)}>
            {orderEntry&&<><label>{editing.source==='order_refund_due'?'Valor reembolsado':'Valor recebido'} (R$)<input name="amount" inputMode="decimal" required defaultValue={(Math.abs(editing.amount)/100).toFixed(2)}/></label><label>Referência da conferência (opcional)<input name="reference" maxLength={120}/></label>{editing.source==='order_refund_due'&&<label>Motivo do reembolso<input name="reason" required maxLength={200}/></label>}<p>Confirme somente valor efetivamente movimentado. O histórico original será preservado.</p></>}
            <label>Forma de pagamento<select required name="method" defaultValue=""><option value="">Selecione</option>
              {Object.entries(payments).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
            <button className="primary">{editing.amount>0?'Confirmar recebimento':'Confirmar pagamento'}</button>
            {editing.source==='manual'&&<button type="button" className="text-button" onClick={()=>{
              if(confirm('Cancelar esta conta pendente?'))void save({action:'void',id:editing.id})
            }}>Cancelar conta</button>}
            <button type="button" className="text-button" onClick={reset}>Voltar</button>
          </fieldset></form></>}
      </>:<h2>Extrato · {monthLabel(month)}</h2>}
      {!editing&&!adding&&<>
        <div className="mg-search"><input aria-label="Pesquisar" placeholder="Descrição ou categoria" value={search} onChange={e=>query(e.target.value)}/>
          <select aria-label="Filtrar" value={filter} onChange={e=>choose(e.target.value)}>
            <option value="">Todos</option><option value="in">{tab===1?'A receber':'Entradas'}</option>
            <option value="out">{tab===1?'A pagar':'Saídas'}</option>{tab===1&&<option value="late">Vencidas</option>}
          </select></div>
        {!entries.length&&<p>Nenhum lançamento encontrado.</p>}
        {entries.map(e=><article key={e.id}><div><small>{e.category} · {e.responsible}</small>
          <h2>{e.description}</h2>{e.order_id&&<a href={'/admin/pedidos#'+e.order_id}>Consultar pedido</a>}
          <p>{e.voided_at?'Cancelada · '+date(e.voided_at):e.paid_at?date(e.paid_at)+' · '+payments[e.method]+' · '+e.paid_name:
            e.due?(overdue(e)?'Vencida · ':'Vencimento · ')+e.due.split('-').reverse().join('/'):'Sem vencimento definido'}</p>
        {e.reason&&<p>Motivo: {e.reason}</p>}{e.reconciliation&&<p>Conferido · {e.reconciliation}</p>}
        </div><b>{money(e.amount)}</b>{tab===2&&['order_receipt','order_refund'].includes(e.source)&&!e.reconciliation&&<button className="secondary" disabled={busy||!data.commercialEnabled} onClick={()=>{const reference=prompt('Referência do comprovante conferido');if(!reference)return;const amount=prompt('Valor confirmado no comprovante (R$)',(Math.abs(e.amount)/100).toFixed(2));if(amount===null)return;const cents=parseAmount(amount);if(cents<=0)return notice('Valor inválido.');if(confirm('Confirmar conferência do valor e forma de pagamento '+payments[e.method]+'?'))void save({action:'order_reconcile',id:e.id,reference,amountCents:Math.sign(e.amount)*cents,method:e.method});}}>Conferir comprovante</button>}{tab===1&&<button className="secondary" onClick={()=>{edit(e);notice('');window.scrollTo(0,0)}}>Conferir</button>}</article>)}
      </>}
    </>}
  </section></main>;
}
