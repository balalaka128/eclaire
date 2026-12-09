// Builds ../web (the eclaire.eu frontend) and lays its dist over napr-c/dist.
// The room pages (salle, vote, animateur) and their assets stay; "/" becomes the web app.
import {execFileSync} from 'node:child_process';
import {cpSync, existsSync, readdirSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const web = resolve(root, '../web');
const out = resolve(root, 'dist');
if (!existsSync(out)) throw new Error('napr-c/dist is missing: run the room build first.');

execFileSync('npm', ['run', 'build'], {cwd: web, stdio: 'inherit'});

const webDist = resolve(web, 'dist');
for (const name of readdirSync(webDist)) {
  const target = resolve(out, name);
  if (name === 'assets') {
    for (const file of readdirSync(resolve(webDist, name))) {
      const ours = resolve(target, file);
      // Vite names assets by content hash: the same name with the same bytes is the same file.
      if (existsSync(ours) && !readFileSync(ours).equals(readFileSync(resolve(webDist, name, file)))) {
        throw new Error(`Asset name clash: assets/${file}`);
      }
    }
  }
  cpSync(resolve(webDist, name), target, {recursive: true, force: true});
}
console.log('web/dist merged into napr-c/dist');
