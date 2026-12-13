import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import fs from 'fs';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(process.argv[2]);
const out = process.argv[3]; fs.mkdirSync(out, {recursive:true});
const r = doc.getRoot();
r.listTextures().forEach((t,i) => fs.writeFileSync(`${out}/t${String(i).padStart(2,'0')}.png`, t.getImage()));
for (const m of r.listMaterials()) {
  const slots = {base:m.getBaseColorTexture(), normal:m.getNormalTexture(), mr:m.getMetallicRoughnessTexture(), em:m.getEmissiveTexture()};
  console.log(m.getName(), Object.entries(slots).filter(([k,v])=>v).map(([k,v])=>k+':t'+r.listTextures().indexOf(v)).join(' '));
}
for (const n of r.listNodes()) { if (n.getName()==='Led Display') { const p = n.getMesh().listPrimitives()[0]; console.log('display attrs', p.listSemantics(), 'uv', p.getAttribute('TEXCOORD_0')?.getArray()?.slice(0,24)); console.log('pos', Array.from(p.getAttribute('POSITION').getArray()).slice(0,36).map(v=>+v.toFixed(4))); console.log('world', n.getWorldMatrix().map(v=>+v.toFixed(4))); } }
