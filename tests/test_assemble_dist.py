"""tools/assemble_dist.py ships only public site paths (build-on-deploy Phase 2 prep, November 22, 2026;
docs/plans/build-on-deploy-plan.md section 5)."""
import subprocess, sys, unittest
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
import assemble_dist as A  # noqa: E402

ROUTES = A.route_dirs()
TRACKED = [Path(p) for p in subprocess.run(['git', 'ls-files'], cwd=ROOT, capture_output=True, text=True).stdout.split()]


class AssembleDist(unittest.TestCase):
    def test_required_root_files_ship(self):
        for f in ('CNAME', '.nojekyll', '.well-known/atproto-did', 'google3b007babfa8923a4.html', '_headers', 'sitemap.xml',
                  'robots.txt', '404.html', 'build.json', 'index.html', 'study/index.html', 'drafts/index.html'):
            self.assertTrue(A.is_public(Path(f), ROUTES), f)
            self.assertIn(f, A.REQUIRED_DIST_FILES)

    def test_every_generated_page_ships(self):
        pages = (ROOT / 'docs/static-pages.txt').read_text(encoding='utf-8').split()
        self.assertGreater(len(pages), 5000)
        self.assertEqual([p for p in pages if not A.is_public(Path(p), ROUTES)], [])

    def test_site_assets_and_linked_files_ship(self):
        for f in ('app.js', 'styles.css', 'scripts/analytics.js', 'data/library.json', 'data/texts/pg-130.txt',
                  'data/open/README.md', 'data/study/calendar.json', 'docs/CATALOG.md', 'assets/og-image.png'):
            self.assertTrue(A.is_public(Path(f), ROUTES), f)

    def test_repository_only_paths_do_not_ship(self):
        for f in ('tools/build_static.py', 'tests/test_assemble_dist.py', 'src/study/tools.js', '.github/workflows/validate.yml',
                  'docs/PROJECT-RULES.md', 'docs/static-pages.txt', 'data/sources/pg-130.json', 'data/structured/pg-130.json',
                  'AGENTS.md', 'CENTRAL.md', 'HOLDS.md', 'README.md', 'LICENSE', 'package.json', 'tools/templates/index.html'):
            self.assertFalse(A.is_public(Path(f), ROUTES), f)
        shipped_repo_only = [p for p in TRACKED if A.is_public(p, ROUTES) and any(
            p.as_posix() == r or p.as_posix().startswith(r + '/') for r in A.REPO_ONLY)]
        self.assertEqual(shipped_repo_only, [])

    def test_every_tracked_file_is_classified(self):
        # a new top-level tracked path must be added to one list or the other on purpose
        tops = {p.parts[0] for p in TRACKED}
        known = (set(A.PUBLIC_DIRS) | set(ROUTES) | set(A.PUBLIC_ROOT_FILES) | {r.split('/')[0] for r in A.REPO_ONLY}
                 | {'docs', A.ATRIUM_SRC.split('/')[0]})
        self.assertEqual(sorted(tops - known), [])

    def test_atrium_ships_from_its_build_folder_only(self):
        # Atrium, the unified library, is published at /atrium/ from atrium/dist; its tools, tests, and docs are not
        paths = A.atrium_paths()
        self.assertIn(Path(A.ATRIUM_PAGE), paths)
        self.assertIn(Path('atrium/dist/texts/bossuet-rule-of-faith-and-grace.txt'), paths)
        self.assertTrue(all(p.as_posix().startswith(A.ATRIUM_SRC + '/') for p in paths))
        self.assertFalse([p for p in paths if p.as_posix().startswith(A.ATRIUM_SKIP)])
        for f in ('atrium/tools/build_catalog.py', 'atrium/tests/test_catalog.py', 'atrium/README.md', A.ATRIUM_PAGE):
            self.assertFalse(A.is_public(Path(f), ROUTES), f)
        self.assertIn('atrium/index.html', A.REQUIRED_DIST_FILES)
        # Only the hand-written chapel entry point ships under its own directory.
        self.assertEqual([p for p in paths if p.name == 'index.html'], [Path('atrium/dist/solemnis/index.html')])
        self.assertFalse(A.is_public(Path('atrium/desktop/client/index.html'), ROUTES))

    def test_atrium_is_the_home_page(self):
        page = (ROOT / A.ATRIUM_PAGE).read_text(encoding='utf-8')
        home = A.atrium_home(page)
        for f in ('/atrium/tokens.css', '/atrium/style.css', '/atrium/apps.css', '/atrium/community.css', '/atrium/app.js'):
            self.assertIn(f, home)
        self.assertIn('<link rel="canonical" href="https://bibliothecacatholica.com/">', home)
        self.assertIn("location.replace('/bibliotheca/'", home, 'old /#/... addresses go to the reading room')
        self.assertIn('href="/bibliotheca/"', home, 'Atrium links to the reading room home')
        self.assertIn('bibliotheca/index.html', A.REQUIRED_DIST_FILES)

    def test_reading_room_home_moves_to_bibliotheca(self):
        tpl = (ROOT / 'tools/templates/index.html').read_text(encoding='utf-8')
        out = A.reading_room_home(tpl)
        self.assertEqual(out.count('<base href="/">'), 1)
        self.assertIn('<link rel="canonical" href="https://bibliothecacatholica.com/bibliotheca/">', out)
        self.assertIn('<meta property="og:url" content="https://bibliothecacatholica.com/bibliotheca/">', out)
        self.assertEqual(out.count('googletagmanager.com/gtag/js'), tpl.count('googletagmanager.com/gtag/js'), 'the one Google tag stays')
        self.assertIn('<a class="brand" href="/bibliotheca/"', out)
        self.assertIn('<a href="/">Atrium: all the projects</a>', out)


if __name__ == '__main__':
    unittest.main()
