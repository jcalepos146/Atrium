// Preserve all Atlas records, including volumes for which only a scan is known.
// Match only exact Archive item IDs and explicit Denzinger work-entry mappings.
function archiveId(source) {
  return /^https:\/\/archive\.org\/details\/([a-zA-Z0-9._-]+)(?:[/?#]|$)/.exec(source)?.[1];
}

export function matchAtlas(atlas, catalog) {
  const volumes = new Map(), entries = new Map();
  for (const b of atlas.books) {
    volumes.set(b.id, {
      title: [b.series, b.volume && 'Vol. ' + b.volume, b.title].filter(Boolean).join(' · '),
      ref: b.id, href: '../denzinger/sources/#/book/' + encodeURIComponent(b.id), readings: []
    });
  }
  for (const n of atlas.nodes) {
    if (n.kind !== 'entry' || !n.id.startsWith('entry:')) continue;
    const ref = n.id.slice(6);
    entries.set(ref, {
      title: n.label, ref, href: '../denzinger/research/#graph?node=' + encodeURIComponent(n.id), readings: []
    });
  }
  function connect(row, reading, basis) {
    if (row && !row.readings.some(r => r.id === reading.id)) row.readings.push({...reading, basis});
  }
  for (const w of catalog.works) {
    for (const e of w.editions) {
      if (e.rights?.hosting !== 'hosted' || !/^[a-f0-9]{64}$/.test(e.text?.sha256) ||
          !(e.text.local || e.text.path) || !e.id) continue;
      const reading = {
        id: e.id, title: w.title, label: [e.label, e.language].filter(Boolean).join(' · '),
        href: '../#/read/' + encodeURIComponent(e.id)
      };
      connect(volumes.get(archiveId(e.source)), reading, 'Source volume');
      // Only the explicit print witness at the end of a source record qualifies.
      const witness = /(?:^|\s)Witness (https:\/\/archive\.org\/details\/\S+)$/.exec(e.rights.statement);
      if (witness) connect(volumes.get(archiveId(witness[1])), reading, 'Comparison witness');
      if (w.source === 'denz') {
        for (const id of w.entryIds || []) connect(entries.get(id), reading, 'Related document');
      }
    }
  }
  return {volumes: [...volumes.values()], entries: [...entries.values()]};
}
