"""Browser acceptance of the full workflow. Provider/Google responses are mocked.
Real DOCX editing and local LibreOffice PDF conversion are exercised.
"""
import argparse,base64,io,json,os,sys
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from urllib.parse import urlparse,parse_qs
from zipfile import ZipFile
from docx import Document
from docx.shared import Inches,Pt
from playwright.sync_api import sync_playwright
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from backend.server import render
from scripts.browser_checks import GSI,PICKER
DOCX='application/vnd.openxmlformats-officedocument.wordprocessingml.document';FOLDER='application/vnd.google-apps.folder'
CONFIG={'googleClientId':'test-client','googlePickerKey':'test-key','googleProjectNumber':'123','groqReady':True,'converterReady':True}
ROOT={'id':'projectIdentifier','name':'AI Resume Tailor','mimeType':FOLDER};RESUME={'id':'resumeIdentifier','name':'Resumes','mimeType':FOLDER,'parents':[ROOT['id']]};LETTERS={'id':'lettersIdentifier','name':'Cover Letter Templates','mimeType':FOLDER,'parents':[ROOT['id']]}
JD='Junior Python Developer at Example AI Studio. Required skills: Python, SQL, Docker. Preferred skill: LangChain. Build reliable application features. Experience: early career. Education: degree or equivalent projects.'
def classify(records):
 types={};section='header';entry=False
 headings={'SUMMARY':'summary','EXPERIENCE':'experience','PROJECTS':'projects','SKILLS':'skills','EDUCATION':'education','CERTIFICATIONS':'certifications'}
 for i,r in enumerate(records):
  text=r['text']
  if text in headings:section=headings[text];types[r['id']]=section+'_heading';entry=False
  elif section=='header':types[r['id']]='person_name' if i==0 else 'contact_information' if '@' in text else 'professional_title'
  elif section=='experience':types[r['id']]='experience_description' if entry else 'experience_entry';entry=True
  elif section=='projects':types[r['id']]='project_title' if len(text.split())<5 and not text.endswith('.') else 'project_description'
  else:types[r['id']]=section+'_content'
 return types

