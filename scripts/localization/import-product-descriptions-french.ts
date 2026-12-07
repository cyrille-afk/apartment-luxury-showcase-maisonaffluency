/** Imports private translation drafts as the signed-in account. Approval is a separate tool-reviewed operation. */
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import { productDescriptionSourceHash } from '../../src/lib/productDescriptionTranslation';
interface SourceRow { source: string; id: string; name: string; description: string }
const source:{rows:SourceRow[];names:string[]} = JSON.parse(readFileSync('/tmp/french-products-source.json','utf8'));
const translated:Record<string,string> = JSON.parse(readFileSync('/tmp/french-products-translated.json','utf8'));
const session = JSON.parse(readFileSync('/root/.cache/lovable-auth/session.json','utf8'));
const env=readFileSync('.env','utf8');
const value=(key:string)=>env.match(new RegExp('^'+key+'=["\']?([^"\'\\n]+)','m'))?.[1];
const db=createClient(value('VITE_SUPABASE_URL')!,value('VITE_SUPABASE_PUBLISHABLE_KEY')!,{global:{headers:{Authorization:`Bearer ${session.access_token}`}},auth:{persistSession:false,autoRefreshToken:false}});
const keys=new Set<string>();
for(let offset=0;;offset+=500){const {data,error}=await db.from('product_description_content_fr').select('source_table,product_id,source_hash').order('source_table').order('product_id').order('source_hash').range(offset,offset+499);if(error)throw error;for(const r of data??[])keys.add(`${r.source_table}:${r.product_id}:${r.source_hash}`);if((data?.length??0)<500)break;}
const selected=process.argv.includes('--partial') ? source.rows.filter(r=>translated[r.description]) : source.rows;
const rows=selected.map(r=>{const fr=translated[r.description];if(!fr?.trim())throw new Error(`Missing translation for ${r.source}:${r.id}`);return {source_table:r.source,product_id:r.id,source_hash:productDescriptionSourceHash(r.description),source_description:r.description,description_fr:fr};});
const pending=rows.filter(r=>!keys.has(`${r.source_table}:${r.product_id}:${r.source_hash}`));
for(let i=0;i<pending.length;i+=40){const {error}=await db.from('product_description_content_fr').insert(pending.slice(i,i+40));if(error)throw error;console.log('PRIVATE DRAFTS',Math.min(i+40,pending.length),'/',pending.length);}
console.log('IMPORT COMPLETE',rows.length,'source rows; all remain unapproved until reviewed');
