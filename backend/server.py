"""Private, per-request DOCX-to-PDF rendering. No body/file logging or persistence."""
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from tempfile import TemporaryDirectory
from pathlib import Path
from zipfile import ZipFile,BadZipFile
import base64,hmac,io,json,os,re,shutil,subprocess,threading,posixpath
from xml.dom.minidom import parseString
from pypdf import PdfReader
LOCK=threading.Semaphore(1)

def validate_docx(data,allow_embedded=False):
 if not data or len(data)>2_000_000:raise ValueError('Use a DOCX under 2 MB.')
 try:
  with ZipFile(io.BytesIO(data)) as z:
   entries=z.infolist()
   if len(entries)>512 or sum(x.file_size for x in entries)>20_000_000:raise ValueError('Word archive exceeds limits.')
   for x in entries:
    if x.flag_bits&1 or '..' in x.filename or (re.search('vbaProject',x.filename,re.I) or (not allow_embedded and '/embeddings/' in x.filename)):raise ValueError('Unsupported active content.')
   if 'word/document.xml' not in z.namelist():raise ValueError('Not a Word document.')
   for name in z.namelist():
    if name.endswith(('.xml','.rels')):
     text=z.read(name).decode('utf-8',errors='ignore')
     if re.search(r'<!DOCTYPE|<!ENTITY|INCLUDETEXT|INCLUDEPICTURE|DDEAUTO|w:altChunk',text,re.I):raise ValueError('Unsupported document fields.')
    if name.endswith('.rels'):
     relations=parseString(z.read(name))
     for item in relations.documentElement.childNodes:
      if item.nodeType==item.ELEMENT_NODE and item.getAttribute('TargetMode')=='External' and not item.getAttribute('Type').endswith('/hyperlink'):raise ValueError('External document resources are not supported.')

 except (BadZipFile,KeyError):raise ValueError('Invalid DOCX.')

def safe_render_copy(data):
 """Remove only StaticMetafile OLE wrappers with local image fallbacks for PDF.
 The original DOCX/download is never changed. Other embedded objects fail closed.
 """
 validate_docx(data,allow_embedded=True)
 with ZipFile(io.BytesIO(data)) as source:
  embedded={n for n in source.namelist() if '/embeddings/' in n and not n.endswith('/')}
  if not embedded:return data
  rns='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
  ons='urn:schemas-microsoft-com:office:office';vns='urn:schemas-microsoft-com:vml'
  doc=parseString(source.read('word/document.xml'));rels=parseString(source.read('word/_rels/document.xml.rels'))
  relationships={r.getAttribute('Id'):r for r in rels.documentElement.childNodes if r.nodeType==r.ELEMENT_NODE}
  removed=set()
  for obj in list(doc.getElementsByTagNameNS(ons,'OLEObject')):
   parent=obj.parentNode;rid=obj.getAttributeNS(rns,'id');relation=relationships.get(rid)
   if obj.getAttribute('Type')!='Embed' or obj.getAttribute('ProgID')!='StaticMetafile' or parent.localName!='pict' or relation is None or not relation.getAttribute('Type').endswith('/oleObject'):raise ValueError('Unsupported embedded object.')
   target=posixpath.normpath('word/'+relation.getAttribute('Target'))
   if target not in embedded or relation.getAttribute('TargetMode')=='External':raise ValueError('Invalid embedded target.')
   fallbacks=list(parent.getElementsByTagNameNS(vns,'imagedata'))
   if not fallbacks:raise ValueError('Embedded object has no static picture fallback.')
   for picture in fallbacks:
    image=relationships.get(picture.getAttributeNS(rns,'id'))
    if image is None or not image.getAttribute('Type').endswith('/image') or image.getAttribute('TargetMode')=='External' or posixpath.normpath('word/'+image.getAttribute('Target')) not in source.namelist():raise ValueError('Invalid static picture fallback.')
   parent.removeChild(obj);relation.parentNode.removeChild(relation);removed.add(target)
  if removed!=embedded:raise ValueError('Unsupported embedded content remains.')
  types=parseString(source.read('[Content_Types].xml'))
  for item in list(types.documentElement.childNodes):
   if item.nodeType==item.ELEMENT_NODE and (item.getAttribute('PartName').lstrip('/') in removed or item.getAttribute('Extension')=='bin' and not any(n.endswith('.bin') and n not in removed for n in source.namelist())):item.parentNode.removeChild(item)
  replacements={'word/document.xml':doc.toxml(encoding='UTF-8'),'word/_rels/document.xml.rels':rels.toxml(encoding='UTF-8'),'[Content_Types].xml':types.toxml(encoding='UTF-8')}
  out=io.BytesIO()
  with ZipFile(out,'w') as target:
   for item in source.infolist():
    if '/embeddings/' not in item.filename:target.writestr(item,replacements.get(item.filename,source.read(item.filename)))
  result=out.getvalue();validate_docx(result);return result

