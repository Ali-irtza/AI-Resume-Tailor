"""End-to-end checks against dist/ or BASE_URL. Public fixtures are fictional.

Optional --private-dir points to an operator-owned directory outside this repo.
Private inputs and outputs are never printed or copied into public artifacts.
"""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
from threading import Thread

from docx import Document
import fitz
from playwright.sync_api import sync_playwright


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--private-dir', type=Path)
    parser.add_argument('--screenshots', action='store_true')
    args = parser.parse_args()
    public_output = Path('test-results')
    public_output.mkdir(exist_ok=True)
    url = os.environ.get('BASE_URL')
    server = None
    if not url:
        server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory='dist'))
        Thread(target=server.serve_forever, daemon=True).start()
        url = f'http://127.0.0.1:{server.server_port}'
    with sync_playwright() as p:
        options = {'headless': True}
        if os.environ.get('BROWSER_EXECUTABLE'):
            options['executable_path'] = os.environ['BROWSER_EXECUTABLE']
        if os.environ.get('BROWSER_PROXY'):
            options['proxy'] = {'server': os.environ['BROWSER_PROXY']}
        browser = p.chromium.launch(**options)
        page = browser.new_page(viewport={'width': 1440, 'height': 1000}, ignore_https_errors=os.environ.get('BROWSER_IGNORE_HTTPS_ERRORS') == '1')
        page.set_default_timeout(40000)
        errors = []
        page.on('pageerror', lambda error: errors.append(type(error).__name__))
        requests = []
        page.on('request', lambda request: requests.append({'url': request.url, 'method': request.method}))
        page.goto(url)
        page.get_by_role('button', name='Try a synthetic example').click()
        page.get_by_role('button', name='Analyze match', exact=True).click()
        assert page.get_by_test_id('coverage').inner_text() == '54%'
        assert page.locator('#generate-draft').is_disabled()
        page.locator('#confirm-source').check()
        page.locator('#generate-draft').click()
        page.get_by_alt_text('Actual PDF preview, page 1').wait_for()
        assert page.locator('#download-pdf').is_enabled()
        with page.expect_download() as event:
            page.locator('#download-pdf').click()
        event.value.save_as(public_output / 'synthetic-resume.pdf')
        with page.expect_download() as event:
            page.locator('#download-docx').click()
        event.value.save_as(public_output / 'synthetic-resume.docx')
        pdf = fitz.open(public_output / 'synthetic-resume.pdf')
        pdf_text = '\n'.join(p.get_text() for p in pdf)
        assert 'Jordan Example' in pdf_text
        assert pdf_text.index('Document Search Demo') < pdf_text.index('Inventory API')
        for missing in ['Docker', 'AWS', 'PyTorch']:
            assert missing not in pdf_text
        for pagenum, pdf_page in enumerate(pdf):
            for word in pdf_page.get_text('words'):
                assert 35 <= word[0] < word[2] <= 560 and 30 <= word[1] < word[3] <= 820
            pdf_page.get_pixmap(matrix=fitz.Matrix(1.2, 1.2)).save(public_output / f'synthetic-page-{pagenum+1}.png')
        word = Document(public_output / 'synthetic-resume.docx')
        word_text = '\n'.join(p.text for p in word.paragraphs)
        for line in ['Jordan Example', 'Document Search Demo', 'Inventory API', 'Example University']:
            assert line in word_text
        assert not word.tables
        assert any(p.style is not None and p.style.style_id == 'Heading1' for p in word.paragraphs)
        assert any(p._p.pPr is not None and p._p.pPr.numPr is not None for p in word.paragraphs)
        assert not any(x['method'] != 'GET' for x in requests), 'Default workflow made an outbound write'
        assert not page.evaluate('Object.keys(localStorage).length || Object.keys(sessionStorage).length')
        if args.screenshots:
            Path('docs').mkdir(exist_ok=True)
            page.screenshot(path='docs/desktop.png', full_page=True)
            page.set_viewport_size({'width': 390, 'height': 844})
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            page.screenshot(path='docs/mobile.png', full_page=True)
            page.set_viewport_size({'width': 1440, 'height': 1000})
        # Independent contexts have independent in-memory workspaces.
        other_context=browser.new_context(ignore_https_errors=os.environ.get('BROWSER_IGNORE_HTTPS_ERRORS') == '1')
        other=other_context.new_page();other.goto(url)
        assert other.locator('#resume-text').input_value()=='' and other.locator('#draft').count()==0
        other_context.close()
        page.get_by_role('button', name='Cover letter', exact=True).click()
        page.get_by_text('Preparing document preview…', exact=True).wait_for(state='hidden')
        page.get_by_alt_text('Actual PDF preview, page 1').wait_for()
        with page.expect_download() as event:
            page.locator('#download-pdf').click()
        event.value.save_as(public_output / 'synthetic-letter.pdf')
        letter_text='\n'.join(p.get_text() for p in fitz.open(public_output / 'synthetic-letter.pdf'))
        assert 'Dear Hiring Team' in letter_text and 'Example AI Studio' in letter_text
        # Mocked AI tests validate the integration and consent boundary, not live provider quality.
        sent=[]
        def mocked_ai(route):
            body=json.loads(route.request.post_data)
            payload=json.loads(body['messages'][1]['content'])
            sent.append(payload)
            order=[project['id'] for project in payload['projects']]
            route.fulfill(status=200, content_type='application/json', body=json.dumps({'choices':[{'message':{'content':json.dumps({'group_order':order})}}]}))
        page.route('https://api.groq.com/**', mocked_ai)
        page.locator('.ai-panel > summary').click()
        page.locator('#groq-key').fill('not-a-real-api-key')
        page.locator('.ai-panel input[type=checkbox]').check()
        page.get_by_role('button', name='Rank with Groq and create draft').click()
        page.get_by_text('AI-RANKED, SOURCE-LOCKED', exact=True).wait_for()
        assert len(sent)==1 and set(sent[0])=={'requirements','projects'}
        assert all(term not in json.dumps(sent) for term in ['Jordan','Example Studio','example.invalid','2025'])
        page.get_by_role('button', name='Clear session', exact=True).click()
        assert page.locator('#resume-text').input_value()=='' and page.locator('#job-description').input_value()==''
        assert page.locator('#draft').count()==0
        page.get_by_role('button',name='Try a synthetic example').click()
        page.get_by_role('button',name='Analyze match',exact=True).click()
        assert page.locator('#groq-key').input_value()==''
        page.get_by_role('button',name='Clear session',exact=True).click()
        # Unknown/empty files and unreadable PDFs must fail with an actionable message.
        page.locator('#resume-file').set_input_files({'name':'bad.docx','mimeType':'application/octet-stream','buffer':b'not a docx'})
        page.get_by_role('alert').wait_for()
        assert page.locator('#draft').count()==0
        page.get_by_role('button', name='Clear session', exact=True).click()
        blank=fitz.open();blank.new_page();blank_pdf=blank.tobytes()
        page.locator('#resume-file').set_input_files({'name':'scan.pdf','mimeType':'application/pdf','buffer':blank_pdf})
        page.get_by_text('No usable text found.', exact=False).wait_for()
        # Source parsing supports actual generated PDFs as well as DOCX.
        for path in [public_output/'synthetic-resume.docx', public_output/'synthetic-resume.pdf']:
            page.get_by_role('button', name='Clear session', exact=True).click()
            page.locator('#resume-file').set_input_files(path)
            page.get_by_text('Resume read locally.', exact=False).wait_for()
            assert page.locator('#resume-text').input_value().find('Jordan Example')>=0
            assert page.locator('label.source-block small').filter(has_text='projects / entry').count()==2
        # Unsupported PDF glyphs must preserve a usable Word export, rather than lose the draft.
        page.get_by_role('button',name='Clear session',exact=True).click()
        sample=(Path('public/examples/fictional-resume.txt').read_text()).replace('Jordan Example','张三')
        page.locator('#resume-text').fill(sample)
        page.get_by_role('button',name='Read resume text',exact=True).click()
        page.locator('#job-description').fill('Requirements: Python development, REST APIs and PostgreSQL. Build reliable backend services.')
        page.get_by_role('button',name='Analyze match',exact=True).click()
        page.locator('#confirm-source').check();page.locator('#generate-draft').click()
        page.get_by_text('Word draft ready',exact=True).wait_for()
        assert page.locator('#download-pdf').is_disabled() and page.locator('#download-docx').is_enabled()
        with page.expect_download() as event:page.locator('#download-docx').click()
        event.value.save_as(public_output/'unicode-word.docx')
        assert Document(public_output/'unicode-word.docx').paragraphs[0].text=='张三'
        private_results=[]
        if args.private_dir:
            private=args.private_dir.resolve()
            assert Path.cwd().resolve() not in private.parents, 'Keep private tests outside the repository'
            manifest=json.loads((private/'job-manifest.json').read_text())
            pattern_file=private/'excluded-claims-patterns.json'
            patterns=json.loads(pattern_file.read_text()) if pattern_file.exists() else [r'\d+(?:\.\d+)?\s*%',r'never identified',r'\$0']
            excluded_pattern=re.compile('|'.join(f'(?:{pattern})' for pattern in patterns),re.I)
            fact_file=private/'expected-facts.json'
            fact_checks=json.loads(fact_file.read_text()) if fact_file.exists() else {}
            for job in manifest:
                try:
                    page.get_by_role('button',name='Clear session',exact=True).click()
                    start=len(requests)
                    page.locator('#resume-file').set_input_files(private/'original-baseline.docx')
                    page.get_by_text('Resume read locally.',exact=False).wait_for()
                    page.locator('#job-description').fill((private/f"job-{job['id']}.txt").read_text())
                    page.locator('#target-role').fill(job['role']);page.locator('#target-company').fill(job['company'])
                    # The earliest general baseline is source material, not independent verification.
                    # Exclude confidential workflow descriptions and unsupported strong metrics.
                    page.locator('.source-review > summary').click()
                    excluded=0
                    for label in page.locator('label.source-block').all():
                        original=label.inner_text()
                        if excluded_pattern.search(original):
                            label.locator('input').uncheck();excluded+=1
                    page.get_by_role('button',name='Analyze match',exact=True).click()
                    page.locator('#confirm-source').check();page.locator('#generate-draft').click()
                    page.get_by_alt_text('Actual PDF preview, page 1').wait_for()
                    assert page.locator('#download-pdf').is_enabled()
                    with page.expect_download() as event:page.locator('#download-pdf').click()
                    pdf_path=private/f"output-{job['id']}.pdf";event.value.save_as(pdf_path)
                    with page.expect_download() as event:page.locator('#download-docx').click()
                    docx_path=private/f"output-{job['id']}.docx";event.value.save_as(docx_path)
                    private_pdf=fitz.open(pdf_path);private_text='\n'.join(p.get_text() for p in private_pdf)
                    assert all(value in private_text for value in fact_checks.get('must_preserve',[]))
                    assert all(value not in private_text for value in fact_checks.get('must_not_include',[]))
                    for i,private_page in enumerate(private_pdf):
                        assert all(35<=w[0]<w[2]<=560 and 30<=w[1]<w[3]<=820 for w in private_page.get_text('words'))
                        private_page.get_pixmap().save(private/f"render-{job['id']}-{i+1}.png")
                    assert not any(r['method']!='GET' for r in requests[start:]), 'Private workflow made an outbound write'
                    private_results.append({'role':job['role'],'source_format':'DOCX','coverage':page.get_by_test_id('coverage').inner_text(),'pages':len(private_pdf),'excluded_review_blocks':excluded,'pdf_and_docx':True,'outbound_writes':0,'layout_bounds_pass':True})
                except Exception as error:
                    (private/'failure-class.txt').write_text(type(error).__name__)
                    raise RuntimeError('A private workflow check failed; inspect private test materials locally.') from None
            (private/'private-test-results.json').write_text(json.dumps(private_results,indent=2))
        page.get_by_role('button',name='Clear session',exact=True).click()
        assert not errors, 'Unexpected browser JavaScript error'
        browser.close()
    if server:server.shutdown()
    print(json.dumps({'synthetic_workflow':'passed','pdf_docx_export':'passed','cover_letter':'passed','mock_ai_privacy':'passed','invalid_files':'passed','pdf_docx_import':'passed','private_cases':len(private_results),'browser_errors':len(errors)}))


if __name__=='__main__':main()
