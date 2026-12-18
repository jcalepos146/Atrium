// Run from Node 22+ to prepare a snapshot for a disconnected desktop.
import {readFile,writeFile} from 'node:fs/promises';
import {sync,validate} from '../dist/community.mjs';

const [id,output]=process.argv.slice(2);
const entries=validate(JSON.parse(await readFile(new URL('../dist/community.json',import.meta.url))));
const app=entries.find(e=>e.id===id);
if(!app||!output)throw Error('Usage: node atrium/tools/sync_catalog.mjs <community-id> <new-file.json>');
const snapshot=await sync(app);
await writeFile(output,JSON.stringify(snapshot),{flag:'wx'});
console.log(snapshot.repo,snapshot.sha,snapshot.works.length,'works written to',output);
