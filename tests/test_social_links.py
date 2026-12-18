"""Footer social links (X and Newsletter) on every pre-rendered page, and Organization sameAs."""
import json,re,unittest,pathlib
ROOT=pathlib.Path(__file__).resolve().parent.parent
X='https://x.com/BiblioCatholica';NL='https://bibliothecacatholica.substack.com/subscribe'
SKIP={'node_modules','dist','tools','.validate','.study-index','.epub-build','.local','epub-review'}
PAGES=[p for p in ROOT.glob('**/index.html') if not (SKIP & set(p.parts)) and p.parts[len(ROOT.parts)] not in ('docs','drafts')
       and not p.is_relative_to(ROOT / 'atrium/desktop/client')]
def footer(s):
    m=re.search(r'<footer class="footer">.*?</footer>',s,re.S);return m.group(0) if m else ''
class SocialLinks(unittest.TestCase):
    def test_every_page_footer_links_x_and_newsletter(self):
        self.assertGreater(len(PAGES),700)
        for p in PAGES:
            f=footer(p.read_text())
            with self.subTest(page=str(p.relative_to(ROOT))):
                self.assertIn('href="%s" target="_blank" rel="noopener"'%X,f)
                self.assertIn('href="%s" target="_blank" rel="noopener">Newsletter</a> on Substack'%NL,f)
                self.assertIn('Follow the project on',f)
                self.assertIn('independent project, not official accounts of the Catholic Church',f)
                self.assertNotIn('bsky.app',f)
                self.assertNotRegex(f,r'(?i)bluesky')
    def test_no_official_church_wording(self):
        f=footer((ROOT/'index.html').read_text())
        line=re.search(r'<p class="small social-links">.*?</p>',f,re.S).group(0)
        self.assertNotRegex(line.replace('not official accounts of the Catholic Church',''),r'(?i)official|vatican|endorsed')
        self.assertNotIn('\u2014',line)
        self.assertNotIn('\u2013',line)
    def test_same_as(self):
        s=(ROOT/'index.html').read_text()
        orgs=[j for j in (json.loads(x) for x in re.findall(r'<script type="application/ld\+json">(.*?)</script>',s,re.S)) for j in (j if isinstance(j,list) else j.get('@graph',[j]))]
        org=[o for o in orgs if o.get('@type')=='Organization']
        self.assertEqual(len(org),1);self.assertEqual(org[0]['sameAs'],['https://github.com/BibliothecaCatholica',X,'https://bibliothecacatholica.substack.com'])  # the project's own Substack joined sameAs on December 9, 2026
        self.assertTrue(all('bsky.app' not in u and 'bluesky' not in u.lower() for u in org[0]['sameAs']))
    def test_newsletter_on_about_and_support(self):
        about=(ROOT/'about/index.html').read_text();m=about[about.find('<main'):about.find('</main>')]
        self.assertIn('href="%s" target="_blank" rel="noopener">Newsletter</a> on Substack'%NL,m)
        self.assertIn('href="%s" target="_blank" rel="noopener">X</a>'%X,m)
        self.assertNotIn('bsky.app',m)
        self.assertNotRegex(m,r'(?i)bluesky')
        app=(ROOT/'app.js').read_text();sup=app[app.index('function support()'):app.index("render(h,'support')}")]
        self.assertIn('<a href="%s" target="_blank" rel="noopener">Subscribe on Substack'%NL,sup)
        self.assertNotIn('data-support="newsletter',sup)
        self.assertNotIn('buymeacoffee',sup.lower());self.assertNotIn('Buy Me a Coffee',sup)
        self.assertIn('data-support="paypal"',sup);self.assertIn("SUPPORT.paypal",sup)
        for t in (m,sup,(ROOT/'index.html').read_text()):self.assertNotRegex(t,r'(?i)latest posts|read our posts|new posts')
    def test_no_bluesky_on_public_pages(self):
        """Public HTML and served JS must not mention Bluesky or bsky.app.
        .well-known/atproto-did is intentionally left in place until account deletion is confirmed."""
        did=ROOT/'.well-known/atproto-did'
        self.assertTrue(did.is_file())
        skip_top={'docs','tools','tests','.github','node_modules','dist','.git'}
        skip_parts=SKIP|{'data/texts','data/sources','data/structured'}
        files=[]
        for p in ROOT.rglob('*'):
            if not p.is_file():continue
            rel=p.relative_to(ROOT)
            if rel.parts[0] in skip_top:continue
            if any(part in {'node_modules','dist','tools','.validate','.study-index','.epub-build','.local','epub-review'} for part in rel.parts):continue
            if rel.parts[:2] in {('data','texts'),('data','sources'),('data','structured')}:continue
            if p.suffix.lower() not in {'.html','.js','.json','.css','.txt','.csv','.xml','.md'}:continue
            if p.resolve()==did.resolve():continue
            files.append(p)
        self.assertGreater(len(files),700)
        bad=[]
        for p in files:
            t=p.read_text(errors='replace')
            if 'bsky.app' in t or re.search(r'(?i)bluesky',t):
                bad.append(str(p.relative_to(ROOT)))
        self.assertEqual(bad,[],'Bluesky mentions remain in public pages: '+', '.join(bad[:30]))
if __name__=='__main__':unittest.main()
