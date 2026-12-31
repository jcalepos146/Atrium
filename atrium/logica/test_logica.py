import gzip
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

import logica as app


class Logic(unittest.TestCase):
    def test_status(self):
        self.assertEqual(app.check(['A -> B','A'],'B')['status'],'entailed')
        self.assertEqual(app.check(['!A'],'A')['status'],'refuted')
        self.assertEqual(app.check(['A -> B','B'],'A')['counterexample'],{'A':False,'B':True})
        result = app.check(['C','A','A -> B','!B'],'Z')
        self.assertEqual(result['status'],'inconsistent')
        self.assertEqual(result['minimal_premise_indices'],[2,3,4])

    def test_precedence(self):
        for rule in ['P | !P','A -> B -> A','(A & B) -> A','A -> A | B & C']:
            self.assertEqual(app.check([],rule)['status'],'entailed')
        self.assertEqual(app.check([], ' | '.join('p'+str(i) for i in range(16)))['satisfying_assignments'],65536)

    def test_limits(self):
        for value in ['A B','A(',')','a.b','A ->','__import__("os")','!',' | '.join('x'+str(i) for i in range(17))]:
            with self.assertRaises(ValueError):
                app.check([],value)

    def test_proposal(self):
        p = dict(answer='Check consent',premises=['A -> B'],conclusion='B -> A',
                 atoms={'A':'Act','B':'Consent'},citations=[1])
        self.assertEqual(app.review(p,['example'])['logic']['status'],'undetermined')
        with self.assertRaises(ValueError):
            app.review(p,[])
        with self.assertRaises(ValueError):
            app.review(dict(p,atoms={}),['example'])

    def test_providers(self):
        with patch.dict(os.environ,OPENAI_API_KEY='mock',ANTHROPIC_API_KEY='mock'), \
             patch('logica.http.client.HTTPSConnection') as mock:
            res = mock.return_value.getresponse.return_value
            res.status = 200
            for provider,reply in [('openai',{'choices':[{'message':{'content':'{"answer":"ok"}'}}]}),
                                   ('anthropic',{'content':[{'text':'{"answer":"ok"}'}]})]:
                res.read.return_value = json.dumps(reply).encode()
                self.assertEqual(app.ask(provider,'model','input')['answer'],'ok')
                self.assertNotIn('mock',mock.return_value.request.call_args.args[2])
            res.status = 401
            with self.assertRaises(ValueError):
                app.ask('anthropic','model','input')


class Library(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.db = self.root/'index.db'
        (self.root/'data').mkdir()
        (self.root/'texts').mkdir()
        self.raw = ('Witness α. '*180+'consent required').encode()
        self.sha = hashlib.sha256(self.raw).hexdigest()
        self.text = self.root/'texts/book.txt'
        self.text.write_bytes(self.raw)
        self.meta = dict(sha256=self.sha,local='texts/book.txt')
        self.catalog()

    def catalog(self):
        ed = dict(id='ed',rights=dict(hosting='hosted',statement='notice'),text=self.meta)
        link = dict(id='external',rights=dict(hosting='link'))
        (self.root/'data/catalog.json').write_text(json.dumps(dict(
            schema='atrium-catalog/1',works=[dict(title='Test',editions=[ed,link])])))

    def test_lookup(self):
        self.assertEqual(app.index(self.root,self.db)['indexed'],1)
        hit = app.lookup(self.db,query='consent')[0]
        self.assertEqual(hit['excerpt'],self.raw.decode()[hit['offset']:])
        self.assertEqual(app.lookup(self.db,edition='ed',offset=hit['offset'])[0],hit)
        self.text.write_bytes(b'corrupt')
        with self.assertRaises(ValueError):
            app.index(self.root,self.db)
        self.assertEqual(app.lookup(self.db,query='consent')[0],hit)

    def test_compact(self):
        self.meta['compression'] = 'gzip'
        self.catalog()
        (self.root/'books').mkdir()
        (self.root/'books'/(self.sha+'.gz')).write_bytes(gzip.compress(self.raw))
        app.index(self.root,self.db)
        self.assertEqual(app.lookup(self.db,query='consent')[0]['sha'],self.sha)

    def test_paths(self):
        self.meta['local'] = '../private.txt'
        self.catalog()
        with self.assertRaises(ValueError):
            app.index(self.root,self.db)

    def test_mcp(self):
        app.index(self.root,self.db)
        calls = [('initialize',{'protocolVersion':'2025-06-18'}),('tools/list',{})]
        for name,args in [('investigate',dict(question='Can I conclude?',query='consent')),
                          ('search',dict(query='consent')),('passage',dict(edition='ed',offset=0)),
                          ('check',dict(premises=['A','A -> B'],conclusion='B')),
                          ('check',dict(premises=[],conclusion='(')),('shell',{})]:
            calls.append(('tools/call',dict(name='atrium_'+name,arguments=args)))
        data = ''.join(json.dumps(dict(jsonrpc='2.0',id=i,method=m,params=p))+'\n'
                       for i,(m,p) in enumerate(calls))
        proc = subprocess.run([sys.executable,app.__file__,'--db',str(self.db),'serve'],
                              input=data,text=True,capture_output=True,check=True)
        rows = list(map(json.loads,proc.stdout.splitlines()))
        self.assertEqual(len(rows[1]['result']['tools']),4)
        for row in rows[2:6]:
            self.assertFalse(row['result']['isError'])
        self.assertIn('entailed',rows[5]['result']['content'][0]['text'])
        self.assertTrue(rows[6]['result']['isError'])
        self.assertIn('error',rows[7])


if __name__ == '__main__':
    unittest.main()
