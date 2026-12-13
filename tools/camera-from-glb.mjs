// Muestra las cámaras que KeyShot dejó en el .glb exportado (para alinear coordenadas KeyShot ↔ web).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(process.argv[2]);
for (const n of doc.getRoot().listNodes()) {
  const c = n.getCamera();
  if (c) console.log(n.getName(), { type: c.getType(), yfov: c.getYFov(), aspect: c.getAspectRatio(), znear: c.getZNear() }, 'world', n.getWorldMatrix().map((v) => +v.toFixed(5)));
}
for (const n of doc.getRoot().listScenes()[0].listChildren()) console.log('root', n.getName(), n.getMatrix().map((v) => +v.toFixed(5)));
