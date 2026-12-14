// Escena 3D de CLEANUNIT_1: modelo, materiales, rótulos, video en el display y render con AO.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { N8AOPass } from 'n8ao';

import { CENTER as C0 } from './views.js';
// Centro del producto en coordenadas del modelo (el .glb viene de KeyShot, en metros).
const CENTER = new THREE.Vector3(...C0);

export const COLORS = {
  white: '#e9e9e6',
  'carbon black': '#3b3b3c',
  'midnight blue': '#1f3b5c',
  'silver purple': '#3a2541',
};

const mat = (o) => new THREE.MeshPhysicalMaterial(o);

export async function createScene(canvas, { onReady, screenOff = false, pixelRatio = Math.min(devicePixelRatio, 2) } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(pixelRatio);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;

  const scene = new THREE.Scene();
  const BG = new THREE.Color('#f4f4f2');
  scene.background = BG;

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.62;

  const camera = new THREE.PerspectiveCamera(26, 1, 0.005, 5);

  // Luz principal con sombra suave sobre un piso invisible.
  const key = new THREE.DirectionalLight('#ffffff', 2.1);
  key.position.set(-0.45, 1.0, 0.35);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 14;
  key.shadow.blurSamples = 20;
  key.shadow.bias = -0.0004;
  Object.assign(key.shadow.camera, { left: -0.45, right: 0.45, top: 0.45, bottom: -0.45, near: 0.1, far: 3 });
  scene.add(key);
  const fill = new THREE.DirectionalLight('#ffffff', 0.35);
  fill.position.set(0.6, 0.25, 0.5);
  const rim = new THREE.DirectionalLight('#ffffff', 0.6);
  rim.position.set(0.3, 0.6, -0.9);
  scene.add(rim);
  scene.add(fill);

  const floor = new THREE.Mesh(new THREE.CircleGeometry(0.6, 64), new THREE.ShadowMaterial({ opacity: 0.2, depthWrite: false }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Materiales (los de KeyShot no se exportan bien a glTF: se arman acá).
  const M = {
    body: mat({ color: COLORS.white, roughness: 0.5, metalness: 0, clearcoat: 0.18, clearcoatRoughness: 0.5 }),
    white: mat({ color: '#f6f6f4', roughness: 0.38, clearcoat: 0.2, clearcoatRoughness: 0.4 }),
    key: mat({ color: '#2b2b2c', roughness: 0.55, clearcoat: 0.15 }),
    push: mat({ color: '#f26a36', roughness: 0.4, clearcoat: 0.3 }),
    mode: mat({ color: '#8d8d8d', roughness: 0.5 }),
    ledOff: mat({ color: '#b9b9b9', roughness: 0.4 }),
    ledOn: mat({ color: '#ff7a2e', emissive: '#ff6a1a', emissiveIntensity: 2.2 }),
    capsule: mat({ color: '#2e2e30', roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.2 }),
    cloth: mat({ color: '#252525', roughness: 0.96, sheen: 0.6, sheenColor: '#4a4a4a', sheenRoughness: 0.8 }),
    nozzle: mat({ color: '#b5793d', metalness: 1, roughness: 0.32 }),
    glass: mat({ color: '#0b0b0c', roughness: 0.15, clearcoat: 0.6, clearcoatRoughness: 0.1, envMapIntensity: 0.4 }),
  };
  const byName = (n) => {
    if (n === 'body') return M.body;
    if (n === 'display') return M.glass;
    if (n === 'mat') return M.cloth;
    if (n === 'nozzle') return M.nozzle;
    if (n === 'power' || n.startsWith('hard-shiny-plastic-red')) return M.push;
    if (n.startsWith('hard-textured-plastic-black')) return M.key;
    if (n.startsWith('hard-textured-plastic-grey')) return M.mode;
    if (n === 'opaque-2') return M.ledOn;
    if (n.startsWith('opaque')) return M.ledOff;
    if (n.startsWith('glass-basic-black')) return M.capsule;
    return M.white; // perilla de dosis, rueda de expulsión
  };

  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/assets/model/cleanunit.glb');
  const model = gltf.scene;
  model.position.sub(CENTER);
  const parts = {};
  model.traverse((o) => {
    if (!o.isMesh) return;
    parts[o.name] = o;
    o.material = byName(o.name);
    o.castShadow = true;
    o.receiveShadow = o.name === 'body' || o.name === 'mat';
  });
  scene.add(model);
  model.updateMatrixWorld(true);

  // ---------- Rótulos (calcos sobre las piezas) ----------
  const ray = new THREE.Raycaster();
  const decals = new THREE.Group();
  scene.add(decals);
  function surface(meshName, origin, dir) {
    ray.set(origin, dir.clone().normalize());
    const hit = ray.intersectObject(parts[meshName], false)[0];
    if (!hit) return null;
    const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize();
    return { point: hit.point, normal: n };
  }
  function basis(normal, refUp) {
    const right = new THREE.Vector3().crossVectors(refUp, normal).normalize();
    const up = new THREE.Vector3().crossVectors(normal, right).normalize();
    return new THREE.Matrix4().makeBasis(right, up, normal);
  }
  function textTexture(lines, { color = '#ffffff', weight = 400, size = 120, w = 512, h = 256, align = 'center', font = 'Inter Tight', draw } = {}) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.fillStyle = color; g.strokeStyle = color;
    g.textAlign = align; g.textBaseline = 'middle';
    g.font = `${weight} ${size}px "${font}", Helvetica, Arial, sans-serif`;
    if (draw) draw(g, w, h);
    else [].concat(lines).forEach((t, i, a) => g.fillText(t, align === 'center' ? w / 2 : 8, h / 2 + (i - (a.length - 1) / 2) * size * 1.05));
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }
  function decal({ mesh, origin, dir, refUp = new THREE.Vector3(0, 1, 0), width, height, texture, offset = 0.00025, shift = [0, 0] }) {
    const s = surface(mesh, new THREE.Vector3(...origin).sub(CENTER), new THREE.Vector3(...dir));
    if (!s) return null;
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, toneMapped: false })
    );
    const B = basis(s.normal, refUp);
    m.quaternion.setFromRotationMatrix(B);
    const right = new THREE.Vector3().setFromMatrixColumn(B, 0), up = new THREE.Vector3().setFromMatrixColumn(B, 1);
    m.position.copy(s.point).addScaledVector(s.normal, offset).addScaledVector(right, shift[0]).addScaledVector(up, shift[1]);
    decals.add(m);
    return m;
  }
  const BACK = new THREE.Vector3(0, 0, -1);
  const down = [0, -1, 0];
  // Teclas 1·2·3, MODE y PUSH (el texto mira al frente, con el "arriba" hacia atrás).
  const keyBox = (n) => new THREE.Box3().setFromObject(parts[n]);
  const keyTop = (n, label, opts = {}) => {
    const b = keyBox(n), cx = (b.min.x + b.max.x) / 2 + CENTER.x, cz = (b.min.z + b.max.z) / 2 + CENTER.z;
    return decal({ mesh: n, origin: [cx, 0.4, cz], dir: down, refUp: BACK, width: 0.011, height: 0.0055, texture: textTexture(label, { size: 150, weight: 300, ...opts }), ...opts.d });
  };
  keyTop('hard-textured-plastic-black', '1', { align: 'left', d: { shift: [0, 0.0005] } });
  keyTop('hard-textured-plastic-black-2', '2', { align: 'left', d: { shift: [0, 0.0005] } });
  keyTop('hard-textured-plastic-black-3', '3', { align: 'left', d: { shift: [0, 0.0005] } });
  keyTop('hard-shiny-plastic-red', 'PUSH', { size: 120, weight: 400 });
  keyTop('hard-textured-plastic-grey', 'MODE', { size: 120, weight: 400 });
  // DOSE, en arco alrededor de la perilla.
  {
    const b = keyBox('hard-textured-plastic-white-3');
    const cx = (b.min.x + b.max.x) / 2 + CENTER.x, cz = (b.min.z + b.max.z) / 2 + CENTER.z;
    decal({
      mesh: 'body', origin: [cx, 0.4, cz], dir: down, refUp: BACK, width: 0.024, height: 0.024, offset: 0.0003,
      texture: textTexture('', {
        w: 512, h: 512, color: '#9a9a98', draw: (g) => {
          g.lineWidth = 5; g.beginPath(); g.arc(256, 256, 200, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
          g.font = '400 64px "Inter Tight", Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillStyle = '#ffffff'; g.fillRect(186, 30, 140, 50); g.fillStyle = '#9a9a98'; g.fillText('DOSE', 256, 56);
          g.font = '300 64px "Inter Tight", Helvetica, sans-serif'; g.fillText('–', 52, 210); g.fillText('+', 462, 210);
        },
      }),
    });
  }
  // cleanunit_1 en el frente, abajo a la derecha del panel.
  const lip = decal({ mesh: 'body', origin: [0.199, 0.172, 0.4], dir: [0, 0, -1], width: 0.03, height: 0.006, texture: textTexture('cleanunit_1', { color: '#8e8e8c', size: 92, weight: 300, w: 640, h: 128 }) });
  // Atrás: USB-C y POWER.
  decal({
    mesh: 'body', origin: [0.113, 0.0075, -0.4], dir: [0, 0, 1], width: 0.016, height: 0.008,
    texture: textTexture('', {
      w: 512, h: 256, color: '#777', draw: (g) => {
        g.fillStyle = '#d7d7d5'; g.strokeStyle = '#9a9a9a'; g.lineWidth = 6;
        g.beginPath(); g.roundRect(146, 40, 220, 70, 35); g.fill(); g.stroke();
        g.fillStyle = '#2b2b2b'; g.beginPath(); g.roundRect(196, 140, 120, 56, 12); g.fill();
        g.fillStyle = '#fff'; g.font = '500 40px "Inter Tight", Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('USB', 256, 170);
      },
    }),
  });
  decal({ mesh: 'body', origin: [0.0925, 0.0035, -0.4], dir: [0, 0, 1], width: 0.012, height: 0.003, texture: textTexture('POWER', { color: '#8a8a8a', size: 90, weight: 400, w: 512, h: 128 }) });

  // ---------- Display con el video de la interfaz ----------
  const db = keyBox('display');
  const dc = db.getCenter(new THREE.Vector3()).add(CENTER);
  const top = surface('display', new THREE.Vector3(dc.x, 0.5, dc.z).sub(CENTER), new THREE.Vector3(0, -1, 0));
  const dispW = db.max.x - db.min.x - 0.0016;
  const slope = Math.hypot(db.max.y - db.min.y, db.max.z - db.min.z);
  const dispH = Math.min(dispW * (300 / 830), slope - 0.0045);
  const poster = new THREE.TextureLoader().load('/assets/video/interface.webp');
  poster.colorSpace = THREE.SRGBColorSpace;
  const screenMat = mat({ color: '#050505', emissive: '#ffffff', emissiveMap: poster, emissiveIntensity: screenOff ? 0 : 1.1, roughness: 0.18, clearcoat: 0.6, clearcoatRoughness: 0.12, envMapIntensity: 0.25 });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(dispW, dispH), screenMat);
  const SB = basis(top.normal, BACK);
  screen.quaternion.setFromRotationMatrix(SB);
  screen.position.copy(top.point).addScaledVector(top.normal, 0.0003);
  scene.add(screen);
  // Punto del display en coordenadas del video (u,v desde arriba a la izquierda) → mundo.
  const sRight = new THREE.Vector3().setFromMatrixColumn(SB, 0), sUp = new THREE.Vector3().setFromMatrixColumn(SB, 1);
  const displayPoint = (u, v) => screen.position.clone().addScaledVector(sRight, (u - 0.5) * dispW).addScaledVector(sUp, (0.5 - v) * dispH);

  let video = null, videoOn = false;
  function setVideo(on) {
    if (on === videoOn) return;
    videoOn = on;
    if (on && !video) {
      video = Object.assign(document.createElement('video'), { src: '/assets/video/interface.mp4', muted: true, loop: true, playsInline: true, preload: 'auto', crossOrigin: 'anonymous' });
      const vt = new THREE.VideoTexture(video);
      vt.colorSpace = THREE.SRGBColorSpace;
      video.addEventListener('playing', () => { screenMat.emissiveMap = vt; screenMat.needsUpdate = true; }, { once: true });
      // Salta la intro del logo: así las flechas siempre señalan algo que está en pantalla.
      const skip = () => { if (video.currentTime < 6.8) video.currentTime = 6.8; };
      video.addEventListener('loadedmetadata', skip);
      video.addEventListener('timeupdate', skip);
    }
    if (!video) return;
    if (on) video.play().catch(() => {}); else video.pause();
  }

  // ---------- Puntos de anclaje para las flechas ----------
  const C = (x, y, z) => new THREE.Vector3(x, y, z).sub(CENTER);
  const mid = (n) => keyBox(n).getCenter(new THREE.Vector3());
  const anchors = {
    display: displayPoint(0.5, 0.5),
    capsule1: C(0.102, 0.2, -0.052), capsule2: C(0.146, 0.2, -0.052), capsule3: C(0.188, 0.2, -0.052),
    usb: C(0.113, 0.0085, -0.0505), power: C(0.0925, 0.0085, -0.0525),
    wheel: mid('hard-textured-plastic-white-2').add(new THREE.Vector3(0.002, 0, 0)),
    nozzle: mid('nozzle').add(new THREE.Vector3(0, -0.005, 0)),
    mat: C(0.146, 0.021, 0.03),
    dose: mid('hard-textured-plastic-white-3').add(new THREE.Vector3(0, 0.004, 0)),
    key1: mid('hard-textured-plastic-black').add(new THREE.Vector3(0, 0.003, 0)),
    key2: mid('hard-textured-plastic-black-2').add(new THREE.Vector3(0, 0.003, 0)),
    key3: mid('hard-textured-plastic-black-3').add(new THREE.Vector3(0, 0.003, 0)),
    mode: mid('hard-textured-plastic-grey').add(new THREE.Vector3(0, 0.003, 0)),
    // Lucecitas sobre las teclas 1·2·3 (en el modelo se llaman opaque-3, opaque-2 y opaque).
    gled1: mid('opaque-3'), gled2: mid('opaque-2'), gled3: mid('opaque'),
    push: mid('hard-shiny-plastic-red').add(new THREE.Vector3(0, 0.003, 0)),
    // En el display las flechas llegan al borde de cada elemento (del lado de su etiqueta), sin taparlo.
    // Coordenadas del dibujo de 830×300 (src/display.js): led en x 83–99, ícono de dosis desde x 78, la vaca arriba en y 58,
    // anillo de gel hasta x 736, Ø (cápsula vacía) hasta x 667 en y 182, barras de nivel hasta x 752.
    led: displayPoint(0.096, 0.167), doseBar: displayPoint(0.091, 0.72), moo: displayPoint(0.49, 0.175),
    gel: displayPoint(0.893, 0.293), empty: displayPoint(0.81, 0.607), level: displayPoint(0.912, 0.757),
    body: C(0.153, 0.11, 0.066),
  };

  // ---------- Post: AO para que se acerque a KeyShot ----------
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
  const ao = new N8AOPass(scene, camera, 1, 1);
  ao.configuration.aoRadius = 0.06;
  ao.configuration.distanceFalloff = 0.6;
  ao.configuration.intensity = 3.2;
  ao.configuration.halfRes = false;
  ao.configuration.gammaCorrection = false;
  ao.setQualityMode('High');
  composer.addPass(ao);
  composer.addPass(new OutputPass());

  // Color del cuerpo (con transición).
  const targetColor = new THREE.Color(COLORS.white);
  function setColor(name, instant = false) {
    targetColor.set(COLORS[name] || COLORS[name?.replace(/-/g, ' ')] || COLORS.white);
    if (instant) { M.body.color.copy(targetColor); if (lipMat) lipMat.color.set(targetColor.getHSL({}).l > 0.5 ? '#ffffff' : '#d0d0d0'); }
  }
  const lipMat = lip?.material;

  function resize(w, h) {
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function render() {
    if (!M.body.color.equals(targetColor)) {
      M.body.color.lerp(targetColor, 0.12);
      if (Math.abs(M.body.color.r - targetColor.r) + Math.abs(M.body.color.g - targetColor.g) + Math.abs(M.body.color.b - targetColor.b) < 0.004) M.body.color.copy(targetColor);
      if (lipMat) lipMat.color.set(targetColor.getHSL({}).l > 0.5 ? '#ffffff' : '#d0d0d0');
    }
    composer.render();
  }
  const animating = () => videoOn || !M.body.color.equals(targetColor);

  onReady?.();
  const screenNormal = top.normal.clone();
  return { renderer, camera, scene, anchors, render, resize, setVideo, setColor, animating, model, displayPoint, screen, screenNormal };
}
