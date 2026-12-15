import Link from 'next/link';
import {modules} from '../../lib/management';

export default function Menu({current}:{current:string}){
  const links=[
    ['painel',modules.painel,'/admin/gestao/painel'],
    ['produtos','Produtos','/admin'],['rentabilidade','Rentabilidade','/admin/rentabilidade'],['pedidos','Pedidos','/admin/pedidos'],['studio','Studio','/admin/studio'],
    ...Object.entries(modules).filter(([k])=>k!=='painel').map(([k,v])=>[k,v,'/admin/gestao/'+k]),
    ['conta','Minha conta','/conta'],['loja','Voltar à loja ↗','/']
  ];
  return <aside className="admin-menu"><img src="/images/logo.png" alt="ArtDecor 3D"/><span className="eyebrow">GESTÃO</span>
    <nav aria-label="Gestão">{links.map(([key,label,href])=><Link key={key} href={href} aria-current={key===current?'page':undefined}>{label}</Link>)}</nav>
  </aside>;
}
