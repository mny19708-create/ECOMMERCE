import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from '../src/config/db.js';
const here=path.dirname(fileURLToPath(import.meta.url));
try{const sql=await fs.readFile(path.join(here,'../database/schema.sql'),'utf8');await pool.query(sql);console.log('PostgreSQL schema created successfully.');}
catch(error){console.error('Database setup failed:',error.message);process.exitCode=1;}
finally{await pool.end();}
