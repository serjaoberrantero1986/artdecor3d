import {db} from '../../../../lib/server/db.mjs';
import {json,handle,requireUser,HttpError} from '../../../../lib/server/http.mjs';
import {canManage,canViewUsers} from '../../../../lib/server/security.mjs';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(){return handle(async()=>{const u=await requireUser();if(!canManage(u.role))throw new HttpError(403,'Acesso restrito.');const {rows}=await db().query('SELECT (SELECT count(*)::int FROM ad_users) AS accounts,(SELECT count(*)::int FROM ad_projects) AS projects,(SELECT count(*)::int FROM ad_quotes) AS quotes,(SELECT count(*)::int FROM ad_products) AS products');const users=canViewUsers(u.role)?(await db().query('SELECT id,name,email,role,created_at FROM ad_users ORDER BY created_at DESC LIMIT 100')).rows:undefined;return json({counts:rows[0],users});});}
