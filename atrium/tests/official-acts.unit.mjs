import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ledger = JSON.parse(readFileSync(new URL('../tools/official-acts-candidates.json', import.meta.url), 'utf8'));

test('official acts pilot retains series/volume identity and authoritative archive links', () => {
  assert.equal(ledger.schema, 'atrium-official-acts-candidates/1');
  assert.match(ledger.checked, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(ledger.scope.assVolumeParts, 41);
  assert.equal(ledger.scope.aasVolumePartsThrough1930, 23);
  assert.deepEqual(ledger.records.map(record => record.id), ['ass-001', 'aas-001', 'aas-002']);
  assert.equal(new Set(ledger.records.map(record => record.source.pdf)).size, ledger.records.length);
  for (const record of ledger.records) {
    const series = record.series.toLowerCase();
    assert.match(record.series, /^(ASS|AAS)$/);
    assert.equal(record.source.index, series === 'ass' ? ledger.scope.assIndex : ledger.scope.aasIndex);
    const url = new URL(record.source.pdf);
    assert.equal(url.protocol, 'https:');
    assert.equal(url.hostname, 'www.vatican.va');
    assert.ok(url.pathname.startsWith(`/archive/${series}/documents/`));
    assert.match(url.pathname, /-ocr\.pdf$/);
    assert.equal(record.part, null);
    assert.equal(record.source.titlePageChecked, true);
    assert.equal(record.source.titlePage, 1);
    assert.ok(Number.isInteger(record.source.pdfPages) && record.source.pdfPages > 0);
    assert.ok(record.publication.place && record.publication.publisher);
    assert.ok(record.source.witnessNote && record.nextStep);
  }
});

test('the ASS reprint is separate from serial issue coverage', () => {
  const [ass, first, second] = ledger.records;
  assert.deepEqual(ass.coverageYears, [1865, 1866]);
  assert.equal(ass.publication.year, 1872);
  assert.equal(ass.publication.reprintYear, 1968);
  assert.equal(ass.rightsStatus, 'reprint-witness-hold');
  assert.deepEqual(first.coverageYears, [1909]);
  assert.deepEqual(second.coverageYears, [1910]);
  assert.equal(first.publication.year, 1909);
  assert.equal(second.publication.year, 1910);
  for (const record of [first, second]) {
    assert.equal(record.publication.reprintYear, null);
    assert.equal(record.rightsStatus, 'historical-date-candidate');
  }
});

test('unacquired pilot records fail closed and contain no hosted payload or quality claim', () => {
  for (const record of ledger.records) {
    assert.equal(record.access, 'link-only');
    assert.equal(record.hosted, false);
    assert.equal(record.rightsBasis, null);
    assert.equal(record.ocrStatus, 'unverified');
    assert.equal(record.readGate, null);
    assert.equal(record.sha256, null);
    assert.equal(record.documentCount, null);
    assert.ok(record.rightsNote);
    assert.equal(Object.hasOwn(record, 'text'), false);
    assert.equal(Object.hasOwn(record, 'local'), false);
    assert.equal(Object.hasOwn(record, 'bytes'), false);
  }
});
