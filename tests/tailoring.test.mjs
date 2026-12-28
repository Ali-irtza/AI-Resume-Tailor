import {test} from 'node:test';import assert from 'node:assert/strict';
import {validateClassification,validateJob,validateProposals,validateLetter,hasTerm,score,applyEdits,diffRecords,redact} from '../src/tailoring.mjs';
const records=[['Jordan Example','person_name'],['Junior Python Developer','professional_title'],['Developer building Python tools.','summary_content'],['PROJECTS','projects_heading'],['Alpha API','project_title'],['Built a Python API with SQL and 5 checks.','project_description'],['Beta Demo','project_title'],['Used Docker and JavaScript for a fictional demo.','project_description'],['SKILLS','skills_heading'],['Languages: Python, Java','skills_content'],['Intern - Example Studio | 2025','experience_entry'],['EDUCATION','education_heading'],['Example University | 2025','education_content']].map(([text,type],i)=>({id:`P${String(i+1).padStart(4,'0')}`,text,type}));
const types=Object.fromEntries(records.map(r=>[r.id,r.type]));
const proposal=edit=>({edits:[edit],skills_needing_user_confirmation:[],tailoring_notes:['Review the result.']});
const edit=(id,text,evidence=[id])=>({id,new_text:text,note:'Clearer supported wording.',evidence_ids:evidence});
test('classification requires every ID once and supported types',()=>{
 const data={items:records.map(r=>({id:r.id,type:r.type}))};assert.deepEqual(validateClassification(data,records),types);
 assert.throws(()=>validateClassification({items:data.items.slice(1)},records));assert.throws(()=>validateClassification({items:data.items.map((r,i)=>i===0?{...r,type:'anything'}:r)},records));
});
test('Java does not match JavaScript, and C does not match C++',()=>{assert.ok(!hasTerm('JavaScript','Java'));assert.ok(!hasTerm('C++','C'));assert.ok(hasTerm('Python, SQL','SQL'));});
test('experience, identity, education and omitted paragraphs cannot be changed by AI',()=>{
 for(const id of ['P0001','P0011','P0013'])assert.throws(()=>validateProposals(proposal(edit(id,'Changed protected facts.')),records,types),/locked/);
 const omitted=records.map(r=>({...r,omitted:r.id==='P0003'}));assert.throws(()=>validateProposals(proposal(edit('P0003','Python developer building tools.')),omitted,types),/omitted/);
});
test('unsupported skills and changed metrics are rejected',()=>{
 assert.throws(()=>validateProposals(proposal(edit('P0006','Built a Kubernetes API with SQL and 5 checks.')),records,types),/Unsupported/);
 assert.throws(()=>validateProposals(proposal(edit('P0006','Built a Python API with SQL and 99 checks.')),records,types),/number/);
 assert.throws(()=>validateProposals(proposal(edit('P0006','Built a Python API with ten checks.')),records,types),/quantity/);
});
test('project evidence cannot cross project boundaries',()=>{assert.throws(()=>validateProposals(proposal(edit('P0006','Built a Docker API with 5 checks.',['P0008'])),records,types),/boundary/);});
test('seniority inflation is rejected',()=>{assert.throws(()=>validateProposals(proposal(edit('P0002','Senior Python Developer')),records,types),/seniority/);});
test('original skills cannot be lost through substring matching',()=>{
 assert.throws(()=>validateProposals(proposal(edit('P0010','Languages: Python, JavaScript',['P0008','P0010'])),records,types),/existing skill/);
});
test('a new skills term needs direct positive evidence outside the Skills section',()=>{
 assert.doesNotThrow(()=>validateProposals(proposal(edit('P0010','Languages: Python, Java, Docker',['P0010','P0008'])),records,types));
 assert.throws(()=>validateProposals(proposal(edit('P0010','Languages: Python, Java, Kubernetes',['P0010'])),records,types));
});
test('valid proposals are separate from the original and comparison uses stable IDs',()=>{
 const accepted=validateProposals(proposal(edit('P0003','Python developer building practical tools.')),records,types);
 assert.equal(records[2].text,'Developer building Python tools.');const current=applyEdits(records,{'P0003':accepted.edits[0].new_text});assert.equal(diffRecords(records,current).length,1);assert.equal(records.length,current.length);
});
test('coverage uses the same frozen requirements before and after',()=>{
 const job={required_skills:['Python','SQL','Kubernetes'],preferred_skills:['Docker']};const a=score(records,job,types);assert.equal(a.value,75);assert.deepEqual(a.missing.map(x=>x.term),['Kubernetes']);assert.equal(score(applyEdits(records,{'P0003':'Practical Python developer.'}),job,types).value,75);assert.equal(score(records,{required_skills:[],preferred_skills:[]},types).value,null);
});
test('contacts are not skill evidence; negated and learning-only mentions are excluded',()=>{
 const source=[{id:'P0001',text:'Python Example'},{id:'P0002',text:'Learning Kubernetes; not using Docker.'}];assert.equal(score(source,{required_skills:['Python','Kubernetes','Docker']},{P0001:'person_name'}).value,0);
});
test('job extraction needs exact source quotes and does not accept an invented skill',()=>{
 const jd='Developer. Required Python and SQL skills for backend services.';const data={job_title:'Developer',company:'',required_skills:['Python'],preferred_skills:[],responsibilities:[],experience_requirement:'',education_requirement:'',other_relevant_requirements:[],evidence:[{term:'Python',quote:'Required Python and SQL skills'}]};assert.equal(validateJob(data,jd).required_skills[0],'Python');assert.throws(()=>validateJob({...data,required_skills:['Kubernetes'],evidence:[{term:'Kubernetes',quote:'Required Python and SQL skills'}]},jd));
});
test('redaction and withheld paragraphs never expose their original contact text',()=>{
 const out=redact([{id:'P0001',text:'name@example.invalid +92 300 1234567 https://example.invalid'},{id:'P0002',text:'Confidential work detail',omitted:true}]);const text=JSON.stringify(out);assert.ok(!text.includes('name@example'));assert.ok(!text.includes('Confidential work detail'));assert.ok(!text.includes('1234567'));
});
test('letter identity remains locked even if the model misclassifies the name',()=>{
 const template=[{id:'P0001',text:'Jordan Example'},{id:'P0002',text:'Dear Hiring Team,'}];assert.throws(()=>validateLetter({items:[{id:'P0001',type:'body'},{id:'P0002',type:'greeting'}],edits:[edit('P0001','Someone Else',['P0001'])]},template,records),/locked/);
});
