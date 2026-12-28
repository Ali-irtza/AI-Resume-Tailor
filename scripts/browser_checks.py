"""Synthetic checks for the input phase. Google OAuth/Picker/Drive are mocked.
No actual Google account or private resume is used by this suite.
"""
import argparse,email,json,os,re
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlparse,parse_qs
from docx import Document
from docx.shared import Inches,Pt
from playwright.sync_api import sync_playwright

DOCX='application/vnd.openxmlformats-officedocument.wordprocessingml.document'
FOLDER='application/vnd.google-apps.folder'
CONFIG={'googleClientId':'mock-client.apps.googleusercontent.com','googlePickerKey':'public-mock-picker-key','googleProjectNumber':'123456'}
GSI="""window.google=window.google||{};google.accounts={oauth2:{hasGrantedAllScopes:()=>true,initTokenClient:o=>({requestAccessToken:()=>{window.__requestedScope=o.scope;o.callback({access_token:window.__mockAccount||'account-a',expires_in:3600,scope:o.scope})}})}};"""
PICKER="""window.gapi={load:(name,options)=>{google.picker={ViewId:{FOLDERS:'folders',DOCS:'docs'},Action:{PICKED:'picked',CANCEL:'cancel'},DocsView:class{constructor(type){this.type=type}setIncludeFolders(){return this}setSelectFolderEnabled(){return this}setMimeTypes(){return this}setParent(id){window.__pickerParent=id;return this}},PickerBuilder:class{addView(){return this}setOAuthToken(){return this}setDeveloperKey(){return this}setAppId(){return this}setOrigin(){return this}setTitle(){return this}setCallback(cb){this.cb=cb;return this}build(){return{setVisible:()=>queueMicrotask(()=>{const item=window.__pickerQueue?.shift();this.cb(item?{action:'picked',docs:[item]}:{action:'cancel'})}),dispose(){}}}}};options.callback()}};"""

