export const TYPES=['person_name','professional_title','contact_information','summary_heading','summary_content','experience_heading','experience_entry','experience_description','projects_heading','project_title','project_description','skills_heading','skills_content','education_heading','education_content','certifications_heading','certifications_content','other_heading','other_content'];
export const EDITABLE=new Set(['professional_title','summary_content','skills_content','project_description']);
export const LETTER_TYPES=['identity','recipient','subject','greeting','body','closing','signature','date','other'];
const clean=s=>String(s).normalize('NFKC').toLowerCase().replace(/[‐‑–—]/g,'-').replace(/\s+/g,' ').trim();
const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const TECH=['Python','Java','JavaScript','TypeScript','C++','SQL','PostgreSQL','MySQL','SQLite','MongoDB','FastAPI','Django','Flask','React','Node.js','Docker','Kubernetes','AWS','Azure','GCP','LangChain','LangGraph','RAG','FAISS','Chroma','Pinecone','pgvector','PyTorch','TensorFlow','Pandas','NumPy','Spark','Hadoop','MLflow','LangSmith','Langfuse','OpenTelemetry','Kafka','Redis','Go','Rust','Ollama','CrewAI','OpenAI','Gemini','Claude','GraphQL','Terraform'];
export function hasTerm(text,term){const value=clean(text),needle=clean(term);if(!needle)return false;return new RegExp(`(?<![\\p{L}\\p{N}+#])${escape(needle).replace(/ /g,'\\s+')}(?![\\p{L}\\p{N}+#])`,'u').test(value);}
export function positiveMention(text,term){if(!hasTerm(text,term))return false;const index=clean(text).indexOf(clean(term));return !/(?:\bno\b|\bnot\b(?!\s+(?:only|just))|\bwithout\b|\blearning\b|\binterested in\b)[^.!?;]{0,60}$/.test(clean(text).slice(Math.max(0,index-80),index));}
export function validateRecords(records){
 if(!Array.isArray(records)||!records.length||records.length>400)throw new Error('Invalid source paragraph count.');
 const ids=new Set();let total=0;
 for(const r of records){if(!r||typeof r.id!=='string'||!/^P\d{4}$/.test(r.id)||ids.has(r.id)||typeof r.text!=='string'||!r.text.trim())throw new Error('Invalid or duplicate source paragraph.');ids.add(r.id);total+=r.text.length;}
 if(total>30000)throw new Error('Source exceeds 30,000 characters.');return records;
}
export function validateClassification(data,records){
 validateRecords(records);if(!data||!Array.isArray(data.items)||data.items.length!==records.length)throw new Error('Classification must include every source paragraph.');
 const ids=new Set(records.map(r=>r.id)),seen=new Set(),out={};
 for(const x of data.items){if(!ids.has(x.id)||seen.has(x.id)||!TYPES.includes(x.type))throw new Error('Invalid classification IDs or paragraph types.');seen.add(x.id);out[x.id]=x.type;}
 return out;
}
export function validateJob(data,jd){
 if(!data||typeof data!=='object'||typeof data.job_title!=='string'||typeof data.company!=='string')throw new Error('Job analysis is incomplete.');
 const result={job_title:data.job_title.slice(0,160),company:data.company.slice(0,160)};
 if([result.job_title,result.company].some(value=>value.trim()&&!clean(jd).includes(clean(value))))throw new Error('The extracted role/company is not present in the job post.');
 for(const key of ['required_skills','preferred_skills','responsibilities','other_relevant_requirements']){if(!Array.isArray(data[key])||data[key].length>80||data[key].some(s=>typeof s!=='string'||s.length>500))throw new Error('Invalid job requirement list.');result[key]=[...new Set(data[key].map(s=>s.trim()).filter(Boolean))];}
 for(const key of ['experience_requirement','education_requirement']){if(typeof data[key]!=='string'||data[key].length>1000)throw new Error('Invalid job eligibility field.');result[key]=data[key];}
 if(!Array.isArray(data.evidence)||data.evidence.some(e=>typeof e.term!=='string'||typeof e.quote!=='string'||!jd.includes(e.quote)))throw new Error('Job requirements need exact supporting excerpts.');
 const terms=[...result.required_skills,...result.preferred_skills];
 if(terms.some(term=>!data.evidence.some(e=>e.term===term&&e.quote.trim()&&hasTerm(e.quote,term))))throw new Error('A job skill has no supporting excerpt.');
 result.evidence=data.evidence;return result;
}
export function requirements(job){const seen=new Set();return[['required_skills','required'],['preferred_skills','preferred']].flatMap(([key,priority])=>(job?.[key]||[]).filter(term=>{const n=clean(term);if(seen.has(n))return false;seen.add(n);return true;}).map(term=>({term,priority})));}
export function score(records,job,classification={}){
 const source=records.filter(r=>!['person_name','contact_information'].includes(classification[r.id])&&!r.omitted);
 const items=requirements(job).map(r=>({...r,evidence:source.filter(p=>positiveMention(p.text,r.term)).map(p=>({id:p.id,text:p.text}))}));
 const req=items.filter(r=>r.priority==='required'),pref=items.filter(r=>r.priority==='preferred');const fraction=rows=>rows.length?rows.filter(r=>r.evidence.length).length/rows.length:0;
 const value=!items.length?null:Math.round(100*(req.length&&pref.length?.75*fraction(req)+.25*fraction(pref):fraction(req.length?req:pref)));
 return{value,items,matched:items.filter(x=>x.evidence.length),missing:items.filter(x=>!x.evidence.length)};
}
const skillTerms=text=>{const value=text.includes(':')?text.slice(text.indexOf(':')+1):text;return value.split(/[,;|\n]/).map(s=>s.trim()).filter(Boolean);};
function facts(oldText,newText,evidence,kind){
 const words=/\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|hundred|thousand|million)\b/gi;
 const oldWords=new Set((oldText.match(words)||[]).map(clean));if((newText.match(words)||[]).some(n=>!oldWords.has(clean(n))))throw new Error('A proposed edit adds a written-out quantity.');
 const oldNumbers=new Set(oldText.match(/\b\d+(?:[.,]\d+)?%?\b/g)||[]);
 if((newText.match(/\b\d+(?:[.,]\d+)?%?\b/g)||[]).some(n=>!oldNumbers.has(n)))throw new Error('A proposed edit adds or changes a number. Review it manually instead.');
 const context=evidence.map(r=>r.text).join('\n');
 const claims=/\b(?:led|leading|managed|supervised|mentored|owned|spearheaded|production|enterprise|commercial|customers|clients|revenue|increased|reduced|improved|optimized|awarded|certified|expert|advanced)\b/gi;
 for(const word of newText.match(claims)||[])if(!hasTerm(context,word))throw new Error('A proposed edit adds unsupported scope, status or outcome wording.');
 for(const term of TECH)if(positiveMention(newText,term)&&!positiveMention(context,term))throw new Error(`Unsupported technology in a proposed edit: ${term}.`);
 if(kind==='professional_title')for(const level of ['junior','intern','trainee','associate'])if(hasTerm(oldText,level)&&!hasTerm(newText,level))throw new Error('The proposed title removes the original seniority qualifier.');
 if(kind==='professional_title')for(const title of ['senior','lead','principal','manager','director','head'])if(hasTerm(newText,title)&&!hasTerm(oldText,title))throw new Error('The proposed title changes seniority.');
}
export function validateProposals(data,records,classification){
 validateRecords(records);if(!data||!Array.isArray(data.edits)||data.edits.length>records.length)throw new Error('Invalid tailoring response.');
 const byId=new Map(records.map(r=>[r.id,r])),seen=new Set(),edits=[];let group=null;const groups={};
 for(const r of records){if(classification[r.id]==='project_title')group=r.id;if(!classification[r.id]?.startsWith('project'))group=null;groups[r.id]=group;}
 for(const edit of data.edits){
  const original=byId.get(edit.id);if(!original||seen.has(edit.id)||!EDITABLE.has(classification[edit.id])||original.omitted||original.complex)throw new Error('A proposal changes a locked, omitted or unknown paragraph.');
  if(typeof edit.new_text!=='string'||!edit.new_text.trim()||edit.new_text.length>6000||typeof edit.note!=='string'||!Array.isArray(edit.evidence_ids)||!edit.evidence_ids.length)throw new Error('A proposed edit is incomplete.');
  const evidence=edit.evidence_ids.map(id=>byId.get(id));if(evidence.some(r=>!r||r.omitted))throw new Error('Proposal references missing evidence.');
  let context=evidence;
  if(classification[edit.id]==='project_description'){if(!groups[edit.id])throw new Error('Review the project title boundary before editing its descriptions.');if(evidence.some(r=>groups[r.id]!==groups[edit.id]))throw new Error('Project evidence crosses a project boundary.');context=records.filter(r=>groups[r.id]===groups[edit.id]&&!r.omitted);}
  facts(original.text,edit.new_text,context,classification[edit.id]);seen.add(edit.id);edits.push({id:edit.id,new_text:edit.new_text.trim(),note:edit.note,evidence_ids:edit.evidence_ids});
 }
 const candidate=applyEdits(records,Object.fromEntries(edits.map(e=>[e.id,e.new_text])));
 const originalSkills=records.filter(r=>classification[r.id]==='skills_content').flatMap(r=>skillTerms(r.text));const finalSkills=candidate.filter(r=>classification[r.id]==='skills_content').map(r=>r.text).join('\n');
 if(originalSkills.some(term=>!hasTerm(finalSkills,term)))throw new Error('The proposals remove an existing skill.');
 const oldSet=new Set(originalSkills.map(clean)),otherEvidence=records.filter(r=>!r.omitted&&classification[r.id]!=='skills_content'&&!['person_name','contact_information'].includes(classification[r.id]));
 for(const term of candidate.filter(r=>classification[r.id]==='skills_content').flatMap(r=>skillTerms(r.text)))if(!oldSet.has(clean(term))&&!otherEvidence.some(r=>positiveMention(r.text,term)))throw new Error(`A new skill lacks source evidence: ${term}.`);
 if(!Array.isArray(data.skills_needing_user_confirmation)||!Array.isArray(data.tailoring_notes))throw new Error('Missing audit notes or confirmation list.');
 return{edits,skills_needing_user_confirmation:data.skills_needing_user_confirmation.filter(s=>typeof s==='string').slice(0,80),tailoring_notes:data.tailoring_notes.filter(s=>typeof s==='string').slice(0,30)};
}
export function applyEdits(records,edits){return records.map(r=>({...r,text:Object.hasOwn(edits,r.id)?edits[r.id]:r.text}));}
export function diffRecords(records,edited){const next=new Map(edited.map(r=>[r.id,r]));return records.filter(r=>next.get(r.id)?.text!==r.text).map(r=>({id:r.id,before:r.text,after:next.get(r.id)?.text||''}));}
export function redact(records){return records.map((r,i)=>({...r,text:r.omitted?'[WITHHELD BY USER — LOCKED]':r.text.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,'[EMAIL]').replace(/https?:\/\/\S+|www\.\S+/gi,'[LINK]').replace(/\+?\d[\d ()-]{8,}\d/g,'[PHONE]'),style:r.style||'Normal'}));}
export function validateLetter(data,template,resume){
 validateRecords(template);if(!data||!Array.isArray(data.items)||data.items.length!==template.length||!Array.isArray(data.edits))throw new Error('Invalid cover-letter response.');
 const ids=new Set(template.map(r=>r.id)),types={},seen=new Set();
 for(const r of data.items){if(!ids.has(r.id)||seen.has(r.id)||!LETTER_TYPES.includes(r.type))throw new Error('Invalid cover-letter paragraph classification.');seen.add(r.id);types[r.id]=r.type;}
 const edits=[],used=new Set(),context=resume.map(r=>r.text).join('\n');
 for(const edit of data.edits){const old=template.find(r=>r.id===edit.id);if(!old||used.has(edit.id)||old.complex||clean(old.text)===clean(resume[0]?.text||'')||['identity','closing','signature','other'].includes(types[edit.id])||/@|https?:|\+?\d[\d ()-]{8,}\d/.test(old.text))throw new Error('Cover-letter proposal changes a locked paragraph.');if(typeof edit.new_text!=='string'||!edit.new_text.trim()||edit.new_text.length>6000||typeof edit.note!=='string')throw new Error('Invalid cover-letter edit.');
  if(types[edit.id]==='body'){if(!Array.isArray(edit.evidence_ids)||!edit.evidence_ids.length||edit.evidence_ids.some(id=>!resume.some(r=>r.id===id)))throw new Error('Letter claim lacks accepted resume evidence.');const proof=edit.evidence_ids.map(id=>resume.find(r=>r.id===id));facts(proof.map(r=>r.text).join('\n'),edit.new_text,proof,'letter');}
  used.add(edit.id);edits.push({id:edit.id,new_text:edit.new_text,note:edit.note,evidence_ids:edit.evidence_ids||[]});
 }
 return{items:data.items,edits,notes:Array.isArray(data.notes)?data.notes.filter(s=>typeof s==='string'):[]};
}
