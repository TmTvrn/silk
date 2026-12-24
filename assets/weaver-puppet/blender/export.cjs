// Save the live model as weaver.glb for render.py.
//   node export.cjs path/to/node_modules/three weaver.glb
// Wear goes into vertex alpha and v is flipped, since Blender flips it back on import.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), http = require('http');
const root = path.join(__dirname, '..'), [three, out] = process.argv.slice(2);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg' };
(async () => {
  const server = http.createServer((q, r) => {
    const f = path.join(root, q.url === '/' ? 'index.html' : path.normalize(q.url));
    if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f));
  }).listen(0, '127.0.0.1');
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 200, height: 200 }, reducedMotion: 'reduce' });
  await page.route('https://cdn.jsdelivr.net/npm/three@*/**', r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(three, r.request().url().replace(/.*three@[^/]+\//, ''))) }));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction(() => globalThis.puppet);
  const file = page.waitForEvent('download');
  await page.evaluate(async () => {
    const THREE = await import('three'), { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js'), all = new THREE.Group();
    puppet.weaver.traverse(m => {
      if (!m.geometry?.attributes._wear) return;   // not the thread, sheet and beads she handles
      const g = m.geometry.clone(), { color, _wear, uv } = g.attributes, rgba = new Float32Array(color.count * 4);
      for (let i = 0; i < color.count; i++) { rgba.set([color.getX(i), color.getY(i), color.getZ(i), _wear.getX(i)], i * 4); uv.setY(i, 1 - uv.getY(i)); }
      g.setAttribute('color', new THREE.BufferAttribute(rgba, 4)); for (const k of ['_wear', '_eye', 'skinIndex', 'skinWeight']) g.deleteAttribute(k);
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true }); mat.name = m.material.name;
      const mesh = new THREE.Mesh(g, mat); mesh.name = m.name; all.add(mesh);
    });
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([await new GLTFExporter().parseAsync(all, { binary: true })])); a.download = 'weaver.glb'; a.click();
  });
  await (await file).saveAs(out);
  await browser.close(); server.close();
})();
