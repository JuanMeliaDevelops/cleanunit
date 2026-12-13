// Pasa el .glb exportado de KeyShot a uno liviano para la web.
//   node tools/optimize-model.mjs <entrada.glb> assets/model/cleanunit.glb
// Saca texturas y cámaras (los materiales se arman en js/scene.js), suelda, simplifica y comprime con meshopt.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, prune, weld, simplify, quantize, reorder, flatten, join } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
const [, , input, output] = process.argv;
await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(input);
const root = doc.getRoot();
root.listCameras().forEach(c => c.dispose());
root.listTextures().forEach(t => t.dispose());
root.listExtensionsUsed().forEach(e => { if (e.extensionName !== 'EXT_meshopt_compression') e.dispose(); });
// Nombres únicos y legibles para cada pieza (material + índice): js/scene.js los usa.
const count = {};
for (const n of root.listNodes()) {
  const m = n.getMesh(); if (!m) continue;
  const mat = m.listPrimitives()[0].getMaterial()?.getName() ?? 'x';
  const key = n.getName() === 'Led Display' ? 'display' : n.getName() === 'Alfombra' ? 'mat' : n.getName() === 'Pico' ? 'nozzle' : n.getName() === 'Power button' ? 'power' : n.getName() === 'Body Main' ? 'body' : mat.toLowerCase().replace(/[^a-z]+/g, '-').replace(/-+\d*-?$/, '');
  count[key] = (count[key] ?? 0) + 1;
  n.setName(count[key] > 1 ? `${key}-${count[key]}` : key);
}
for (const m of root.listMaterials()) m.setName(m.getName().replace(/\s*#\d+$/, ''));
await doc.transform(
  dedup(), weld(),
  simplify({ simplifier: MeshoptSimplifier, ratio: 0.35, error: 0.0004, lockBorder: true }),
  prune(), reorder({ encoder: MeshoptEncoder }), quantize(),
);
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await io.write(output, doc);
let v = 0; root.listMeshes().forEach(m => m.listPrimitives().forEach(p => v += p.getAttribute('POSITION').getCount()));
console.log('vertices', v);
for (const n of root.listNodes()) if (n.getMesh()) console.log(' ', n.getName());
