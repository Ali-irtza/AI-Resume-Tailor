import unittest,base64,io
from zipfile import ZipFile
from pathlib import Path
from backend.server import render,validate_docx,safe_render_copy
class RendererTests(unittest.TestCase):
 def test_invalid_and_oversized_archives(self):
  for data in [b'not a Word file',b'x'*2_000_001]:
   with self.assertRaises(ValueError):validate_docx(data)
 def embedded_fixture(self,program='StaticMetafile',fallback=True):
  data=Path('public/examples/fictional-resume.docx').read_bytes();out=io.BytesIO()
  with ZipFile(io.BytesIO(data)) as source,ZipFile(out,'w') as target:
   for item in source.infolist():
    content=source.read(item.filename)
    if item.filename=='word/document.xml':
     picture='<v:shape><v:imagedata r:id="fixtureImage"/></v:shape>' if fallback else ''
     node='<w:p xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office"><w:r><w:pict>'+picture+'<o:OLEObject Type="Embed" ProgID="'+program+'" r:id="fixtureOle"/></w:pict></w:r></w:p>'
     content=content.replace(b'</w:body>',node.encode()+b'</w:body>')
    if item.filename=='word/_rels/document.xml.rels':content=content.replace(b'</Relationships>',b'<Relationship Id="fixtureOle" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/oleObject" Target="embeddings/fixture.bin"/><Relationship Id="fixtureImage" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/fixture.png"/></Relationships>')
    target.writestr(item,content)
   target.writestr('word/embeddings/fixture.bin',b'never executed');target.writestr('word/media/fixture.png',b'fixture image only')
  return out.getvalue()
 def test_static_icons_use_picture_fallback_in_conversion_copy(self):
  data=self.embedded_fixture();result=safe_render_copy(data)
  with ZipFile(io.BytesIO(result)) as z:
   self.assertNotIn('word/embeddings/fixture.bin',z.namelist());self.assertIn(b'imagedata',z.read('word/document.xml'));self.assertNotIn(b'OLEObject',z.read('word/document.xml'))
  with ZipFile(io.BytesIO(data)) as z:self.assertIn('word/embeddings/fixture.bin',z.namelist())
 def test_other_embedded_programs_or_missing_fallback_are_rejected(self):
  for program,fallback in [('Excel.Sheet',True),('StaticMetafile',False)]:
   with self.assertRaises(ValueError):safe_render_copy(self.embedded_fixture(program,fallback))
 def test_actual_word_render_and_page_count(self):
  data=Path('public/examples/fictional-resume.docx').read_bytes();out=render(data,1)
  self.assertTrue(base64.b64decode(out['pdf']).startswith(b'%PDF-'));self.assertEqual(out['pages'],1);self.assertTrue(out['fits'])
 def test_page_target_is_not_silently_changed(self):
  data=Path('public/examples/fictional-resume.docx').read_bytes()
  for target in [0,3,None,True]:
   with self.assertRaises(ValueError):render(data,target)
if __name__=='__main__':unittest.main()
