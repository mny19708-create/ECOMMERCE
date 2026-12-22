import bcrypt from 'bcryptjs';
import { query, pool } from '../src/config/db.js';
import { env } from '../src/config/env.js';
const [name,email,password]=process.argv.slice(2);
if(!name||!email||!password||password.length<8){console.error('Usage: npm run admin:create -- "Admin Name" admin@example.com "StrongPassword123"');process.exit(1);}
try{const hash=await bcrypt.hash(password,env.BCRYPT_ROUNDS);const r=await query(`INSERT INTO users(full_name,email,password_hash,role) VALUES($1,$2,$3,'admin') ON CONFLICT(email) DO UPDATE SET full_name=EXCLUDED.full_name,password_hash=EXCLUDED.password_hash,role='admin',is_active=TRUE RETURNING id,full_name,email,role`,[name,email.toLowerCase(),hash]);console.log('Admin account ready:',r.rows[0]);}catch(e){console.error('Could not create admin:',e.message);process.exitCode=1;}finally{await pool.end();}
