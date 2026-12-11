// Bouwt sportwekker.ics opnieuw met het nieuwste programma. Draait elk uur via GitHub Actions.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
const dir=fileURLToPath(new URL('.',import.meta.url));
vm.runInThisContext(readFileSync(dir+'core.js','utf8'));
const SW=globalThis.SW;
const sports=await SW.loadSports();
if(!sports.length){console.error('Geen wedstrijden opgehaald; bestaande agenda blijft staan.');process.exit(1)}
const ics=SW.buildICS(SW.sortEv([...sports,...SW.holidays()]));
const out=dir+'sportwekker.ics';
const strip=t=>t.replace(/^DTSTAMP:.*$/gm,'');
if(existsSync(out)&&strip(readFileSync(out,'utf8'))===strip(ics)){console.log('Geen wijzigingen.');process.exit(0)}
writeFileSync(out,ics);
console.log(`Agenda bijgewerkt: ${sports.length} wedstrijden/events.`);
