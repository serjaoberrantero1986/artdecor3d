'use client';
import {useEffect,useState} from 'react';
import {api,useAccount} from './account-context';
import type {Project} from '../lib/studio.mjs';
type Entry={id:string;name:string;revision:number;updatedAt:string};
const err=(e:unknown)=>(e as Error).message;
export function CloudProjects({project,onOpen,ready}:{project:Project;onOpen:(p:Project)=>void;ready:boolean}){const {user}=useAccount();const [list,setList]=useState<Entry[]>([]),[revisions,setRevisions]=useState<Record<string,number>>({}),[selected,setSelected]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const refresh=async()=>{const result=await api<{projects:Entry[]}>('/api/cloud/projects');setList(result.projects);};
 useEffect(()=>{if(user)void refresh().catch(e=>setNotice(err(e)));},[user?.id]);
 async function act(fn:()=>Promise<void>){setBusy(true);setNotice('');try{await fn();}catch(e){setNotice(err(e));}finally{setBusy(false);}}
 if(!user)return <div className="cloud-panel"><div><b>Projetos na sua conta</b><p>Entre para salvar seus projetos no servidor e abrir em outro dispositivo. Entre antes de editar. Alterações não salvas serão perdidas ao sair da página.</p></div><a className="secondary" href="/conta">Entrar / criar conta</a></div>;
 const currentRevision=revisions[project.id]??0;
 async function save(){
   const result=await api<{revision:number}>('/api/cloud/projects','PUT',{project,revision:currentRevision});
   setRevisions(old=>({...old,[project.id]:result.revision}));
   setSelected(project.id);
   setNotice('Projeto salvo na conta.');
   try{await refresh();}catch{setNotice('Projeto salvo. Atualize a lista para vê-lo.');}
 }
 async function open(){if(!selected||!window.confirm('Abrir o projeto da conta? Alterações não salvas serão perdidas.'))return;const result=await api<{project:Project;revision:number}>('/api/cloud/projects?id='+encodeURIComponent(selected));setRevisions(old=>({...old,[result.project.id]:result.revision}));onOpen(result.project);setNotice('Projeto da conta aberto.');}
 async function remove(){const item=list.find(p=>p.id===selected);if(!item||!window.confirm('Excluir definitivamente esta cópia da conta?'))return;await api('/api/cloud/projects','DELETE',{id:item.id,revision:item.revision});setRevisions(old=>{const next={...old};delete next[item.id];return next;});setSelected('');await refresh();setNotice('Cópia da conta excluída.');}
 return <div className="cloud-panel"><div><span className="eyebrow">PERSISTÊNCIA CENTRALIZADA</span><h3>Projetos na conta</h3><p>Clique em Salvar para guardar o projeto na sua conta e abri-lo em outro navegador.</p></div>
 <div className="cloud-actions"><button className="primary" disabled={busy||!ready} onClick={()=>void act(save)}>Salvar</button></div>
 <label>Projetos salvos na conta<select value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Selecione um projeto</option>{list.map(p=><option key={p.id} value={p.id}>{p.name||'Sem nome'} · revisão {p.revision}</option>)}</select></label><div className="cloud-actions"><button className="secondary" disabled={!selected||busy} onClick={()=>void act(open)}>Abrir da conta</button><button className="secondary" disabled={busy} onClick={()=>void act(refresh)}>Atualizar lista</button><button className="text-button" disabled={!selected||busy} onClick={()=>void act(remove)}>Excluir da conta</button></div><p role="status" className="cloud-message">{busy?'Comunicando com o servidor…':notice}</p></div>;
}
export function CloudQuote({cart,onLoad,onImport,ready}:{cart:Record<string,number>;onLoad:(c:Record<string,number>)=>void;onImport:()=>void;ready:boolean}){const {user}=useAccount();const [revision,setRevision]=useState<number|null>(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');if(!user)return <div className="cloud-panel"><p>Entre para guardar a lista de orçamento na sua conta.</p><a className="secondary" href="/conta">Minha conta</a></div>;
 async function run(fn:()=>Promise<void>){setBusy(true);setNotice('');try{await fn();}catch(e){setNotice(err(e));}finally{setBusy(false);}}
 async function save(){let rev=revision;if(rev===null){const saved=await api<{quote:Record<string,number>;revision:number}>('/api/cloud/quote');if(saved.revision>0){setNotice('Já existe uma lista na conta. Abra-a antes de atualizar.');return;}rev=0;}const result=await api<{revision:number}>('/api/cloud/quote','PUT',{quote:cart,revision:rev});setRevision(result.revision);setNotice('Lista salva na conta.');}
 async function load(){if(!window.confirm('Substituir a lista atual pela versão salva na conta?'))return;const result=await api<{quote:Record<string,number>;revision:number}>('/api/cloud/quote');onLoad(result.quote);setRevision(result.revision);setNotice('Lista da conta aberta.');}
 return <div className="cloud-panel"><h3>Lista de orçamento na conta</h3><div className="cloud-actions"><button className="primary" disabled={!ready||busy} onClick={()=>void run(save)}>Salvar</button><button className="secondary" disabled={!ready||busy} onClick={()=>void run(load)}>Abrir lista da conta</button><button className="secondary" disabled={!ready||busy} onClick={onImport}>Importar lista visitante</button></div><small>Não é um pedido nem reserva de estoque. Clique em Salvar para guardar a lista na conta.</small><p role="status" className="cloud-message">{busy?'Comunicando…':notice}</p></div>;
}
