import { trackedTranslationStream } from "./aiUsage";
import { sanitizeBiographyCitations } from "../../src/lib/sanitizeBiographyCitations";
/** One-off sandbox editorial/UI translation. Requires managed insertion access; never imported by app runtime. */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';
import { streamResponse } from '@lovable.dev/ai-gateway';
import { protectDesignerContent, restoreDesignerContent, designerContentSourceHash } from '../../src/lib/designerContentTranslation';
const source = JSON.parse(readFileSync('/tmp/french-source.json','utf8'));
source.designers = source.designers.map((d: any) => ({ ...d, biography: sanitizeBiographyCitations(d.biography) }));
const session = JSON.parse(readFileSync('/root/.cache/lovable-auth/session.json','utf8'));
const env=readFileSync('.env','utf8');
const value=(key:string)=>env.match(new RegExp('^'+key+'=["\']?([^"\'\\n]+)','m'))?.[1];
const db=createClient(value('VITE_SUPABASE_URL')!,value('VITE_SUPABASE_PUBLISHABLE_KEY')!,{global:{headers:{Authorization:`Bearer ${session.access_token}`}},auth:{persistSession:false,autoRefreshToken:false}});
const names=[...source.designers.flatMap((d:any)=>[d.name,d.display_name,d.founder].filter(Boolean)),...source.productNames.filter(Boolean),'Maison Affluency','Felix',...Array.from({length:30},(_,i)=>`__MA_VALUE_${i}__`),'{concierge_name}','{trade_tier}','{tier_discount_text}','{first_name_comma}','{first_name}'];
async function translate(texts:string[]):Promise<string[]>{
 const protectedTexts=texts.map(t=>protectDesignerContent(t,names));
 const stream=trackedTranslationStream(() => streamResponse({model:'openai/gpt-6-astra',reasoning:{effort:'low'},input:[{role:'system',content:'Translate the supplied strings into fluent, professional French for a luxury design and architecture platform. Translate prose only: designer/product names, brands, opaque __MA_PROTECTED_####__ tokens, Markdown formatting, HTML and URLs must remain EXACTLY unchanged. Preserve all tokens once in each corresponding string, paragraph breaks, numbers, units and meaning. Do not add information, omit sentences, summarise, or add commentary. Keep standalone layout directives such as left/right/center, image metadata, CSS, technical code and identifiers unchanged. Return JSON only.'},{role:'user',content:JSON.stringify(protectedTexts.map(p=>p.text))}],text:{format:{type:'json_schema',name:'translations',strict:true,schema:{type:'object',properties:{translations:{type:'array',items:{type:'string'}}},required:['translations'],additionalProperties:false}}}}), "localization-french");
 let output='';for await(const e of stream){if(e.type==='response.output_text.delta')output+=e.delta;if(e.type==='response.failed')throw new Error('French translation failed');}
 const parsed=JSON.parse(output).translations;if(!Array.isArray(parsed)||parsed.length!==texts.length)throw new Error('Translation count mismatch');
 return parsed.map((t:string,i:number)=>restoreDesignerContent(t,protectedTexts[i]!));
}
function saveEditorial(table: "designer_content_fr" | "journal_content_fr", row: Record<string, unknown>) {
 const checkpoint = `/tmp/${table}-${Object.values(row)[0]}.json`;
 writeFileSync(checkpoint, JSON.stringify(row));
 const columns = Object.keys(row);
 const csv = Object.values(row).map(value => '"' + String(value ?? '').replaceAll('"', '""') + '"').join(',') + '\n';
 execFileSync('psql', ['-v', 'ON_ERROR_STOP=1', '-c', `COPY public.${table} (${columns.join(',')}) FROM STDIN WITH (FORMAT csv)`], { input: csv, stdio: ['pipe', 'pipe', 'pipe'] });
}
const failures:string[]=[];
async function pool<T>(items:T[],fn:(x:T)=>Promise<void>){let next=0;await Promise.all(Array.from({length:3},async()=>{while(next<items.length && failures.length === 0){const item=items[next++]!;try{await fn(item);}catch(e){failures.push(String(e));console.error('FAILED',String(e));}}}));}
if(process.argv.includes('--editorial')){
 const existing=await db.from('designer_content_fr').select('designer_id,source_hash');if(existing.error)throw existing.error;const saved=new Map(existing.data.map(r=>[r.designer_id,r.source_hash]));
 const pending=source.designers.filter((d:any)=>saved.get(d.id)!==designerContentSourceHash(d));let count=0;
 await pool(pending,async(d:any)=>{const fields=['biography','philosophy','notable_works','specialty'];const input=fields.map(f=>d[f]||'');const nonempty=input.map((t:string,i:number)=>({t,i})).filter((v:any)=>v.t.trim());const result=nonempty.length?await translate(nonempty.map((v:any)=>v.t)):[];const row:any={designer_id:d.id,source_hash:designerContentSourceHash(d),updated_at:new Date().toISOString()};fields.forEach((f,i)=>row[f]=result[nonempty.findIndex((v:any)=>v.i===i)]??'');saveEditorial('designer_content_fr', row);console.log('PROFILE',++count,'/',pending.length,d.slug);});
 const articlesSaved=await db.from('journal_content_fr').select('article_id,source_hash');if(articlesSaved.error)throw articlesSaved.error;const aSaved=new Map(articlesSaved.data.map(r=>[r.article_id,r.source_hash]));
 await pool(source.articles,async(a:any)=>{const hash=designerContentSourceHash({id:a.id,slug:a.slug,name:a.title,biography:a.content,philosophy:a.excerpt});if(aSaved.get(a.id)===hash)return;const [title,excerpt,content]=await translate([a.title,a.excerpt,a.content]);saveEditorial('journal_content_fr', {article_id:a.id,source_hash:hash,title,excerpt,content,updated_at:new Date().toISOString()});console.log('ARTICLE',a.slug);});
}
if(process.argv.includes('--ui') || process.argv.includes('--ui-extra') || process.argv.includes('--templates') || process.argv.includes('--feedback') || process.argv.includes('--labels') || process.argv.includes('--felix')){
 const inventory=JSON.parse(readFileSync(process.argv.includes('--felix') ? '/tmp/french-concierge-inventory.json' : process.argv.includes('--labels') ? '/tmp/french-label-inventory.json' : process.argv.includes('--feedback') ? '/tmp/french-feedback-inventory.json' : process.argv.includes('--templates') ? '/tmp/french-template-inventory.json' : process.argv.includes('--ui-extra') ? '/tmp/french-ui-extra-inventory.json' : '/tmp/french-ui-inventory.json','utf8'));const path=process.argv.includes('--felix') ? '/tmp/french-concierge-translated.json' : process.argv.includes('--labels') ? '/tmp/french-label-translated.json' : process.argv.includes('--feedback') ? '/tmp/french-feedback-translated.json' : process.argv.includes('--templates') ? '/tmp/french-template-translated.json' : process.argv.includes('--ui-extra') ? '/tmp/french-ui-extra-translated.json' : '/tmp/french-ui-translated.json';const saved:Record<string,string>=existsSync(path)?JSON.parse(readFileSync(path,'utf8')):{};
 const exactNames=new Set(names.map((n:string)=>n.toLowerCase().trim()));const pending=inventory.strings.filter((s:string)=>!saved[s]&&!exactNames.has(s.toLowerCase().trim()));const batches:string[][]=[];let batch:string[]=[];let size=0;for(const s of pending){if(batch.length>=60||size+s.length>10000){batches.push(batch);batch=[];size=0;}batch.push(s);size+=s.length;}if(batch.length)batches.push(batch);
 let count=0;await pool(batches,async(b)=>{const result=await translate(b);b.forEach((s,i)=>saved[s]=result[i]!);writeFileSync(path,JSON.stringify(saved,null,2));console.log('UI BATCH',++count,'/',batches.length);});
}
if(failures.length)throw new Error(`${failures.length} translation tasks failed; saved successful work is resumable`);
console.log('FRENCH TRANSLATION COMPLETE');
