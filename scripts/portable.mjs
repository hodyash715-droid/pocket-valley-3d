import { readFileSync, writeFileSync } from 'node:fs';
const read = path => readFileSync('dist/' + path, 'utf8');
const html = read('index.html')
  .replace(/<link rel="stylesheet"[^>]*href="\/([^"]+)"[^>]*>/, (_, file) => '<style>' + read(file) + '</style>')
  .replace(/<script type="module"[^>]*src="\/([^"]+)"[^>]*><\/script>/, (_, file) =>
    '<script type="module">' + read(file).replace(/<\/script/gi, '<\\/script') + '</script>');
if (!html.includes('<style>') || !html.includes('<script type="module">')) throw Error('Expected a single JS and CSS bundle');
writeFileSync('Pocket-Valley-3D.html', html);
