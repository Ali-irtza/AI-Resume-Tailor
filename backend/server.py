"""Ephemeral Word-template rendering. Never log request bodies or retain outputs."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from copy import deepcopy
import base64, hmac, io, json, os, shutil, subprocess, threading
from docx import Document
from docx.oxml import OxmlElement
from pypdf import PdfReader

ROOT=Path(__file__).resolve().parent
LOCK=threading.Semaphore(1)
MAX_BODY=150_000
KINDS={'name','title','contact','heading','entry','bullet','paragraph'}
SECTIONS={'header','summary','experience','projects','skills','education','certifications','other'}


def validate_blocks(blocks):
    if not isinstance(blocks,list) or not 1<=len(blocks)<=400:raise ValueError('Invalid resume block count.')
    total=0;ids=set()
    for b in blocks:
        if not isinstance(b,dict) or not isinstance(b.get('id'),str) or b['id'] in ids:raise ValueError('Invalid source identifiers.')
        ids.add(b['id'])
        if b.get('kind') not in KINDS or b.get('section') not in SECTIONS:raise ValueError('Invalid source structure.')
        t=b.get('text')
        if not isinstance(t,str) or not t.strip() or any(ord(c)<32 and c not in '\n\t' for c in t):raise ValueError('Invalid document text.')
        total+=len(t)
    if total>30000:raise ValueError('Resume exceeds 30,000 characters.')


def make_document(blocks):
    validate_blocks(blocks)
    doc=Document(ROOT/'resume-template.docx')
    mapping=json.loads((ROOT/'template-map.json').read_text())
    prototypes={k:deepcopy(doc.paragraphs[i]._p) for k,i in mapping.items()}
    body=doc._element.body
    for child in list(body):
        if not child.tag.endswith('}sectPr'):body.remove(child)
    previous=None
    for b in blocks:
        kind='skills' if b['section']=='skills' and b['kind']!='heading' else 'education' if b['section']=='education' and b['kind']!='heading' else b['kind']
        proto=prototypes.get(kind,prototypes['paragraph'])
        p=OxmlElement('w:p')
        if proto.pPr is not None:p.append(deepcopy(proto.pPr))
        runs=proto.findall('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}r')
        text=b['text']
        if b['kind']=='bullet' and len(text)>1 and text[0] in '•●▪◦*-':text=text[1:].lstrip()
        parts=[text]
        if kind=='skills' and ':' in text:parts=[text[:text.index(':')+1],text[text.index(':')+1:]]
        for i,value in enumerate(parts):
            r=OxmlElement('w:r')
            rp=runs[min(i,len(runs)-1)].find('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}rPr') if runs else None
            if rp is not None:r.append(deepcopy(rp))
            for j,line in enumerate(value.split('\n')):
                if j:r.append(OxmlElement('w:br'))
                t=OxmlElement('w:t');t.set('{http://www.w3.org/XML/1998/namespace}space','preserve');t.text=line;r.append(t)
            p.append(r)
        if b['kind']=='heading' and previous is not None:
            spacer=OxmlElement('w:p');pp=OxmlElement('w:pPr');spacing=OxmlElement('w:spacing');spacing.set('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}before','0');spacing.set('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}after','40');pp.append(spacing);spacer.append(pp);body.insert(len(body)-1,spacer)
        body.insert(len(body)-1,p);previous=b
    doc.core_properties.title='Tailored resume';doc.core_properties.author='';doc.core_properties.last_modified_by='AI Resume Tailor'
    output=io.BytesIO();doc.save(output);return output.getvalue()


def convert(blocks, max_pages):
    if max_pages not in (1,2) or isinstance(max_pages,bool):raise ValueError('Choose one or two pages.')
    docx=make_document(blocks)
    office=shutil.which('libreoffice') or shutil.which('soffice')
    if not office:raise RuntimeError('Word-to-PDF converter is unavailable.')
    with TemporaryDirectory(prefix='resume-') as tmp:
        root=Path(tmp);src=root/'resume.docx';src.write_bytes(docx)
        # Every request has an isolated office profile and directory. Template has no active content.
        profile=root/'office-profile'
        result=subprocess.run([office,'-env:UserInstallation='+profile.as_uri(),'--headless','--nologo','--nodefault','--norestore','--convert-to','pdf:writer_pdf_Export','--outdir',tmp,str(src)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=45)
        pdf=root/'resume.pdf'
        if result.returncode or not pdf.exists():raise RuntimeError('Word-to-PDF conversion did not complete. Please retry.')
        data=pdf.read_bytes();pages=len(PdfReader(io.BytesIO(data)).pages)
        if pages>15:raise ValueError('Resume is too long. Reduce the included source blocks.')
        return {'docx':base64.b64encode(docx).decode(),'pdf':base64.b64encode(data).decode(),'pages':pages,'fits':pages<=max_pages,'maxPages':max_pages}


class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def send_json(self,code,data):
        raw=json.dumps(data).encode();self.send_response(code);self.send_header('Content-Type','application/json');self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(raw)));self.end_headers();self.wfile.write(raw)
    def do_GET(self):
        if self.path=='/healthz':self.send_json(200,{'ready':bool(shutil.which('libreoffice') or shutil.which('soffice'))})
        else:self.send_json(404,{'error':'Not found.'})
    def do_POST(self):
        secret=os.environ.get('CONVERTER_TOKEN','')
        if not secret or not hmac.compare_digest(self.headers.get('Authorization',''),'Bearer '+secret):self.send_json(401,{'error':'Unauthorized.'});return
        if self.path!='/convert':self.send_json(404,{'error':'Not found.'});return
        try:length=int(self.headers.get('Content-Length','0'))
        except ValueError:length=0
        if not 0<length<=MAX_BODY:self.send_json(413,{'error':'Request exceeds document limits.'});return
        if not LOCK.acquire(blocking=False):self.send_json(429,{'error':'The free converter is busy. Try again shortly.'});return
        try:
            data=json.loads(self.rfile.read(length));out=convert(data.get('blocks'),data.get('maxPages'));self.send_json(200,out)
        except (ValueError,TypeError,KeyError,json.JSONDecodeError):self.send_json(400,{'error':'Invalid document request. Check the source and page choice.'})
        except subprocess.TimeoutExpired:self.send_json(504,{'error':'Document conversion timed out. Please retry.'})
        except Exception:self.send_json(503,{'error':'Document conversion is temporarily unavailable.'})
        finally:LOCK.release()

if __name__=='__main__':ThreadingHTTPServer(('0.0.0.0',int(os.environ.get('PORT','8000'))),Handler).serve_forever()
