'use client';
import {createContext,useContext,useEffect,useState,useCallback} from 'react';
export type User={id:string;name:string;email:string;role:'customer'|'staff'|'admin'};
type Account={user:User|null;ready:boolean;registration:boolean;error:string;refresh:()=>Promise<void>};
const Context=createContext<Account|null>(null);
export async function api<T>(path:string,method='GET',data?:unknown):Promise<T>{const res=await fetch(path,{method,credentials:'same-origin',cache:'no-store',...(method!=='GET'?{headers:{'Content-Type':'application/json'},body:JSON.stringify(data??{})}:{})});const result=await res.json().catch(()=>({error:'Resposta inválida do servidor.'}));if(!res.ok)throw new Error(result.error||'Não foi possível concluir.');return result as T;}
export function AccountProvider({children}:{children:React.ReactNode}){const [user,setUser]=useState<User|null>(null),[ready,setReady]=useState(false),[registration,setRegistration]=useState(false),[error,setError]=useState('');const refresh=useCallback(async()=>{try{const result=await api<{user:User|null;registration:boolean}>('/api/account/me');setUser(result.user);setRegistration(result.registration);setError('');}catch(e){setError((e as Error).message);/* preserve last known scope on connection failure */}finally{setReady(true);}},[]);useEffect(()=>{void refresh();},[refresh]);return <Context.Provider value={{user,ready,registration,error,refresh}}>{children}</Context.Provider>;}
export function useAccount(){const context=useContext(Context);if(!context)throw Error('AccountProvider ausente');return context;}
export function scopedKey(base:string,user:User|null){return user?`${base}:account:${user.id}`:base;}
