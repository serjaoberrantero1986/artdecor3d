'use client';
import {usePathname} from 'next/navigation';
import {useAccount} from '../account-context';
import Menu from './menu';
import './admin.css';

export default function AdminLayout({children}:{children:React.ReactNode}){
  const path=usePathname();
  const {user,ready}=useAccount();
  if(!ready)return <main className="shell account-shell">Verificando acesso…</main>;
  if(user?.role!=='admin')return <main className="shell account-shell">Área restrita. <a href="/conta">Minha conta</a></main>;
  const key=path.split('/').pop()!;
  const current=['admin','fotos','precos'].includes(key)?'produtos':key;
  return <div className="admin-frame"><Menu current={current}/><div className="admin-body">{children}</div></div>;
}
