import {ownerPool} from './dev-db.mjs';
import {emailOf,validEmail} from '../lib/server/security.mjs';
const email=emailOf(process.argv[2]),role=process.argv[3];
if(!validEmail(email)||!['customer','staff','admin'].includes(role)){console.error('Uso: npm.cmd run db:role -- email@exemplo.com admin');process.exit(1);}
const pool=ownerPool();let c;
try{c=await pool.connect();await c.query('BEGIN');const {rows}=await c.query('UPDATE ad_users SET role=$2 WHERE email=$1 RETURNING id',[email,role]);if(!rows[0])throw Error('Conta não encontrada. Crie a conta local pelo site primeiro.');await c.query('DELETE FROM ad_sessions WHERE user_id=$1',[rows[0].id]);await c.query('INSERT INTO ad_audit(event,details) VALUES($1,$2::jsonb)',['role.changed.local',JSON.stringify({target:rows[0].id,role})]);await c.query('COMMIT');console.log('Permissão atualizada para',role,'— entre novamente no site.');}catch(e){await c?.query('ROLLBACK').catch(()=>{});console.error(e.code??e.message);process.exitCode=1;}finally{c?.release();await pool.end();}
