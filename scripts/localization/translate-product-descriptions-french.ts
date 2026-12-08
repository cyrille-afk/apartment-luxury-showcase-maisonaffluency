import { trackedTranslationStream } from "./aiUsage";
/** One-off resumable generation; no writes to original catalogue or runtime AI calls. */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { streamResponse } from '@lovable.dev/ai-gateway';
import { protectDesignerContent, restoreDesignerContent } from '../../src/lib/designerContentTranslation';
interface SourceRow { source: string; id: string; name: string; description: string }
const source: {rows:SourceRow[];names:string[]} = JSON.parse(readFileSync('/tmp/french-products-source.json','utf8'));
const checkpoint='/tmp/french-products-translated.json';
const saved:Record<string,string> = existsSync(checkpoint) ? JSON.parse(readFileSync(checkpoint,'utf8')) : {};
const names = [...source.names, 'Maison Affluency', 'Felix'];
const pending=[...new Set(source.rows.map(r=>r.description))].filter(s=>!saved[s]);
const batches:string[][]=[];let batch:string[]=[],size=0;
for(const text of pending){if(batch.length>=12||size+text.length>9500){batches.push(batch);batch=[];size=0;}batch.push(text);size+=text.length;}if(batch.length)batches.push(batch);
let next=0,done=0,failed=false;
await Promise.all(Array.from({length:4},async()=>{while(next<batches.length&&!failed){const b=batches[next++]!;try{
 const protectedTexts=b.map(text=>protectDesignerContent(text,names));
 const stream=trackedTranslationStream(() => streamResponse({model:'openai/gpt-6-astra',reasoning:{effort:'low'},input:[{role:'system',content:'Translate every product description into fluent, faithful French for Maison Affluency. Preserve meaning, every sentence and paragraph, and all product/designer/brand names, URLs, HTML, Markdown, numbers and units EXACTLY. Opaque __MA_PROTECTED_####__ tokens must appear once in the corresponding output, unchanged. Do not add claims, facts, prices or marketing exaggeration; do not summarise. Return one translation per input in order. Return JSON only.'},{role:'user',content:JSON.stringify(protectedTexts.map(p=>p.text))}],text:{format:{type:'json_schema',name:'translations',strict:true,schema:{type:'object',properties:{translations:{type:'array',items:{type:'string'}}},required:['translations'],additionalProperties:false}}}}), "localization-product-descriptions-french");
 let output='';for await(const event of stream){if(event.type==='response.output_text.delta')output+=event.delta;}
 const parsed:unknown=JSON.parse(output);if(!parsed||typeof parsed!=='object'||!('translations' in parsed)||!Array.isArray(parsed.translations)||parsed.translations.length!==b.length)throw new Error('Translation count mismatch');
 const restored=parsed.translations.map((value:unknown,i:number)=>{if(typeof value!=='string'||!value.trim())throw new Error('Empty translation');return restoreDesignerContent(value,protectedTexts[i]!);});
 b.forEach((s,i)=>saved[s]=restored[i]!);writeFileSync(checkpoint,JSON.stringify(saved));console.log('BATCH',++done,'/',batches.length,'UNIQUE',Object.keys(saved).length);
 }catch(error){failed=true;console.error(error);throw error;}}}));
console.log('COMPLETE',source.rows.length,'source rows;',Object.keys(saved).length,'unique descriptions');
