"""Verify the real pinned corpus against a disposable public catalog."""
import json
import re
from pathlib import Path
import shutil
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[2]
DIST = ROOT / 'atrium/dist'
sys.path.insert(0, str(ROOT / 'atrium/tools'))
from bibliotheca_sync import apply
from accessions import apply as accessions


class BibliothecaSync(unittest.TestCase):
    def setUp(self):
        self.t = tempfile.TemporaryDirectory()
        self.addCleanup(self.t.cleanup)
        self.stage = Path(self.t.name)
        (self.stage / 'data').mkdir()
        (self.stage / 'texts').mkdir()
        for name in ('catalog', 'status', 'inventory', 'accessions', 'historical', 'readings', 'bibliotheca-upstream'):
            shutil.copyfile(DIST / 'data' / (name + '.json'), self.stage / 'data' / (name + '.json'))
        self.manifest = json.loads((self.stage / 'data/bibliotheca-upstream.json').read_bytes())
        for r in self.manifest['works']:
            for i in r['editions']:
                name = i['edition']['text']['local']
                shutil.copyfile(DIST / name, self.stage / name)
        self.doc = json.loads((self.stage / 'data/catalog.json').read_bytes())
        accessions(self.stage, self.doc)

    def test_additions_are_pinned_and_existing_entries_preserved(self):
        before = {e['id']: e for w in self.doc['works'] for e in w['editions']}
        nworks = len(self.doc['works'])
        apply(ROOT, self.stage, self.doc)
        after = {e['id']: e for w in self.doc['works'] for e in w['editions']}
        self.assertEqual(len(self.doc['works']), nworks + 146)
        self.assertEqual(len(after), len(before) + 332)
        self.assertEqual({k: after[k] for k in before}, before)
        self.assertEqual(sum(e['language'] == 'Latin' for k,e in after.items() if k not in before),75)
        self.assertEqual(len(self.manifest['heldSameId']),7)
        self.assertEqual(len(self.manifest['reviewedDeferred']),46)
        deferred = {r['id']: r for r in self.manifest['reviewedDeferred']}
        batch = self.manifest['deferredBatches'][0]
        self.assertEqual(batch['revision'], self.manifest['pendingIncrements'][1]['head'])
        self.assertEqual(len(set(batch['addedInBatch'])), 9)
        self.assertEqual(len(set(batch['held'])), 17)
        for eid in batch['addedInBatch']:
            key = 'bc:edition/' + eid
            self.assertEqual(deferred[eid]['status'], 'staged')
            self.assertNotIn(key, before)
            self.assertIn(key, after)
            witness = ROOT / 'atrium/tools/witnesses/bibliotheca' / (eid + '.json')
            source = json.loads(witness.read_bytes())['derivedFrom']
            original = before['bc:edition/' + source['edition']]
            self.assertEqual(original['text']['sha256'], source['sha256'])
            self.assertNotEqual(after[key]['text']['sha256'], source['sha256'])
        for eid in batch['held']:
            self.assertEqual(deferred[eid]['status'], 'held')
            self.assertNotIn('bc:edition/' + eid, after)
        ocr = self.manifest['deferredBatches'][1]
        self.assertEqual(ocr['revision'], batch['revision'])
        self.assertEqual(len(set(ocr['addedInBatch'])), 11)
        self.assertEqual(ocr['held'], ['ia-cu31924029359332-vatican-i-english'])
        self.assertEqual(deferred[ocr['held'][0]]['status'], 'held')
        self.assertNotIn('bc:edition/' + ocr['held'][0], after)
        self.assertFalse(set(ocr['addedInBatch']) & set(batch['addedInBatch']))
        for eid in ocr['addedInBatch']:
            key = 'bc:edition/' + eid
            self.assertEqual(deferred[eid]['status'], 'staged')
            self.assertNotIn(key, before)
            witness = ROOT / 'atrium/tools/witnesses/bibliotheca' / (eid + '.json')
            record = json.loads(witness.read_bytes())
            self.assertEqual(record['kind'], 'ocr-transcription')
            self.assertEqual(after[key]['source'], record['volumes'][0]['url'])
            self.assertEqual(after[key]['text']['sha256'], record['sha256'])
        for original in ('ia-thingwhyiamcatho00ches-0-r2', 'ia-resurrectionofro0000gilb-r2',
                         'ia-thespiritualcombat-nb'):
            key = 'bc:edition/' + original
            self.assertNotEqual(after[key]['text']['sha256'], after[key + '-ocr2']['text']['sha256'])
        evidence_revisions = {i['evidence']['revision'] for r in self.manifest['works'] for i in r['editions']}
        self.assertIn(self.manifest['review']['evidenceHead'], evidence_revisions)
        self.assertTrue(all(re.fullmatch(r'[0-9a-f]{40}', revision) for revision in evidence_revisions))
        self.assertEqual(self.manifest['review']['head'], self.manifest['revision'])
        self.assertIn('bc:edition/ebible-dra-matthew-la',after)
        self.assertIn('bc:edition/ia-oftheloveofgod-nb',after)
        self.assertIn('bc:edition/ia-onchristiandoctr00augu-cd',after)
        self.assertIn('bc:edition/ia-stathanasiusonth00athauoft',after)
        self.assertIn('bc:edition/pg-45304-45305-r2',after)
        self.assertIn('bc:edition/pg-18639-r2',after)
        self.assertIn('bc:edition/ia-lavieintellectue00sert-ne-r2',after)
        self.assertIn('bc:edition/ia-lavieintellectue00sert-ne',after)
        self.assertNotIn('bc:edition/ia-lavieintellectue00sert-ne-r2-en',after)
        self.assertIn('bc:edition/ia-divineeuchariste00eyma',after)
        self.assertIn('bc:edition/ia-sevenwordsspoken00bell',after)
        self.assertIn('bc:edition/ia-collectedpoemsof00meyniala-nb2',after)
        self.assertIn('bc:edition/ia-thedivinemotherh00voniuoft-nb3',after)
        self.assertIn('bc:edition/ia-theartofthinking00balmuoft',after)
        self.assertIn('bc:edition/ia-bookofloverbelov00lluluoft-nb3',after)
        self.assertIn('bc:edition/ia-30081003676057-c1',after)
        self.assertIn('bc:edition/ia-scaleorladderofp00hilt',after)
        self.assertIn('bc:edition/ia-theworksofcardinalnewmanmeditations-nb2',after)
        self.assertIn('bc:edition/ia-manualofcatholic02scheiala',after)
        self.assertIn('bc:edition/ia-summacontragenti01thomuoft',after)
        self.assertIn('bc:edition/ia-visitstothemosth00liguuoft',after)
        self.assertEqual(self.manifest['pendingReview']['base'], self.manifest['revision'])
        pending = self.manifest['pendingReview']
        self.assertEqual(pending['unreviewedAdditions'], [])
        self.assertEqual(len(pending['heldAdditions']), 48)
        self.assertEqual(len(set(pending['addedInBatch'])), 109)
        self.assertEqual(pending['addedEditions'], len(pending['heldAdditions']) + len(pending['addedInBatch']))
        for eid in pending['addedInBatch']:
            self.assertNotIn('bc:edition/' + eid, before)
            self.assertIn('bc:edition/' + eid, after)
        for eid in pending['heldAdditions']:
            self.assertNotIn('bc:edition/' + eid, after)
        delta = self.manifest['pendingIncrements'][0]
        self.assertEqual(delta['base'], pending['head'])
        self.assertFalse(delta['complete'])
        self.assertEqual(len(delta['removedEditions']), 13)
        self.assertEqual(len(delta['metadataOnlyEditionChanges']), 5)
        self.assertEqual(len(delta['heldAdditions']), 5)
        self.assertEqual(set(delta['addedInBatch']), {
            'ia-generallyspeakin00ches-r2-ocr2-r2',
            'ia-explanationofbal00kink-r3',
            'ia-theexcellenceoft00frinuoft',
            'ia-sacramentoffrien00schuuoft',
        })
        for eid in delta['addedInBatch']:
            self.assertNotIn('bc:edition/' + eid, before)
            self.assertIn('bc:edition/' + eid, after)
        for eid in delta['heldAdditions']:
            self.assertNotIn('bc:edition/' + eid, after)
        for eid in delta['removedEditions']:
            self.assertIn('bc:edition/' + eid, after)
        latest = self.manifest['pendingIncrements'][1]
        self.assertEqual(latest['base'], delta['head'])
        self.assertFalse(latest['complete'])
        self.assertEqual(len(latest['heldAdditions']), 8)
        self.assertEqual(len(set(latest['addedInBatch'])), 6)
        self.assertEqual(latest['addedEditions'], len(latest['addedInBatch']) + len(latest['heldAdditions']))
        for eid in latest['addedInBatch']:
            self.assertNotIn('bc:edition/' + eid, before)
            self.assertIn('bc:edition/' + eid, after)
        for eid in latest['heldAdditions']:
            self.assertNotIn('bc:edition/' + eid, after)
        self.assertEqual(set(latest['heldSameIdChanges']), set(latest['changedHashes']))
        self.assertEqual(len(latest['changedHashes']), 2)
        for eid, hashes in latest['changedHashes'].items():
            self.assertNotEqual(hashes['previous'], hashes['incoming'])
            if 'bc:edition/' + eid in after:
                self.assertEqual(after['bc:edition/' + eid]['text']['sha256'], hashes['previous'])
        evening = self.manifest['pendingIncrements'][2]
        self.assertEqual(evening['base'], latest['head'])
        self.assertFalse(evening['complete'])
        self.assertEqual(evening['addedInBatch'], [])
        self.assertEqual(len(evening['heldAdditions']), 3)
        for eid in evening['heldAdditions']:
            self.assertNotIn('bc:edition/' + eid, after)
        latin = 'mdz-bsb11207929-ne'
        hashes = evening['changedHashes'][latin]
        self.assertEqual(after['bc:edition/' + latin]['text']['sha256'], hashes['previous'])
        self.assertNotEqual(hashes['previous'], hashes['incoming'])
        audit = self.manifest['pendingIncrements'][3]
        self.assertEqual(audit['base'], evening['head'])
        self.assertFalse(audit['complete'])
        self.assertEqual(len(set(audit['metadataOnlyEditionChanges'])), 11)
        for eid in audit['metadataOnlyEditionChanges']:
            credit = after['bc:edition/' + eid]['credit']
            self.assertTrue(credit.endswith(' and corrected'))
            self.assertEqual(credit.count(' and corrected'), 1)
        manning = 'ia-thegroundsoffait00edwauoft'
        self.assertIn(manning, latest['heldAdditions'])
        self.assertIn(manning, audit['withdrawnTexts'])
        self.assertIsNone(audit['changedHashes'][manning]['incoming'])
        self.assertNotIn('bc:edition/' + manning, after)
        self.assertNotIn(audit['changedHashes'][manning]['previous'],
                         {e.get('text', {}).get('sha256') for e in after.values() if e.get('text')})
        status=json.loads((self.stage/'data/status.json').read_bytes())
        self.assertEqual(status['metrics']['hostedEditions'],sum(x['rights']['hosting']=='hosted' for x in after.values()))
        self.assertEqual(status['metrics']['works'],len(self.doc['works']))

    def test_corrupt_text_rejected_before_catalog_mutation(self):
        item=self.manifest['works'][-1]['editions'][-1]
        (self.stage/item['edition']['text']['local']).write_bytes(b'corrupt')
        before=json.dumps(self.doc)
        with self.assertRaises(ValueError):
            apply(ROOT,self.stage,self.doc)
        self.assertEqual(json.dumps(self.doc),before)

    def test_existing_edition_overwrite_rejected(self):
        item=self.manifest['works'][0]['editions'][0]
        self.doc['works'][0]['editions'].append(item['edition'])
        before=json.dumps(self.doc)
        with self.assertRaises(ValueError):
            apply(ROOT,self.stage,self.doc)
        self.assertEqual(json.dumps(self.doc),before)


if __name__ == '__main__':
    unittest.main()
