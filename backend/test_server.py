import io,json,unittest,base64
from pathlib import Path
from lxml import etree
from docx import Document
from backend.server import make_document,convert,ROOT

BLOCKS=[{'id':'b1','kind':'name','section':'header','text':'Jordan Example'}, {'id':'b2','kind':'title','section':'header','text':'Python Developer'}, {'id':'b3','kind':'contact','section':'header','text':'jordan@example.invalid'}, {'id':'b4','kind':'heading','section':'projects','text':'PROJECTS'}, {'id':'b5','kind':'entry','section':'projects','text':'Document Search Demo'}, {'id':'b6','kind':'bullet','section':'projects','text':'- Built a Python search tool using public examples.'}, {'id':'b7','kind':'heading','section':'skills','text':'SKILLS'}, {'id':'b8','kind':'paragraph','section':'skills','text':'Languages: Python, SQL'}]

class TemplateChecks(unittest.TestCase):
 def test_page_and_run_formatting_come_from_drive_template(self):
  template=Document(ROOT/'resume-template.docx');out=Document(io.BytesIO(make_document(BLOCKS)));mapping=json.loads((ROOT/'template-map.json').read_text())
  self.assertEqual(etree.tostring(template.sections[0]._sectPr),etree.tostring(out.sections[0]._sectPr))
  self.assertEqual(out.paragraphs[0].runs[0].font.size.pt,25)
  self.assertEqual(out.sections[0].left_margin,template.sections[0].left_margin)
  headings=[p for p in out.paragraphs if p.text in ('PROJECTS','SKILLS')]
  for p in headings:self.assertEqual(p.runs[0].font.size.pt,10.5)
  skills=out.paragraphs[-1];self.assertTrue(skills.runs[0].bold);self.assertFalse(bool(skills.runs[1].bold))
  self.assertEqual(out.styles.element.xml,template.styles.element.xml)
 def test_only_supplied_evidence_reaches_document(self):
  text='\n'.join(p.text for p in Document(io.BytesIO(make_document(BLOCKS))).paragraphs)
  for b in BLOCKS:self.assertIn(b['text'].removeprefix('- '),text)
  self.assertNotIn('Inventory API',text)
 def test_limits_and_untrusted_structure(self):
  for blocks in [[],[{'id':'a','kind':'heading','section':'skills','text':'x'*30001}],[BLOCKS[0],BLOCKS[0]],[{**BLOCKS[0],'text':'bad\x00text'}]]:
   with self.assertRaises(ValueError):make_document(blocks)
 def test_real_word_pdf_and_page_limit(self):
  result=convert(BLOCKS,1);self.assertEqual(result['pages'],1);self.assertTrue(result['fits']);self.assertTrue(base64.b64decode(result['pdf']).startswith(b'%PDF-'))
  long=[{**BLOCKS[5],'id':f'b{i}','text':'- '+('Evidence from a fictional Python project. '*17)} for i in range(38)]
  result=convert(long,1);self.assertGreater(result['pages'],1);self.assertFalse(result['fits'])
 def test_page_choice_is_required(self):
  for choice in [None,0,3,True,'1']:
   with self.assertRaises(ValueError):convert(BLOCKS,choice)

if __name__=='__main__':unittest.main()