def main():
 parser=argparse.ArgumentParser();parser.add_argument('--screenshots',action='store_true');args=parser.parse_args()
 out=Path('test-results/full');out.mkdir(parents=True,exist_ok=True)
 source=Path('public/examples/fictional-resume.docx').read_bytes()
 letter=Document();letter.sections[0].left_margin=Inches(.7);letter.add_paragraph('Jordan Example');letter.add_paragraph('jordan@example.invalid');letter.add_paragraph('Hiring Team, Old Example Company');letter.add_paragraph('Application for Developer at Old Example Company');letter.add_paragraph('Dear Hiring Team,');letter.add_paragraph('I am interested in the role at Old Example Company.');letter.add_paragraph('Thank you for considering my application.');letter.add_paragraph('Jordan Example');letter_path=out/'fictional-template.docx';letter.save(letter_path);letter_bytes=letter_path.read_bytes()
 resume_meta={'id':'sourceDocumentId','name':'fictional-resume.docx','mimeType':DOCX,'size':str(len(source)),'parents':[RESUME['id']]};letter_meta={'id':'letterDocumentId','name':'fictional-template.docx','mimeType':DOCX,'size':str(len(letter_bytes)),'parents':[LETTERS['id']]}
 server=None;url=os.getenv('BASE_URL')
 if not url:
  class App(SimpleHTTPRequestHandler):
   def do_GET(self):
    if self.path=='/api/config':self.send_response(200);self.send_header('Content-Type','application/json');self.end_headers();self.wfile.write(json.dumps(CONFIG).encode())
    else:super().do_GET()
  server=ThreadingHTTPServer(('127.0.0.1',0),partial(App,directory='dist'));Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}'
 with sync_playwright() as p:
  options={'headless':True}
  if os.getenv('BROWSER_EXECUTABLE'):options['executable_path']=os.environ['BROWSER_EXECUTABLE']
  if os.getenv('BROWSER_PROXY'):options['proxy']={'server':os.environ['BROWSER_PROXY']}
  browser=p.chromium.launch(**options);page=browser.new_page(viewport={'width':1440,'height':1000},ignore_https_errors=os.getenv('BROWSER_IGNORE_HTTPS_ERRORS')=='1');page.set_default_timeout(40000)
  errors=[];page.on('pageerror',lambda e:errors.append(type(e).__name__));provider_calls=[];letter_queries=[]
  page.route('**/api/config',lambda route:route.fulfill(status=200,content_type='application/json',body=json.dumps(CONFIG)))
  page.route('https://accounts.google.com/gsi/client',lambda route:route.fulfill(status=200,content_type='application/javascript',body=GSI));page.route('https://apis.google.com/js/api.js',lambda route:route.fulfill(status=200,content_type='application/javascript',body=PICKER))
  def drive(route):
   q=parse_qs(urlparse(route.request.url).query);path=urlparse(route.request.url).path
   def reply(data=None,blob=None):route.fulfill(status=200,headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,content-type'},content_type=DOCX if blob else 'application/json',body=blob if blob else json.dumps(data))
   if path.endswith('/files'):
    query=q['q'][0]
    if "name = 'AI Resume Tailor'" in query:reply({'files':[ROOT]})
    elif 'Cover' in query:letter_queries.append(query);reply({'files':[LETTERS]})
    elif ROOT['id'] in query:reply({'files':[RESUME]})
    elif LETTERS['id'] in query:letter_queries.append(query);reply({'files':[letter_meta]})
    else:reply({'files':[resume_meta]})
   else:
    ident=path.rsplit('/',1)[-1];metadata={ROOT['id']:ROOT,RESUME['id']:RESUME,LETTERS['id']:LETTERS,resume_meta['id']:resume_meta,letter_meta['id']:letter_meta}[ident]
    reply(metadata,source if ident==resume_meta['id'] and 'alt' in q else letter_bytes if ident==letter_meta['id'] and 'alt' in q else None)
  page.route('https://www.googleapis.com/**',drive)
  snapshots={}
  def ai(route):
   data=json.loads(route.request.post_data);action=data['action'];provider_calls.append(action);assert data['consent'] is True;assert route.request.headers['authorization'].startswith('Bearer ')
   if action=='classify':
    snapshots['records']=data['records'];snapshots['types']=classify(data['records']);result={'classification':snapshots['types']}
   elif action=='job':result={'job_title':'Junior Python Developer','company':'Example AI Studio','required_skills':['Python','SQL','Docker'],'preferred_skills':['LangChain'],'responsibilities':['Build application features'],'experience_requirement':'Early career','education_requirement':'Degree or equivalent projects','other_relevant_requirements':[],'evidence':[{'term':term,'quote':term} for term in ['Python','SQL','Docker','LangChain']]}
   elif action=='tailor':
    summary=next(r for r in data['records'] if data['classification'][r['id']]=='summary_content');snapshots['summary']=summary['id'];result={'edits':[{'id':summary['id'],'new_text':'Python developer building API and NLP applications.','note':'Focuses the existing Python/API evidence.','evidence_ids':[summary['id']]}],'skills_needing_user_confirmation':['Docker'],'tailoring_notes':['Work history, dates, education and all existing skills remain unchanged.']}
   else:
    assert action=='letter';body=data['template'];types=['identity','identity','recipient','subject','greeting','body','closing','signature'];ids=[r['id'] for r in body];proof=next(r['id'] for r in data['resume'] if 'Python' in r['text'] and 'Developer' not in r['text']);result={'items':[{'id':r['id'],'type':types[i]} for i,r in enumerate(body)],'edits':[{'id':ids[2],'new_text':'Hiring Team, Example AI Studio','note':'Updates the actual target company.','evidence_ids':[]},{'id':ids[3],'new_text':'Application for Junior Python Developer at Example AI Studio','note':'Updates role and company.','evidence_ids':[]},{'id':ids[5],'new_text':'I am interested in the Junior Python Developer role at Example AI Studio. My resume includes Python application work.','note':'Uses the accepted resume and target role.','evidence_ids':[proof]}],'notes':['Review the recipient and facts.']}
   route.fulfill(status=200,content_type='application/json',body=json.dumps(result))
  page.route('**/api/ai',ai)
  def conversion(route):
   data=json.loads(route.request.post_data);assert data['consent'] is True;result=render(base64.b64decode(data['docx']),data['maxPages']);route.fulfill(status=200,content_type='application/json',body=json.dumps(result))
  page.route('**/api/convert',conversion)
  page.goto(url);page.locator('#connect-drive').click();page.get_by_text('Connected to AI Resume Tailor / Resumes',exact=True).wait_for();page.locator('#saved-resume').select_option(resume_meta['id']);page.locator('#load-saved').click();page.get_by_test_id('source-summary').wait_for();page.locator('#pages-one').check();page.locator('#continue-input').click();page.locator('#job-description').fill(JD)
  assert page.locator('#classify-resume').is_disabled();page.locator('#ai-consent').check();page.locator('#classify-resume').click();page.locator('#confirm-classification').check();page.locator('#analyze-job').click();page.get_by_test_id('score-before').wait_for();assert page.get_by_test_id('score-before').inner_text()=='75%';assert not letter_queries
  page.locator('#confirm-draft').check()
  with page.expect_download() as d:page.locator('#download-word').click()
  d.value.save_as(out/'unchanged.docx');assert (out/'unchanged.docx').read_bytes()==source
  page.locator('#audit-resume').click();page.get_by_text('Proposals are ready.',exact=False).wait_for();assert page.get_by_test_id('score-after').inner_text()=='75%'
  page.get_by_role('button',name='Accept '+snapshots['summary'],exact=True).click();assert page.get_by_test_id('score-after').inner_text()=='75%'
  page.get_by_text('Edit wording on the spot',exact=True).click();page.locator('.manual-paragraph').filter(has_text='professional_title').locator('textarea').fill('Junior Python Developer');skills=page.locator('.manual-paragraph').filter(has_text='skills_content').first;label=skills.locator('textarea').input_value().split(':',1)[0];assert label=='Languages';skills.locator('textarea').fill('Languages: SQL, Python, JavaScript')
  page.locator('#confirm-draft').check()
  with page.expect_download() as d:page.locator('#download-word').click()
  d.value.save_as(out/'tailored.docx');edited=Document(out/'tailored.docx');original=Document(io.BytesIO(source));assert len(edited.paragraphs)==len(original.paragraphs)
  with ZipFile(io.BytesIO(source)) as old,ZipFile(out/'tailored.docx') as new:
   for part in old.namelist():
    if part!='word/document.xml':assert old.read(part)==new.read(part),part
  skills_para=next(p for p in edited.paragraphs if p.text.startswith('Languages:'));assert skills_para.runs[0].bold;assert all(not r.bold for r in skills_para.runs[1:] if r.text.strip())
  assert 'Junior Python Developer' in '\n'.join(p.text for p in edited.paragraphs)
  page.locator('#render-consent').check();page.locator('#render-pdf').click();page.get_by_alt_text('Actual PDF preview, page 1').wait_for()
  with page.expect_download() as d:page.locator('#download-pdf').click()
  d.value.save_as(out/'tailored.pdf');assert (out/'tailored.pdf').read_bytes().startswith(b'%PDF-')
  assert not letter_queries;page.locator('#approve-resume').click();page.locator('#letter-select').select_option(letter_meta['id']);page.locator('#load-letter').click();page.get_by_role('heading',name='fictional-template.docx',exact=True).wait_for();page.locator('#generate-letter').click();page.get_by_text('Review the recipient and facts.',exact=True).wait_for();assert page.locator('#confirm-letter').is_disabled()
  for pid in ['P0003','P0004','P0006']:page.get_by_role('button',name='Accept '+pid,exact=True).click()
  page.locator('#confirm-letter').check()
  with page.expect_download() as d:page.locator('#download-letter-word').click()
  d.value.save_as(out/'cover-letter.docx');actual=Document(out/'cover-letter.docx');text='\n'.join(p.text for p in actual.paragraphs);assert 'Old Example Company' not in text and 'Example AI Studio' in text;assert len(actual.paragraphs)==len(letter.paragraphs);assert actual.paragraphs[0].text=='Jordan Example' and actual.paragraphs[-1].text=='Jordan Example'
  with ZipFile(io.BytesIO(letter_bytes)) as old,ZipFile(out/'cover-letter.docx') as new:
   for part in old.namelist():
    if part!='word/document.xml':assert old.read(part)==new.read(part),part
  page.locator('#render-letter-pdf').click();page.get_by_role('status').filter(has_text='Cover letter: 1 page(s)').wait_for()
  with page.expect_download() as d:page.locator('#download-letter-pdf').click()
  d.value.save_as(out/'cover-letter.pdf')
  page.set_viewport_size({'width':390,'height':844});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  if args.screenshots:
   page.locator('details').evaluate_all('(nodes)=>nodes.forEach(n=>n.open=false)');page.locator('.workbench').scroll_into_view_if_needed();page.screenshot(path='docs/full-mobile.png');page.set_viewport_size({'width':1440,'height':1000});page.locator('.workbench').scroll_into_view_if_needed();page.screenshot(path='docs/full-desktop.png')
  assert provider_calls==['classify','job','tailor','letter'];assert not errors,errors;browser.close()
 if server:server.shutdown()
 print(json.dumps({'classification_and_job_analysis':'passed','stable_before_after_score':'passed','proposals_and_manual_edits':'passed','unchanged_source_bytes':'passed','mixed_formatting':'passed','pdf_and_word':'passed','sequential_letter_template':'passed','letter_structure':'passed','desktop_mobile':'passed','live_provider_verified':False,'browser_errors':len(errors)}))
if __name__=='__main__':main()
