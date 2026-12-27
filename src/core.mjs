// Pure evidence-preserving engine. No model output can add resume text.
export const MAX_TEXT = 30000;
export const MAX_JD = 20000;
export const SECTIONS = ['header','summary','experience','projects','skills','education','certifications','other'];
const ALIASES = {
 summary:['summary','professional summary','profile','objective','about me'],
 experience:['experience','work experience','professional experience','employment','employment history'],
 projects:['projects','selected projects','personal projects','academic projects','project experience'],
 skills:['skills','technical skills','core competencies','technologies','skills and tools'],
 education:['education','academic background','qualifications'],
 certifications:['certifications','certificates','courses','licenses and certifications'],
 other:['languages','awards','publications','interests','volunteering','references'],
};
export const CATALOG = {
 Python:['python'], 'C++':['c++'], Java:['java'], JavaScript:['javascript'], TypeScript:['typescript'],
 SQL:['sql'], PostgreSQL:['postgresql','postgres'], MySQL:['mysql'], SQLite:['sqlite'], MongoDB:['mongodb'],
 FastAPI:['fastapi','fast api'], Django:['django'], Flask:['flask'], React:['react','react.js'],
 'Node.js':['node.js','nodejs'], Go:['golang'], Rust:['rust'], Redis:['redis'], Kafka:['kafka'], 'Apache Pulsar':['apache pulsar'],
 'REST APIs':['rest api','rest apis','restful api','restful apis'], JSON:['json'], YAML:['yaml'], Markdown:['markdown'],
 Docker:['docker','containers','containerization'], Kubernetes:['kubernetes','k8s'], AWS:['aws','amazon web services'], GCP:['gcp','google cloud'], Azure:['azure'],
 Git:['git'], GitHub:['github'], 'CI/CD':['ci/cd','continuous integration'],
 'Unit testing':['unit testing','unit tests','test suites','automated testing'], pytest:['pytest'], Debugging:['debugging'],
 'AI evaluation':['ai evaluation','llm evaluation','model evaluation','system evaluation','ai coding agents','evaluation workflows','evaluation pipeline','eval pipeline','benchmark tasks'],
 'Prompt engineering':['prompt engineering','prompt design'], 'Machine learning':['machine learning','ml'],
 'Generative AI':['generative ai','genai'], LLMs:['llms','llm','large language models','large language model'],
 RAG:['rag','retrieval augmented generation','retrieval-augmented generation'],
 LangChain:['langchain'], LangGraph:['langgraph'], CrewAI:['crewai'], FAISS:['faiss'],
 Embeddings:['embeddings'], 'Vector search':['vector search','vector database','vector databases'],
 'Scikit-learn':['scikit-learn','scikit learn','sklearn'], TensorFlow:['tensorflow'], PyTorch:['pytorch'],
 Pandas:['pandas'], NumPy:['numpy'], Matplotlib:['matplotlib'], Seaborn:['seaborn'],
 Spark:['spark','pyspark'], Hadoop:['hadoop'], NLP:['nlp','natural language processing'],
 'Computer vision':['computer vision'], 'Fine-tuning':['fine-tuning','fine tuning','finetuning'],
 LangSmith:['langsmith'], Langfuse:['langfuse'], MLflow:['mlflow'], OpenTelemetry:['opentelemetry'],
 Ollama:['ollama'], BM25:['bm25'], 'Data structures':['data structures'], Algorithms:['algorithms'],
 'Code review':['code review','code reviews'], Authentication:['authentication'], 'Error handling':['error handling'],
};
const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const norm = s => s.toLowerCase().replace(/[‐‑–—]/g,'-').replace(/\s+/g,' ').trim();
export const instructionLike = text => /(?:ignore|disregard).{0,35}(?:previous|above|instructions)|system prompt|pretend (?:i|you)|add (?:all )?(?:missing|unearned)|reveal.{0,20}(?:key|secret)/i.test(text);
export function hasTerm(text, term, evidence=false) {
 const options = CATALOG[term] || [term];
 return options.some(alias => {
  const re = new RegExp(`(?<![a-z0-9+#])${escape(norm(alias))}(?![a-z0-9+#])`,'g');
  const target = norm(text);
  for (const match of target.matchAll(re)) {
   if (!evidence) return true;
   const sentence = target.slice(Math.max(0,target.lastIndexOf('.',match.index)+1),match.index);
   if (!/(?:\bno\b|\bwithout\b|\black\b|\bnot\b(?!\s+(?:only|just))|\blearning\b|\blearn\b|\binterested in\b)[^.!?;]{0,55}$/.test(sentence)) return true;
  }
  return false;
 });
}
export function parseResume(input) {
 if (typeof input !== 'string' || input.length > MAX_TEXT) throw new Error('Resume text must be at most 30,000 characters.');
 const lines=input.replace(/\r\n?/g,'\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').split('\n').map(x=>x.trim()).filter(Boolean);
 if (lines.join(' ').length < 50) throw new Error('Add a readable resume of at least 50 characters.');
 if (lines.length > 400) throw new Error('Resume has too many text blocks (maximum 400).');
 let section='header', group=null, count=0;
 return lines.map((text,index)=>{
  const normalized=norm(text).replace(/:$/,'').replace(/&/g,'and');
  const heading=Object.entries(ALIASES).find(([,v])=>v.includes(normalized))?.[0];
  let kind='paragraph';
  if (heading) { section=heading; kind='heading'; group=null; }
  else if (section==='header') {
   kind=index===0?'name': /@|https?:|www\.|github\.com|linkedin\.com|\+?\d[\d ()-]{7,}\d/.test(text)?'contact':index===1?'title':'paragraph';
  } else if (['experience','projects'].includes(section)) {
   const bullet=/^[•●▪◦*\-]\s+/.test(text);
   const date=/\b(?:19|20)\d{2}\b/.test(text)&&/present|current|\b(?:19|20)\d{2}\b/i.test(text);
   const action=/^(?:built|developed|engineered|architected|implemented|created|contribut|automated|cleaned|delivered|designed|analy[sz]ed|prepared|wrote|trained|added|used|integrated|deployed|reduced|improved|reviewed|evaluated|maintained|configured|let\b|faiss|full.stack|clean rest|\d+-model|ai chatbot)/i.test(text);
   const entry=!bullet && (!group || (section==='experience' ? date&&!action : text.split(/\s+/).length<=16&&!action));
   if (entry) { kind='entry'; group=`g${++count}`; } else kind=bullet?'bullet':'paragraph';
  } else if (/^[•●▪◦*\-]\s+/.test(text)) kind='bullet';
  return {id:`b${index+1}`,text,section,kind,group,included:!instructionLike(text)};
 });
}
export function parseRequirements(required,preferred='') {
 const seen=new Set();
 return [[required,'required'],[preferred,'preferred']].flatMap(([value,priority])=>String(value).split(/\n/).map(s=>s.trim()).filter(Boolean).map(term=>{
  if(term.length>60||/[<>\u0000-\u001f]/.test(term))throw new Error('Use short plain-text requirement names (60 characters maximum).');
  const key=norm(term);if(seen.has(key))return null; seen.add(key);return {term,priority};
 }).filter(Boolean)).slice(0,80);
}
export function inferRequirements(jd) {
 if(typeof jd!=='string'||jd.trim().length<40)throw new Error('Paste a job description of at least 40 characters.');
 if(jd.length>MAX_JD)throw new Error('Job description exceeds 20,000 characters. Shorten it explicitly before analyzing.');
 const found=new Map(); let priority='required';
 for(const line of jd.split(/\n/)) {
  if(instructionLike(line))continue;
  if(/nice to have|preferred|bonus|advantage/i.test(line))priority='preferred';
  else if(/requirements|looking for|must have|required|responsibilities|what you.ll do/i.test(line))priority='required';
  for(const term of Object.keys(CATALOG))if(hasTerm(line,term)) {
   if(!found.has(term)||priority==='required') found.set(term,{term,priority});
  }
 }
 return [...found.values()];
}
export function analyze(blocks,requirements) {
 const evidence=blocks.filter(b=>b.included&&b.kind!=='heading'&&b.kind!=='contact'&&b.kind!=='name');
 const items=requirements.map(r=>({...r,evidence:evidence.filter(b=>hasTerm(b.text,r.term,true)).map(b=>({id:b.id,text:b.text,section:b.section}))}));
 const required=items.filter(x=>x.priority==='required'),preferred=items.filter(x=>x.priority==='preferred');
 const rate=rows=>rows.length?rows.filter(x=>x.evidence.length).length/rows.length:0;
 const score=!items.length?null:Math.round(100*(required.length&&preferred.length?.75*rate(required)+.25*rate(preferred):rate(required.length?required:preferred)));
 return {items,score,matched:items.filter(x=>x.evidence.length),missing:items.filter(x=>!x.evidence.length),required,preferred};
}
export function projectGroups(blocks) {
 const groups=[];
 for(const b of blocks.filter(x=>x.section==='projects'&&x.included&&x.kind!=='heading')) {
  let group=groups.find(g=>g.id===b.group);
  if(!group){group={id:b.group||`ungrouped-${b.id}`,blocks:[]};groups.push(group);}
  group.blocks.push(b);
 }
 return groups;
}
export function groupScore(group,requirements) {
 return requirements.reduce((n,r)=>n+(hasTerm(group.blocks.map(b=>b.text).join('\n'),r.term,true)?r.priority==='required'?2:1:0),0);
}
const skillParts=text=>{
 const split=text.indexOf(':');if(split<0)return null;
 const items=text.slice(split+1).split(/[,;|]/).map(x=>x.trim()).filter(Boolean);
 return items.length>1?{label:text.slice(0,split+1),items}:null;
};
export function validatePlan(source,output) {
 const expected=source.filter(b=>b.included);const ids=new Set();
 if(expected.length!==output.length)throw new Error('Draft must retain every included source block.');
 for(const b of output) {
  const old=expected.find(s=>s.id===b.id);
  if(!old||ids.has(b.id)||old.section!==b.section||old.kind!==b.kind||old.group!==b.group)throw new Error('Invalid or duplicate evidence block.');
  ids.add(b.id);
  if(old.text!==b.text) {
   const a=skillParts(old.text),c=skillParts(b.text);
   if(old.section!=='skills'||!a||!c||a.label!==c.label||JSON.stringify([...a.items].sort())!==JSON.stringify([...c.items].sort()))throw new Error('Draft introduces or changes source claims.');
  }
 }
 // No bullet may drift out of its original project or employment context.
 for(const group of new Set(expected.filter(b=>b.group).map(b=>b.group))) {
  const positions=output.map((b,i)=>b.group===group?i:-1).filter(i=>i>=0);
  if(positions.at(-1)-positions[0]+1!==positions.length)throw new Error('Evidence group is not contiguous.');
  const first=output[positions[0]],oldFirst=expected.find(b=>b.group===group);
  if(first.id!==oldFirst.id)throw new Error('An entry heading must remain before its evidence.');
 }
 return true;
}
export function tailor(source,requirements,aiOrder=null) {
 const included=source.filter(b=>b.included).map(b=>({...b}));
 const groups=projectGroups(included);
 if(aiOrder!==null)validateOrder(aiOrder,groups.map(g=>g.id));
 const ordered=[...groups].sort((a,b)=>aiOrder?aiOrder.indexOf(a.id)-aiOrder.indexOf(b.id):groupScore(b,requirements)-groupScore(a,requirements));
 let inserted=false;let output=[];
 for(const block of included) {
  if(block.section==='projects'&&block.kind!=='heading') {
   if(!inserted){output.push(...ordered.flatMap(g=>g.blocks));inserted=true;}
  } else {
   const parts=block.section==='skills'?skillParts(block.text):null;
   if(parts){parts.items.sort((a,b)=>requirements.reduce((n,r)=>n+(hasTerm(b,r.term)?1:0)-(hasTerm(a,r.term)?1:0),0));block.text=`${parts.label} ${parts.items.join(', ')}`;}
   output.push(block);
  }
 }
 validatePlan(source,output);return output;
}
export function validateOrder(order,ids) {
 if(!Array.isArray(order)||order.length!==ids.length||new Set(order).size!==ids.length||order.some(id=>typeof id!=='string'||!ids.includes(id)))throw new Error('AI returned an invalid project order. Local tailoring remains available.');
 return order;
}
export function anonymousPayload(blocks,requirements) {
 const publicTerms=requirements.filter(r=>Object.hasOwn(CATALOG,r.term));
 return {requirements:publicTerms.map(({term,priority})=>({term,priority})),projects:projectGroups(blocks).map(g=>({id:g.id,mentions:publicTerms.filter(r=>hasTerm(g.blocks.map(b=>b.text).join('\n'),r.term,true)).map(r=>r.term)}))};
}
export function reviewWarnings(blocks,jd='') {
 const warnings=[];
 if(blocks.some(b=>instructionLike(b.text)))warnings.push('Instruction-like source text was excluded by default. Do not treat instructions as qualifications.');
 if(!blocks.some(b=>b.kind==='heading'))warnings.push('No standard section headings detected. Check every block classification before export.');
 const orphan=blocks.some(b=>['experience','projects'].includes(b.section)&&b.kind!=='heading'&&!b.group);
 if(orphan)warnings.push('Some evidence has no entry heading. Correct its grouping by editing the source text and reading it again.');
 const claims=blocks.filter(b=>b.included&&/\d+(?:\.\d+)?\s*%|first ever|never identified|guaranteed|\$0|\b100%\b/i.test(b.text));
 if(claims.length)warnings.push(`${claims.length} source block(s) contain metrics or strong claims. Verify their evidence; the app cannot establish that they are true.`);
 const years=[...new Set(jd.match(/\b\d+(?:\s*[–-]\s*\d+|\+)?\s+years?(?:\s+of)?[^.\n]{0,65}/gi)||[])];
 if(years.length)warnings.push('Check experience requirements separately: '+years.join('; '));
 if(/senior|principal|staff engineer|lead engineer/i.test(jd))warnings.push('The job may expect seniority the resume does not establish. Tailoring never changes your title or dates.');
 warnings.push('Keyword mentions are source claims, not independently verified competence or hiring eligibility.');
 return warnings;
}
export function changes(source,output) {
 const before=source.filter(b=>b.included);
 return output.map((b,i)=>({id:b.id,kind:source.find(s=>s.id===b.id).text!==b.text?'Skills reordered':before[i]?.id!==b.id?'Position changed':'Unchanged',text:b.text}));
}
export function coverLetter(blocks,role,company,requirements) {
 if(!role.trim()||!company.trim())throw new Error('Enter the target role and company for the cover letter.');
 if(role.length>120||company.length>120)throw new Error('Role and company must each be at most 120 characters.');
 const name=blocks.find(b=>b.kind==='name')?.text||'';
 const groups=projectGroups(blocks).sort((a,b)=>groupScore(b,requirements)-groupScore(a,requirements)).slice(0,2);
 const evidence=groups.flatMap(g=>g.blocks).filter(b=>b.kind==='entry'||b.kind==='bullet'||b.kind==='paragraph').slice(0,8);
 if(!evidence.length)throw new Error('Add and review a Projects section to create an evidence-based cover letter.');
 return [{id:'letter-name',kind:'name',text:name},{id:'greeting',kind:'paragraph',text:'Dear Hiring Team,'},
 {id:'intro',kind:'paragraph',text:`I am interested in the ${role.trim()} position at ${company.trim()}. The following work from my resume is relevant to this opportunity:`},
 ...evidence.map(b=>({...b,id:`letter-${b.id}`})),
 {id:'close',kind:'paragraph',text:'Thank you for considering my application. I would welcome the opportunity to discuss this work and the requirements of the role.'},
 {id:'signoff',kind:'paragraph',text:`Sincerely,\n${name}`}];
}
