// Self-contained review copy for the design stage; generated file is not source.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const [html, css, js, mark] = await Promise.all([
  readFile(new URL('dist/index.html', root), 'utf8'),
  readFile(new URL('dist/styles.css', root), 'utf8'),
  readFile(new URL('dist/app.js', root), 'utf8'),
  readFile(new URL('dist/assets/mark.svg', root), 'utf8'),
]);
const markUrl = `data:image/svg+xml;base64,${Buffer.from(mark).toString('base64')}`;
if(js.includes('// Stage 3 identity:'))throw new Error('Stage 3 requires the local HTTP server. The existing stage 2 standalone review copy is preserved. Run npm run dev instead.');
const output = html
  .replace('<link rel="stylesheet" href="./styles.css">', () => `<style>${css.replaceAll('</style', '<\\/style')}</style>`)
  .replace('  <script type="module" src="./app.js"></script>', '')
  .replace('./assets/mark.svg', markUrl)
  .replace('</body>', () => `<script>${js.replaceAll('./assets/mark.svg', markUrl).replaceAll('</script', '<\\/script')}</script></body>`);
await mkdir(new URL('.local/', root), {recursive:true});
const destination = new URL('.local/preview.html', root);
await writeFile(destination, output, 'utf8');
console.log(`Standalone review copy: ${fileURLToPath(destination)}`);
