// Overlay only in a disposable checkout; never commit generated application files.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
assert.equal(process.env.GITHUB_ACTIONS,'true');
assert.equal(process.env.RUNNER_ENVIRONMENT,'github-hosted');
assert.equal(process.env.GITHUB_EVENT_NAME,'push');
assert.equal(process.env.GITHUB_REF,'refs/heads/test/q05-2-laboratorio-v0.8.6');
assert.equal(process.env.H00_DISPOSABLE,'yes');
async function patch(path,fn){
  const before=await readFile(path,'utf8'),after=fn(before);
  assert.notEqual(before,after,path);
  await writeFile(path,after);
}
const notice='DEMONSTRAÇÃO H00 — dados fictícios. Estimativas não vinculantes. Sem vendas, cadastro ou envio de dados.';
await patch('app/layout.tsx',s=>s.replace('<body><ThemeSwitch/>','<body><div id="h00-notice" role="status" style={{padding:12,textAlign:"center",background:"#efe3cb",color:"#29231c",fontWeight:700}}>'+notice+'</div><ThemeSwitch/>'));
await patch('app/home.tsx',s=>s.replace(/<a href="\/conta" onClick=\{\(\)=>setMenu\(false\)\}>\{user\?'Minha conta':'Entrar'\}<\/a>/,'<a href="/studio">Studio de demonstração</a>').replace(/href="https:\/\/wa\.me\/[^"]+"/g,'href="#h00-notice"').replace(/href="mailto:[^"]+"/g,'href="#h00-notice"').replaceAll('Conversar com a ArtDecor','Contato indisponível na demonstração').replaceAll('WhatsApp (15) 99778-1470','Contato desativado').replaceAll('artdecor3d@gmail.com','Contato desativado'));
await patch('app/produtos/[codigo]/page.tsx',s=>s.replace(/href="mailto:[^"]+"/g,'href="#h00-notice"').replaceAll('artdecor3d@gmail.com','Contato desativado'));
await patch('app/studio.tsx',s=>s.replace('Estimativa de materiais · Salto de Pirapora/SP · (15) 99778-1470','DEMONSTRAÇÃO — estimativa não vinculante; dados fictícios'));
await writeFile('app/shopping.tsx',"'use client';\nimport type {ReactNode} from 'react';\nexport function CartButton({onOpen:_onOpen}:{onOpen?:()=>void}){return null;}\nexport function Contact({message:_message}:{message:string}){return <p>Contato desativado na demonstração.</p>;}\nexport function Add({code:_code,quantity:_quantity,price:_price}:{code:string;quantity:number;price:number}){return <p>Venda desativada — preço ilustrativo.</p>;}\nexport default function ShoppingProvider({children}:{children:ReactNode}){return <>{children}</>;}\n");
await writeFile('app/cloud-controls.tsx',"'use client';\nimport type {Project} from '../lib/studio.mjs';\nexport function CloudProjects(_props:{project:Project;onOpen:(p:Project)=>void;ready:boolean}){return <p className=\"fineprint\">Simulação temporária: não há salvamento na conta. Não insira dados pessoais.</p>;}\nexport function CloudQuote(_props:{cart:Record<string,number>;onLoad:(c:Record<string,number>)=>void;onImport:()=>void;ready:boolean}){return <p>Orçamento ilustrativo sem persistência.</p>;}\n");
await mkdir('app/studio',{recursive:false});
await writeFile('app/studio/page.tsx',"import Studio from '../studio';\nimport {catalog} from '../../lib/server/storefront';\nexport const dynamic='force-dynamic';\nexport default async function Page(){const products=await catalog();return <main className=\"shell\"><a href=\"/\">Voltar à coleção</a><h1>Studio de demonstração</h1>{products.length?<Studio products={products}/>:<p>Catálogo indisponível.</p>}</main>;}\n");
console.log('H00 OVERLAY: guest Studio, notice, no cart/contact/cloud persistence; production files unchanged in Git');
