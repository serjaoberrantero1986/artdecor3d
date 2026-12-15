import pg from 'pg';
const {Pool}=pg;
export function assertLocal(url){let u;try{u=new URL(url);}catch{throw Error('URL de banco não configurada.');}if(u.protocol!=='postgresql:'||!['127.0.0.1','localhost'].includes(u.hostname)||u.pathname!=='/artdecor3d_dev'||u.port!=='55432')throw Error('Este script só aceita artdecor3d_dev local na porta 55432.');return u;}
export function ownerPool(){assertLocal(process.env.ADMIN_DATABASE_URL);return new Pool({connectionString:process.env.ADMIN_DATABASE_URL,max:1,connectionTimeoutMillis:5000,statement_timeout:20000});}