def render(data,max_pages):
 data=safe_render_copy(data)
 if max_pages not in (1,2) or isinstance(max_pages,bool):raise ValueError('Choose one or two pages.')
 office=shutil.which('libreoffice') or shutil.which('soffice')
 if not office:raise RuntimeError('LibreOffice is unavailable.')
 with TemporaryDirectory(prefix='resume-render-') as directory:
  root=Path(directory);source=root/'document.docx';source.write_bytes(data)
  result=subprocess.run([office,'-env:UserInstallation='+(root/'profile').as_uri(),'--headless','--nologo','--nodefault','--norestore','--convert-to','pdf:writer_pdf_Export','--outdir',directory,str(source)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=45)
  output=root/'document.pdf'
  if result.returncode or not output.exists():raise RuntimeError('Word conversion did not complete.')
  pdf=output.read_bytes();pages=len(PdfReader(io.BytesIO(pdf)).pages)
  if pages>20 or len(pdf)>3_000_000:raise ValueError('Rendered document is too large.')
  return {'pdf':base64.b64encode(pdf).decode(),'pages':pages,'fits':pages<=max_pages}

class Handler(BaseHTTPRequestHandler):
 def log_message(self,*args):pass
 def reply(self,status,data):
  body=json.dumps(data).encode();self.send_response(status);self.send_header('Content-Type','application/json');self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
 def do_GET(self):
  ready=bool(shutil.which('libreoffice') or shutil.which('soffice'))
  self.reply(200 if ready and self.path=='/healthz' else 503 if self.path=='/healthz' else 404,{'ready':ready} if self.path=='/healthz' else {'error':'Not found.'})
 def do_POST(self):
  token=os.getenv('CONVERTER_TOKEN','')
  if not token or not hmac.compare_digest(self.headers.get('Authorization',''),'Bearer '+token):self.reply(401,{'error':'Unauthorized.'});return
  if self.path!='/convert':self.reply(404,{'error':'Not found.'});return
  try:size=int(self.headers.get('Content-Length','0'))
  except ValueError:size=0
  if not 0<size<=2_900_000:self.reply(413,{'error':'Document exceeds limits.'});return
  if not LOCK.acquire(False):self.reply(429,{'error':'The free converter is busy. Try again shortly.'});return
  try:
   body=json.loads(self.rfile.read(size));data=base64.b64decode(body['docx'],validate=True);self.reply(200,render(data,body['maxPages']))
  except (ValueError,KeyError,TypeError):self.reply(400,{'error':'Invalid or unsupported Word document.'})
  except subprocess.TimeoutExpired:self.reply(504,{'error':'Conversion timed out. Please retry.'})
  except Exception:self.reply(503,{'error':'Conversion is temporarily unavailable.'})
  finally:LOCK.release()
if __name__=='__main__':ThreadingHTTPServer(('0.0.0.0',int(os.getenv('PORT','8000'))),Handler).serve_forever()
