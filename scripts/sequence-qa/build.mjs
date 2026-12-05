// Isolated, account-free browser checks. Run with --clean before a production build.
import { build } from 'esbuild';
import { copyFile, rm } from 'node:fs/promises';
const generated=['sequence-qa.js','sequence-qa.css','sequence-qa.html','sequence-widths.html'];
if(process.argv.includes('--clean')) {
  await Promise.all(generated.map(f=>rm(`public/${f}`,{force:true})));
} else {
  await build({entryPoints:['scripts/sequence-qa/main.tsx'],bundle:true,format:'esm',jsx:'automatic',outfile:'public/sequence-qa.js'});
  await copyFile('scripts/sequence-qa/index.html','public/sequence-qa.html');
  await copyFile('scripts/sequence-qa/widths.html','public/sequence-widths.html');
}