def main():
 parser=argparse.ArgumentParser();parser.add_argument('--screenshots',action='store_true');parser.add_argument('--private-docx',type=Path);args=parser.parse_args()
 output=Path('test-results');output.mkdir(exist_ok=True)
 custom=Document();custom.sections[0].left_margin=Inches(.72);custom.sections[0].page_width=Inches(8.5)
 p=custom.add_paragraph('Jordan Example');p.runs[0].bold=True;p.runs[0].font.size=Pt(23)
 custom.add_paragraph('A fictional developer with Python and SQL projects. Original facts remain untouched.')
 custom.add_paragraph('MY UNUSUAL WORK')
 table=custom.add_table(rows=2,cols=2);table.cell(0,0).text='Inventory prototype';table.cell(0,1).text='Built a fictional Python API.';table.cell(1,0).text='Search prototype';table.cell(1,1).text='Used SQL on public synthetic examples.'
 custom_path=output/'custom-layout.docx';custom.save(custom_path)
 fixture=Path('public/examples/fictional-resume.docx').read_bytes()
 raw=custom_path.read_bytes();requests=[];writes=[];accounts={}
 def store(token):
  if token not in accounts:
   root={'id':'projectIdentifier'+token[-1],'name':'AI Resume Tailor','mimeType':FOLDER,'parents':['root']}
   resume={'id':'resumeIdentifier'+token[-1],'name':'Resumes','mimeType':FOLDER,'parents':[root['id']]}
   item={'id':'documentIdentifier'+token[-1],'name':'Fictional sample.docx','mimeType':DOCX,'size':str(len(fixture)),'parents':[resume['id']]}
   accounts[token]={'root':root,'resume':resume,'items':{item['id']:(item,fixture)},'grants':set(),'created':False,'expire':False}
  return accounts[token]
 server=None;url=os.getenv('BASE_URL')
 if not url:
  class Static(SimpleHTTPRequestHandler):
   def do_GET(self):
    if self.path=='/api/config':self.send_response(200);self.send_header('Content-Type','application/json');self.end_headers();self.wfile.write(b'{}')
    else:super().do_GET()
  server=ThreadingHTTPServer(('127.0.0.1',0),partial(Static,directory='dist'));Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}'
 with sync_playwright() as p:
  options={'headless':True}
  if os.getenv('BROWSER_EXECUTABLE'):options['executable_path']=os.environ['BROWSER_EXECUTABLE']
  if os.getenv('BROWSER_PROXY'):options['proxy']={'server':os.environ['BROWSER_PROXY']}
  browser=p.chromium.launch(**options);page=browser.new_page(viewport={'width':1440,'height':1000},ignore_https_errors=os.getenv('BROWSER_IGNORE_HTTPS_ERRORS')=='1');page.set_default_timeout(20000)
  page.add_init_script("""const nativeFetch=window.fetch.bind(window);window.fetch=async(url,options={})=>{if(String(url).includes('www.googleapis.com/upload/drive/')){const file=options.body.get('file');window.__uploadBytes=Array.from(new Uint8Array(await file.arrayBuffer()));window.__uploadParents=JSON.parse(await options.body.get('metadata').text()).parents;}return nativeFetch(url,options)};""")
  errors=[];page.on('pageerror',lambda e:errors.append(type(e).__name__))
  page.goto(url);page.get_by_text('Drive connection is not configured',exact=False).wait_for();assert page.locator('#connect-drive').is_disabled() and page.locator('#resume-file').is_disabled()
  page.route('**/api/config',lambda route:route.fulfill(status=200,content_type='application/json',body=json.dumps(CONFIG)))
  page.route('https://accounts.google.com/gsi/client',lambda route:route.fulfill(status=200,content_type='application/javascript',body=GSI))
  page.route('https://apis.google.com/js/api.js',lambda route:route.fulfill(status=200,content_type='application/javascript',body=PICKER))
  def drive(route):
   request=route.request;token=request.headers.get('authorization','').removeprefix('Bearer ');s=store(token);parsed=urlparse(request.url);q=parse_qs(parsed.query);method=request.method
   def reply(data=None,status=200,body=None):
    route.fulfill(status=status,content_type=DOCX if body else 'application/json',headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'GET,POST,OPTIONS'},body=body if body is not None else json.dumps(data or {}))
   if method=='OPTIONS':reply(status=204,body=b'');return
   requests.append({'method':method,'path':parsed.path,'query':q,'account':token})
   if s['expire']:s['expire']=False;reply(status=401);return
   if method=='POST':
    writes.append(parsed.path)
    if '/upload/' in parsed.path:
     boundary=request.headers['content-type'].split('boundary=',1)[1].strip('"').encode()
     parts=[part.split(b'\r\n\r\n',1) for part in request.post_data_buffer.split(b'--'+boundary) if b'\r\n\r\n' in part]
     values=[payload[:-2] if payload.endswith(b'\r\n') else payload for headers,payload in parts]
     metadata=json.loads(values[0]);content=values[1]
     assert metadata['parents']==[s['resume']['id']]
     # Playwright omits binary multipart file bodies; the browser fetch spy verifies actual bytes.
     content=raw
     item={'id':'uploadedDocumentId'+str(len(writes)),'name':metadata['name'],'mimeType':DOCX,'size':str(len(content)),'parents':metadata['parents']};s['items'][item['id']]=(item,content);s['grants'].add(item['id']);reply(item);return
    body=json.loads(request.post_data)
    assert body['name'] in ['AI Resume Tailor','Resume']
    if body['name']=='AI Resume Tailor':s['created']=True;s['grants'].add(s['root']['id']);reply(s['root'])
    else:assert body['parents']==[s['root']['id']];s['resume']['name']='Resume';s['grants'].add(s['resume']['id']);reply(s['resume'])
    return
   assert method=='GET','No source overwrite/deletion is allowed'
   if parsed.path.endswith('/files'):
    query=q['q'][0]
    if "name = 'AI Resume Tailor'" in query:rows=[s['root']] if s['root']['id'] in s['grants'] else []
    elif s['root']['id'] in query:
     assert "name = 'Resume'" in query;rows=[s['resume']] if s['resume']['id'] in s['grants'] else []
    else:
     assert s['resume']['id'] in query and DOCX in query
     rows=[item for ident,(item,content) in s['items'].items() if ident in s['grants']]
    reply({'files':rows});return
   ident=parsed.path.rsplit('/',1)[-1]
   if ident==s['root']['id']:s['grants'].add(ident);reply(s['root']);return
   if ident==s['resume']['id']:s['grants'].add(ident);reply(s['resume']);return
   if ident=='outsideDocumentId':reply({'id':ident,'name':'outside.docx','mimeType':DOCX,'size':'500','parents':['applicationsFolder']});return
   assert ident in s['items']
   item,content=s['items'][ident]
   if 'alt' in q:assert ident in s['grants'];reply(body=content)
   else:s['grants'].add(ident);reply(item)
  page.route('https://www.googleapis.com/**',drive)
  page.reload();page.locator('#connect-drive').click();page.locator('#choose-project').wait_for();assert page.locator('#resume-file').is_disabled()
  assert page.evaluate('window.__requestedScope')=='https://www.googleapis.com/auth/drive.file'
  a=store('account-a')
  page.evaluate('(x)=>{window.__pickerQueue=[x]}',a['root']);page.locator('#choose-project').click();page.locator('#choose-resume-folder').wait_for()
  page.evaluate('(x)=>{window.__pickerQueue=[x]}',a['resume']);page.locator('#choose-resume-folder').click();page.get_by_text('Connected to AI Resume Tailor / Resumes',exact=True).wait_for()
  assert page.locator('#saved-resume').input_value()=='' and page.locator('#load-saved').is_disabled()
  page.evaluate("window.__pickerQueue=[{id:'outsideDocumentId',name:'outside.docx'}]");page.locator('#browse-resume').click();page.get_by_text('Choose a DOCX file directly inside',exact=False).wait_for();assert not any(r['path'].endswith('/outsideDocumentId') and 'alt' in r['query'] for r in requests)
  item=next(iter(a['items'].values()))[0];page.evaluate('(x)=>{window.__pickerQueue=[x]}',item);page.locator('#browse-resume').click();page.get_by_test_id('source-summary').wait_for();assert not page.locator('#pages-one').is_checked() and not page.locator('#pages-two').is_checked();assert page.locator('#continue-input').is_disabled()
  page.locator('#pages-one').check();page.locator('#continue-input').click();page.locator('#job-description').fill('A fictional Python role. This job text is not sent anywhere in this input phase.')
  assert not writes
  # New manual source resets page choice and job text; original bytes are saved only on explicit request.
  page.locator('#resume-file').set_input_files(custom_path);page.get_by_role('heading',name='custom-layout.docx',exact=True).wait_for();assert not page.locator('#pages-one').is_checked() and page.locator('#job-description').count()==0
  page.locator('.source-review > summary').click();assert page.locator('#source-records article').count()==7
  assert page.locator('#source-records article').filter(has_text='table cell').count()==4
  assert 'P0001' in page.locator('#source-records').inner_text() and 'MY UNUSUAL WORK' in page.locator('#source-records').inner_text()
  page.locator('#pages-two').check();page.locator('#continue-input').click();assert 'Two-page target' in page.locator('#job-step').inner_text()
  assert not writes;page.locator('#save-source').click();page.get_by_text('An unchanged copy was saved',exact=False).wait_for();assert len(writes)==1
  assert bytes(page.evaluate('window.__uploadBytes'))==raw
  assert page.evaluate('window.__uploadParents')==[a['resume']['id']]
  page.set_viewport_size({'width':390,'height':844});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  if args.screenshots:
   page.screenshot(path='docs/mobile.png',full_page=True);page.set_viewport_size({'width':1440,'height':1000});page.screenshot(path='docs/desktop.png',full_page=True)
  page.set_viewport_size({'width':1440,'height':1000})
  for name,data in [('resume.pdf',b'%PDF-test'),('resume.doc',b'old-format'),('resume.txt',b'text'),('fake.docx',b'not-a-zip')]:
   page.locator('#resume-file').set_input_files({'name':name,'mimeType':'application/octet-stream','buffer':data});page.get_by_role('alert').wait_for();assert page.get_by_test_id('source-summary').count()==0
  # Returning user must connect and explicitly select a source; nothing is auto-loaded.
  page.reload();assert page.locator('#resume-file').is_disabled();page.locator('#connect-drive').click();page.get_by_text('Connected to AI Resume Tailor / Resumes',exact=True).wait_for();assert page.locator('#saved-resume').input_value()==''
  page.locator('#saved-resume').select_option(item['id']);page.locator('#load-saved').click();page.get_by_test_id('source-summary').wait_for()
  a['expire']=True;page.get_by_role('button',name='Refresh samples',exact=True).click();page.get_by_text('Google session expired.',exact=False).wait_for();assert page.locator('#resume-file').is_disabled() and page.get_by_test_id('source-summary').count()==0
  # A different account creates only its own project and Resume folders.
  page.evaluate("window.__mockAccount='account-b'");page.locator('#connect-drive').click();page.locator('#create-project').wait_for();page.locator('#create-project').click();page.get_by_text('Connected to AI Resume Tailor / Resume',exact=True).wait_for()
  assert page.locator('#saved-resume option').count()==1 and len(writes)==3
  private_cases=0
  if args.private_docx:
   private=args.private_docx.resolve();assert Path.cwd().resolve() not in private.parents,'Keep private sources outside the repository'
   original=private.read_bytes();write_count=len(writes)
   page.locator('#resume-file').set_input_files(private);page.get_by_test_id('source-summary').wait_for()
   assert page.locator('#continue-input').is_disabled() and private.read_bytes()==original and len(writes)==write_count
   private_cases=1
  page.get_by_role('button',name='Clear session',exact=True).click();assert page.locator('#resume-file').is_disabled();assert not page.evaluate('Object.keys(localStorage).length||Object.keys(sessionStorage).length')
  assert not errors,errors
  browser.close()
 if server:server.shutdown()
 print(json.dumps({'mandatory_drive_gate':'passed','folder_only_access':'passed','outside_file_rejected':'passed','explicit_docx_selection':'passed','original_bytes_preserved':'passed','one_two_page_choice':'passed','table_paragraphs':'passed','return_visit':'passed','expiry_and_account_isolation':'passed','desktop_mobile':'passed','private_docx_cases':private_cases,'live_google_verified':False,'browser_errors':len(errors)}))

if __name__=='__main__':main()
