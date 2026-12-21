import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* ------------------------------------------------------------------
   Three Bounds — el recorrido de una caja
   Maqueta de bodega en Three.js. El scroll lleva la caja amarilla por
   cinco paradas: banda de recepción → montacargas → estantería →
   camión → puesto de venta → datos.
------------------------------------------------------------------- */

const nav = document.getElementById('nav');
const onScrollNav = () => nav.classList.toggle('is-solid', window.scrollY > 24);
window.addEventListener('scroll', onScrollNav, { passive: true });
onScrollNav();

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const isSmall = Math.min(window.innerWidth, window.innerHeight) < 700;
const canvas = document.getElementById('scene');

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
} catch (err) {
  document.documentElement.classList.add('no-webgl');
}
if (renderer) init();

function init() {
  const C = {
    fondo: 0xe6e8e4, losa: 0xd0d5ce, pizarra: 0x2f3b41, pizarra2: 0x56646b, acero: 0x8a959a,
    cinta: 0xf2b705, hoja: 0x2f7a55, hoja2: 0x3f9468, madera: 0xb48d5c, papel: 0xf5f6f3,
    vidrio: 0x24323a, llanta: 0x1e2629, piel: 0xc89a78,
  };

  // Resolución por presupuesto de píxeles: ~2,2 millones como máximo, y baja sola si el equipo no da
  let quality = 1;
  const PIXEL_BUDGET = 3.2e6;
  const pixelRatio = () => {
    const area = window.innerWidth * window.innerHeight;
    // Nunca por debajo de la resolución real de la pantalla (eso es lo que se ve pixelado).
    // El ajuste solo recorta el extra de las pantallas de alta densidad.
    const floor = Math.min(window.devicePixelRatio, 1);
    return Math.max(floor, Math.min(window.devicePixelRatio, 1.5, Math.sqrt(PIXEL_BUDGET / area)) * quality);
  };
  renderer.setPixelRatio(pixelRatio());
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C.fondo);
  scene.fog = new THREE.Fog(C.fondo, 70, 140);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 300);


  scene.add(new THREE.HemisphereLight(0xffffff, 0x9aa197, 0.55));
  const sun = new THREE.DirectionalLight(0xfff4e2, 1.7);
  sun.position.set(14, 26, 12);
  sun.castShadow = true;
  const sm = 1536;
  sun.shadow.mapSize.set(sm, sm);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 20, bottom: -20, near: 1, far: 80 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);

  /* ---------------- Materiales y texturas ---------------- */
  const texture = (draw, size = 256, repeat) => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    draw(c.getContext('2d'), size);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
    return t;
  };
  let seed = 11;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const speckle = (g, s, n, color) => {
    g.fillStyle = color;
    for (let i = 0; i < n; i++) g.fillRect(rand() * s, rand() * s, 1 + rand() * 1.5, 1 + rand() * 1.5);
  };
  const edges = (g, s, a) => {
    const grd = g.createLinearGradient(0, 0, s, 0);
    grd.addColorStop(0, `rgba(0,0,0,${a})`); grd.addColorStop(0.08, 'rgba(0,0,0,0)');
    grd.addColorStop(0.92, 'rgba(0,0,0,0)'); grd.addColorStop(1, `rgba(0,0,0,${a})`);
    g.fillStyle = grd; g.fillRect(0, 0, s, s);
  };

  const mats = new Map();
  const mat = (color, opts = {}) => {
    const key = color + JSON.stringify(opts, (k, v) => (v && v.isTexture ? v.uuid : v));
    if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, envMapIntensity: 0.35, ...opts }));
    return mats.get(key);
  };

  // Cartón: costados con veta y etiqueta, tapa con cinta de embalar
  const cardboard = (base, tape, label) => {
    const side = texture((g, s) => {
      g.fillStyle = base; g.fillRect(0, 0, s, s);
      speckle(g, s, 900, 'rgba(90,60,25,.10)');
      edges(g, s, 0.12);
      if (label) {
        g.fillStyle = label; g.fillRect(s * 0.56, s * 0.58, s * 0.3, s * 0.22);
        g.fillStyle = label === '#2f3b41' ? 'rgba(245,246,243,.8)' : 'rgba(47,59,65,.55)';
        for (let i = 0; i < 3; i++) g.fillRect(s * 0.6, s * (0.63 + i * 0.05), s * (0.22 - i * 0.04), 3);
      }
    });
    const top = texture((g, s) => {
      g.fillStyle = base; g.fillRect(0, 0, s, s);
      speckle(g, s, 900, 'rgba(90,60,25,.10)');
      edges(g, s, 0.12);
      g.fillStyle = tape; g.fillRect(s * 0.4, 0, s * 0.2, s);
      g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(s * 0.4, 0, s * 0.03, s);
    });
    const ms = mat(0xffffff, { map: side, roughness: 0.9 });
    const mt = mat(0xffffff, { map: top, roughness: 0.75 });
    return [ms, ms, mt, ms, ms, ms];
  };
  const kraftSets = [
    cardboard('#c9a06b', 'rgba(170,125,70,.85)', '#f2efe6'),
    cardboard('#bf955f', 'rgba(150,110,60,.85)'),
    cardboard('#d3ad7b', 'rgba(175,130,75,.85)', '#f2efe6'),
  ];
  const heroSet = cardboard('#f2b705', 'rgba(47,59,65,.92)', '#2f3b41');

  /* ---------------- Utilidades de geometría ---------------- */
  const geoCache = new Map();
  const rbox = (w, h, d, r = 0.04, seg = 2) => {
    const key = [w, h, d, r, seg].join();
    if (!geoCache.has(key)) geoCache.set(key, new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01)));
    return geoCache.get(key);
  };
  const add = (geo, material, x, y, z, parent = scene) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const block = (w, h, d, color, x, y, z, parent = scene, r = 0.03) =>
    add(rbox(w, h, d, r), typeof color === 'number' ? mat(color) : color, x, y, z, parent);
  const flat = (w, h, d, color, x, y, z, parent = scene) =>
    add(new THREE.BoxGeometry(w, h, d), typeof color === 'number' ? mat(color) : color, x, y, z, parent);

  const BOX = 0.6;
  const crate = (x, y, z, parent = scene, set = kraftSets[(rand() * 3) | 0]) => {
    const m = add(rbox(BOX, BOX, BOX, 0.035), set, x, y + BOX / 2, z, parent);
    m.rotation.y = (rand() - 0.5) * 0.08;
    return m;
  };

  // Estiba: tablas, tacos y tablas inferiores en una sola geometría
  const PALLET_H = 0.17;
  const palletGeo = (() => {
    const parts = [];
    const piece = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); parts.push(g); };
    for (let i = 0; i < 5; i++) piece(1.5, 0.035, 0.21, 0, 0.152, -0.55 + i * 0.275);
    for (const x of [-0.66, 0, 0.66]) for (const z of [-0.55, 0, 0.55]) piece(0.16, 0.1, 0.16, x, 0.085, z);
    for (const z of [-0.55, 0, 0.55]) piece(1.5, 0.035, 0.16, 0, 0.018, z);
    return mergeGeometries(parts);
  })();
  const palletMat = mat(C.madera, { roughness: 0.95 });
  const palletLoad = (parent, layers, skip = -1) => {
    add(palletGeo, palletMat, 0, 0, 0, parent);
    let k = 0;
    for (let l = 0; l < layers; l++)
      for (const [x, z] of [[-0.36, -0.32], [0.36, -0.32], [-0.36, 0.32], [0.36, 0.32]]) {
        if (k++ === skip) continue;
        crate(x, PALLET_H + l * BOX, z, parent);
      }
  };

  /* ---------------- Base de la maqueta ---------------- */
  const ground = add(new THREE.PlaneGeometry(400, 400), mat(C.fondo, { roughness: 1 }), 0, -0.62, 0);
  ground.rotation.x = -Math.PI / 2;
  block(46, 0.6, 24, C.losa, 2, -0.3, 0, scene, 0.12);

  const floorTex = texture((g, s) => {
    g.fillStyle = '#d5dad2'; g.fillRect(0, 0, s, s);
    speckle(g, s, 2600, 'rgba(47,59,65,.05)');
    speckle(g, s, 1200, 'rgba(255,255,255,.22)');
    g.fillStyle = 'rgba(47,59,65,.13)'; g.fillRect(0, 0, s, 2); g.fillRect(0, 0, 2, s);
  }, 256, [8.5, 8.5]);
  const floor = flat(17, 0.02, 17, mat(0xffffff, { map: floorTex, roughness: 0.55 }), -6.5, 0.011, -0.5);

  // Muros con columnas y remate
  const wall = (len, x, z, alongX) => {
    flat(alongX ? len : 0.28, 3.2, alongX ? 0.28 : len, C.papel, x, 1.6, z);
    flat(alongX ? len + 0.1 : 0.4, 0.12, alongX ? 0.4 : len + 0.1, C.pizarra2, x, 3.26, z);
  };
  wall(17.4, -6.5, -9, true);
  wall(10.5, -15, -3.75, false);
  wall(1.2, -15, 7.4, false);
  for (let x = -14.6; x <= 2; x += 3.4) block(0.36, 3.3, 0.42, C.pizarra2, x, 1.65, -8.85);
  // Marco y cortina enrollable de la puerta de muelle
  block(0.4, 3.4, 0.4, C.pizarra, -15, 1.7, 1.55);
  block(0.4, 3.4, 0.4, C.pizarra, -15, 1.7, 6.75);
  const roll = add(new THREE.CylinderGeometry(0.26, 0.26, 5.0, 20), mat(C.acero, { metalness: 0.4, roughness: 0.5 }), -15, 3.05, 4.15);
  roll.rotation.x = Math.PI / 2;

  // Cinta de piso
  const tapeMat = mat(C.cinta, { roughness: 0.6 });
  const tape = (w, d, x, z) => flat(w, 0.02, d, tapeMat, x, 0.03, z);
  const rect = (cx, cz, w, d) => {
    tape(w, 0.1, cx, cz - d / 2); tape(w, 0.1, cx, cz + d / 2);
    tape(0.1, d, cx - w / 2, cz); tape(0.1, d, cx + w / 2, cz);
  };
  rect(-11.8, 4.2, 5.4, 4.6);
  tape(15, 0.1, -7.5, -4.4);
  for (let x = -13.5; x < 1; x += 1.1) { // pasillo peatonal rayado
    const s = tape(0.5, 0.1, x, -3.2); s.rotation.y = 0.6;
  }

  /* ---------------- Banda transportadora de recepción ---------------- */
  const CONV = { x0: -21, x1: -12.3, z: 4.2, top: 0.62 };
  const convLen = CONV.x1 - CONV.x0;
  const convX = (CONV.x0 + CONV.x1) / 2;
  flat(convLen, 0.12, 0.9, C.pizarra, convX, CONV.top - 0.1, CONV.z);
  for (const dz of [-0.48, 0.48]) block(convLen, 0.14, 0.06, C.acero, convX, CONV.top + 0.02, CONV.z + dz, scene, 0.02);
  for (let x = CONV.x0 + 0.4; x < CONV.x1; x += 1.8)
    for (const dz of [-0.4, 0.4]) flat(0.08, CONV.top - 0.1, 0.08, C.pizarra2, x, (CONV.top - 0.1) / 2, CONV.z + dz);
  const rollerGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.86, 10);
  rollerGeo.rotateX(Math.PI / 2);
  const nRollers = Math.floor(convLen / 0.22);
  const rollers = new THREE.InstancedMesh(rollerGeo, mat(C.acero, { metalness: 0.6, roughness: 0.35 }), nRollers);
  const mtx = new THREE.Matrix4();
  for (let i = 0; i < nRollers; i++) { mtx.makeTranslation(CONV.x0 + 0.15 + i * 0.22, CONV.top - 0.04, CONV.z); rollers.setMatrixAt(i, mtx); }
  scene.add(rollers);

  // Estibas de recepción y un operario con su tablilla
  const recv1 = new THREE.Group(); recv1.position.set(-13.4, 0, 2.6); scene.add(recv1); palletLoad(recv1, 2);
  const recv2 = new THREE.Group(); recv2.position.set(-9.4, 0, 5.9); recv2.rotation.y = 0.12; scene.add(recv2); palletLoad(recv2, 1, 2);

  const person = (x, z, shirt, rotY = 0) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z); g.rotation.y = rotY;
    add(new THREE.CapsuleGeometry(0.13, 0.5, 4, 10), mat(C.pizarra), 0, 0.38, 0, g);
    add(new THREE.CapsuleGeometry(0.2, 0.36, 4, 12), mat(shirt), 0, 0.98, 0, g);
    add(new THREE.SphereGeometry(0.15, 16, 12), mat(C.piel), 0, 1.45, 0, g);
    scene.add(g);
    return g;
  };
  const worker = person(-12.4, 6.5, C.cinta, -0.6);
  flat(0.26, 0.34, 0.03, C.papel, 0.18, 1.0, 0.2, worker).rotation.x = -0.5;

  /* ---------------- Estanterías de carga ---------------- */
  const rackZ = -5.6;
  const deckY = [0.06, 1.28, 2.5];
  const HERO_SLOT = { rack: 2, level: 1, slot: 1 };
  [-10.5, -6.5, -2.5].forEach((rx, r) => {
    for (const dx of [-1.68, 1.68]) {
      for (const dz of [-0.6, 0.6]) block(0.11, 3.45, 0.11, C.pizarra, rx + dx, 1.725, rackZ + dz, scene, 0.02);
      for (let k = 0; k < 3; k++) { // riostras laterales
        const br = flat(0.04, 1.2, 0.04, C.pizarra2, rx + dx, 0.6 + k * 1.1, rackZ);
        br.rotation.x = k % 2 ? 0.78 : -0.78;
      }
    }
    deckY.forEach((dy, l) => {
      if (l > 0) {
        for (const dz of [-0.6, 0.6]) block(3.36, 0.12, 0.06, C.pizarra2, rx, dy - 0.07, rackZ + dz, scene, 0.02);
        flat(3.3, 0.02, 1.2, mat(C.acero, { metalness: 0.5, roughness: 0.4 }), rx, dy - 0.01, rackZ);
      }
      [-0.82, 0.82].forEach((sx, s) => {
        const empty = (r === HERO_SLOT.rack && s === HERO_SLOT.slot && l <= HERO_SLOT.level) || rand() < 0.16;
        if (empty) return;
        const g = new THREE.Group();
        g.position.set(rx + sx, dy, rackZ);
        g.rotation.y = Math.PI / 2;
        scene.add(g);
        palletLoad(g, l === 2 ? 1 : 1 + ((rand() * 2) | 0), rand() < 0.3 ? (rand() * 4) | 0 : -1);
      });
    });
  });
  const SHELF = new THREE.Vector3(-2.5 + 0.82, deckY[HERO_SLOT.level], rackZ);

  /* ---------------- Vía, andén y camión ---------------- */
  const asphaltTex = texture((g, s) => {
    g.fillStyle = '#40484c'; g.fillRect(0, 0, s, s);
    speckle(g, s, 3000, 'rgba(255,255,255,.06)');
    speckle(g, s, 2000, 'rgba(0,0,0,.12)');
  }, 256, [10, 1.5]);
  const road = flat(22.6, 0.03, 3.3, mat(0xffffff, { map: asphaltTex, roughness: 0.9 }), 13.2, 0.02, 3);
  for (let x = 3; x < 24; x += 1.6) flat(0.8, 0.012, 0.11, tapeMat, x, 0.04, 3);
  block(22.6, 0.14, 0.9, C.papel, 13.2, 0.07, 0.95, scene, 0.03);
  block(22.6, 0.14, 0.5, C.papel, 13.2, 0.07, 4.9, scene, 0.03);

  const truck = new THREE.Group();
  scene.add(truck);
  const BED_TOP = 0.87;
  const TRUCK_Z = 3;
  const TX0 = 5, TX1 = 16.6;
  const BED_SLOT_X = -0.7;
  block(5.3, 0.24, 1.4, C.pizarra, 0.25, 0.56, 0, truck);
  block(3.9, 0.14, 2.0, mat(C.madera, { roughness: 0.9 }), -0.65, 0.8, 0, truck, 0.02);
  for (const dz of [-0.97, 0.97]) block(3.9, 0.2, 0.06, C.pizarra2, -0.65, 0.97, dz, truck, 0.02);
  block(0.06, 0.2, 2.0, C.pizarra2, -2.58, 0.97, 0, truck, 0.02);
  block(1.65, 1.6, 2.04, C.papel, 2.32, 1.42, 0, truck, 0.14);
  const glass = mat(C.vidrio, { roughness: 0.15, metalness: 0.3, envMapIntensity: 1.2 });
  flat(0.04, 0.62, 1.72, glass, 3.15, 1.78, 0, truck);
  for (const dz of [-1.03, 1.03]) {
    flat(0.8, 0.5, 0.02, glass, 2.55, 1.8, dz, truck);
    flat(1.2, 0.1, 0.02, C.hoja, 2.2, 1.05, dz * 1.001, truck);
    block(0.08, 0.22, 0.12, C.pizarra, 3.05, 1.75, dz * 1.12, truck, 0.02);
  }
  flat(0.04, 0.34, 1.3, C.pizarra, 3.16, 0.98, 0, truck);
  const lamp = mat(0xfff3c4, { emissive: 0xffe08a, emissiveIntensity: 0.6 });
  for (const dz of [-0.75, 0.75]) flat(0.05, 0.16, 0.3, lamp, 3.16, 0.98, dz, truck);
  block(0.22, 0.2, 2.08, C.pizarra, 3.2, 0.55, 0, truck, 0.06);
  const tireGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.32, 24); tireGeo.rotateX(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.34, 16); rimGeo.rotateX(Math.PI / 2);
  const hubGeo = new THREE.BoxGeometry(0.06, 0.3, 0.35);
  const wheel = (parent, x, z, r = 1) => {
    const g = new THREE.Group();
    g.position.set(x, 0.42 * r, z); g.scale.setScalar(r);
    add(tireGeo, mat(C.llanta, { roughness: 0.8 }), 0, 0, 0, g);
    add(rimGeo, mat(0xc7ccc9, { metalness: 0.5, roughness: 0.35 }), 0, 0, 0, g);
    add(hubGeo, mat(C.pizarra2), 0, 0, 0, g);
    parent.add(g);
    return g;
  };
  const wheels = [];
  for (const x of [-1.9, -1.0, 2.4]) for (const z of [-0.86, 0.86]) wheels.push(wheel(truck, x, z));
  for (const dz of [-0.9, 0.9]) block(1.0, 0.14, 0.34, C.pizarra, 2.4, 0.9, dz, truck, 0.05);

  /* ---------------- Montacargas ---------------- */
  const REACH = 1.35;      // del centro del montacargas al centro de la carga
  const fork = new THREE.Group();
  scene.add(fork);
  block(1.45, 0.62, 1.05, C.hoja, -0.15, 0.58, 0, fork, 0.12);
  block(0.5, 0.75, 1.07, C.pizarra, -0.95, 0.62, 0, fork, 0.1);
  block(0.42, 0.1, 0.46, C.pizarra, -0.4, 0.95, 0, fork);
  block(0.08, 0.45, 0.46, C.pizarra, -0.62, 1.18, 0, fork);
  flat(0.05, 0.4, 0.05, C.pizarra2, 0.05, 1.08, 0, fork).rotation.z = -0.35;
  for (const x of [-0.72, 0.32]) for (const z of [-0.47, 0.47]) flat(0.06, 1.2, 0.06, C.pizarra, x, 1.45, z, fork);
  block(1.12, 0.05, 1.0, C.pizarra, -0.2, 2.07, 0, fork, 0.02);
  for (const z of [-0.36, 0.36]) block(0.1, 2.35, 0.1, C.pizarra2, 0.62, 1.2, z, fork, 0.02);
  flat(0.06, 0.06, 0.8, C.pizarra2, 0.62, 2.34, 0, fork);
  const carriage = new THREE.Group();
  fork.add(carriage);
  flat(0.06, 0.48, 0.92, C.pizarra, 0.72, 0.26, 0, carriage);
  for (const z of [-0.3, 0.3]) flat(1.2, 0.05, 0.12, C.acero, 1.3, 0.025, z, carriage);
  const forkWheels = [];
  for (const [x, r] of [[0.4, 0.72], [-0.85, 0.62]]) for (const z of [-0.5, 0.5]) forkWheels.push(wheel(fork, x, z, r));
  flat(0.3, 0.1, 0.2, lamp, 0.36, 2.0, 0.42, fork);

  /* ---------------- Puesto de venta ---------------- */
  const store = new THREE.Group();
  store.position.set(19.5, 0, -3);
  scene.add(store);
  block(3.2, 1.0, 1.2, C.papel, 0, 0.5, 0, store, 0.06);
  flat(3.22, 0.5, 0.04, C.hoja, 0, 0.6, 0.61, store);
  flat(3.22, 0.06, 0.05, C.cinta, 0, 0.88, 0.62, store);
  for (const [x, z] of [[-1.6, -0.6], [1.6, -0.6], [-1.6, 0.75], [1.6, 0.75]]) block(0.08, 2.5, 0.08, C.pizarra2, x, 1.25, z, store, 0.02);
  const awning = new THREE.Group();
  awning.position.set(0, 2.45, 0.1); awning.rotation.x = 0.22;
  store.add(awning);
  for (let i = 0; i < 7; i++) block(0.5, 0.06, 1.95, i % 2 ? C.papel : C.hoja, -1.5 + i * 0.5, 0, 0, awning, 0.02);
  for (let i = 0; i < 7; i++) block(0.5, 0.22, 0.04, i % 2 ? C.papel : C.hoja, -1.5 + i * 0.5, -0.12, 0.98, awning, 0.015);
  // Guacales con fruta: es un punto de venta de alimentos
  const fruitGeo = new THREE.SphereGeometry(0.085, 12, 10);
  [[-1.05, 0xe39b2d], [-0.4, C.hoja2], [1.05, 0xd44a3a]].forEach(([x, color]) => {
    block(0.58, 0.22, 0.44, mat(C.madera, { roughness: 0.95 }), x, 1.11, -0.05, store, 0.02);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++)
      add(fruitGeo, mat(color, { roughness: 0.5 }), x - 0.17 + i * 0.17, 1.27, -0.15 + j * 0.2, store);
  });
  const COUNTER = new THREE.Vector3(19.5 + 0.35, 1.0 + BOX / 2, -3 - 0.05);
  person(19.5 - 0.75, -3 - 0.95, C.hoja, 0.3);

  // Árboles en el borde
  const crownGeo = new THREE.IcosahedronGeometry(1, 1);
  const tree = (x, z, s) => {
    block(0.22, 1.2 * s, 0.22, C.madera, x, 0.6 * s, z, scene, 0.05);
    const a = add(crownGeo, mat(C.hoja, { flatShading: true }), x, 1.75 * s, z); a.scale.setScalar(s);
    const b = add(crownGeo, mat(C.hoja2, { flatShading: true }), x + 0.35 * s, 2.35 * s, z - 0.2 * s); b.scale.setScalar(0.65 * s);
  };
  [[22.5, 8.5, 1], [-18.5, -8.5, 1.1], [24, -8.6, 0.9], [-19, 9.5, 0.9], [9, -9.5, 0.8], [14, -9.3, 1]].forEach(([x, z, s]) => tree(x, z, s));

  /* ---------------- La carga: estiba con la caja amarilla ---------------- */
  const load = new THREE.Group();
  scene.add(load);
  palletLoad(load, 1, 3);                     // tres cajas de cartón y el hueco de la amarilla
  const HERO_LOCAL = new THREE.Vector3(0.36, PALLET_H + BOX / 2, 0.32);
  const hero = add(rbox(BOX, BOX, BOX, 0.035), heroSet, 0, 0, 0);
  const marker = add(new THREE.OctahedronGeometry(0.16, 0), mat(C.cinta, { emissive: 0x7a5a00, emissiveIntensity: 0.5 }), 0, 0, 0);
  marker.scale.y = 1.5;

  /* ---------------- Coreografía: la pose de todo según t ---------------- */
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const ease = (v) => v * v * (3 - 2 * v);
  const lerp = (a, b, f) => a + (b - a) * f;
  const seg = (v, a, b) => ease(clamp01((v - a) / (b - a)));
  const bez = (p0, p1, p2, p3, f) => {
    const u = 1 - f;
    const k0 = u * u * u, k1 = 3 * u * u * f, k2 = 3 * u * f * f, k3 = f * f * f;
    return [k0 * p0[0] + k1 * p1[0] + k2 * p2[0] + k3 * p3[0], k0 * p0[1] + k1 * p1[1] + k2 * p2[1] + k3 * p3[1]];
  };
  const fwd = (th) => [Math.cos(th), -Math.sin(th)];
  const forkFrom = (xz, th) => { const f = fwd(th); return [xz[0] - f[0] * REACH, xz[1] - f[1] * REACH]; };

  const RECV = [-11, 4.2];
  const A = forkFrom(RECV, Math.PI);                       // junto a la estiba de recepción
  const B = forkFrom([SHELF.x, SHELF.z], Math.PI / 2);      // frente al hueco de la estantería
  const B1 = [B[0], B[1] + 1.0];
  const bedXZ = (tx) => [tx + BED_SLOT_X, TRUCK_Z];
  const D = forkFrom(bedXZ(TX0), -Math.PI / 2);             // al lado del camión
  const D1 = [D[0], D[1] - 1.0];
  const LIFT_SHELF = SHELF.y;

  const heroOnConveyor = (f) => new THREE.Vector3(lerp(CONV.x0 + 0.4, CONV.x1 - 0.2, f), CONV.top + BOX / 2, CONV.z);
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), yAxis = new THREE.Vector3(0, 1, 0);
  const heroSlotWorld = (lp) => {
    tmpQ.setFromAxisAngle(yAxis, lp.th);
    tmpM.compose(new THREE.Vector3(lp.x, lp.y, lp.z), tmpQ, one);
    return HERO_LOCAL.clone().applyMatrix4(tmpM);
  };
  const arc = (a, b, f, h) => { const e = ease(clamp01(f)); const v = a.clone().lerp(b, e); v.y += Math.sin(Math.PI * e) * h; return v; };

  function poseAt(t) {
    let fx = A[0], fz = A[1], fth = Math.PI, lift = 0;
    let truckX = TX0;
    let loadPose = null;

    if (t >= 1 && t < 2) {
      // Recoge la estiba, retrocede girando y la sube al hueco de la estantería
      const s = t - 1;
      lift = s < 0.6 ? lerp(0, 0.3, seg(s, 0, 0.12)) : lerp(0.3, LIFT_SHELF + 0.06, seg(s, 0.62, 0.8));
      if (s > 0.92) lift = lerp(LIFT_SHELF + 0.06, LIFT_SHELF, seg(s, 0.92, 1));
      const f = seg(s, 0.12, 0.6);
      const p = bez(A, [A[0] + 3.2, A[1]], [B1[0], B1[1] + 2.6], B1, f);
      const g = seg(s, 0.8, 0.92);
      fx = lerp(p[0], B[0], g); fz = lerp(p[1], B[1], g);
      fth = lerp(Math.PI, Math.PI / 2, f);
    } else if (t >= 2 && t < 2.5) {
      // La saca de la estantería y la carga en el camión
      const u = (t - 2) / 0.5;
      lift = u < 0.17 ? lerp(LIFT_SHELF, LIFT_SHELF + 0.06, seg(u, 0, 0.05)) : lerp(LIFT_SHELF + 0.06, 0.35, seg(u, 0.17, 0.32));
      if (u > 0.7) lift = lerp(0.35, BED_TOP + 0.06, seg(u, 0.7, 0.82));
      if (u > 0.93) lift = lerp(BED_TOP + 0.06, BED_TOP, seg(u, 0.93, 1));
      const f = seg(u, 0.17, 0.75);
      const p = bez(B1, [B1[0], B1[1] + 2.2], [D1[0], D1[1] - 2.4], D1, f);
      if (u < 0.17) { fx = B[0]; fz = lerp(B[1], B1[1], seg(u, 0.03, 0.15)); }
      else { const g = seg(u, 0.82, 0.93); fx = lerp(p[0], D[0], g); fz = lerp(p[1], D[1], g); }
      fth = lerp(Math.PI / 2, -Math.PI / 2, f);
    } else if (t >= 2.5) {
      // El montacargas se retira y el camión sale con la carga
      const r = seg(t, 2.5, 2.8);
      fth = -Math.PI / 2;
      fx = D[0]; fz = lerp(D[1], D1[1], r);
      lift = lerp(BED_TOP, 0.1, r);
      truckX = TX0 + (TX1 - TX0) * seg(t, 2.6, 3.5);
      const b = bedXZ(truckX);
      loadPose = { x: b[0], y: BED_TOP, z: b[1], th: -Math.PI / 2 };
    }
    if (!loadPose) {
      const f = fwd(fth);
      loadPose = { x: fx + f[0] * REACH, y: lift, z: fz + f[1] * REACH, th: fth };
    }

    const slot = heroSlotWorld(loadPose);
    let heroPos, heroRot;
    if (t < 1) {
      const f = clamp01(t);
      heroPos = f < 0.82 ? heroOnConveyor(ease(f / 0.82)) : arc(heroOnConveyor(1), slot, (f - 0.82) / 0.18, 0.35);
      heroRot = lerp(0, loadPose.th, seg(f, 0.82, 1));
    } else if (t < 3.55) {
      heroPos = slot; heroRot = loadPose.th;
    } else if (t < 4) {
      heroPos = arc(slot, COUNTER, (t - 3.55) / 0.45, 1.3);
      heroRot = lerp(loadPose.th, 0, seg(t, 3.55, 4));
    } else {
      heroPos = COUNTER.clone(); heroRot = 0;
    }
    return { fx, fz, fth, lift, truckX, loadPose, heroPos, heroRot };
  }

  /* ---------------- Ruta trazada con la posición real de la caja ---------------- */
  const SAMPLES = 520;
  const rawPts = [];
  const cum = [0];
  for (let i = 0; i <= SAMPLES; i++) {
    const p = poseAt((i / SAMPLES) * 4).heroPos;
    const onCurb = p.x > 1.9 && p.x < 24.5 && ((p.z > 0.5 && p.z < 1.4) || (p.z > 4.65 && p.z < 5.15));
    const v = new THREE.Vector3(p.x, onCurb ? 0.19 : 0.055, p.z);
    if (i > 0) cum.push(cum[i - 1] + v.distanceTo(rawPts[i - 1]));
    rawPts.push(v);
  }
  const totalLen = cum[SAMPLES];
  const pts = rawPts.filter((p, i) => i === 0 || i === SAMPLES || p.distanceTo(rawPts[i - 1]) > 0.03);
  const route = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const TSEG = 700, TRAD = 6;
  const routeGeo = new THREE.TubeGeometry(route, TSEG, 0.065, TRAD, false);
  const routeMesh = add(routeGeo, mat(C.cinta, { roughness: 0.5, emissive: 0x7a5a00, emissiveIntensity: 0.35 }), 0, 0, 0);
  const routeFrac = (t) => {
    const x = clamp01(t / 4) * SAMPLES;
    const i = Math.floor(x);
    if (i >= SAMPLES) return 1;
    return lerp(cum[i], cum[i + 1], x - i) / totalLen;
  };

  /* ---------------- Pronóstico de demanda (parada 5) ---------------- */
  const heights = [1.2, 1.7, 1.4, 2.1, 2.5, 2.2, 2.9, 3.3, 3.7];
  const barGeo = new RoundedBoxGeometry(0.9, 1, 0.9, 2, 0.08);
  barGeo.translate(0, 0.5, 0);
  const bars = heights.map((h, i) => {
    const m = add(barGeo, mat(i > 5 ? C.cinta : C.hoja, { roughness: 0.55 }), 5 + i * 1.5, 0, 8.4);
    m.userData.h = h; m.scale.y = 0.001; m.visible = false;
    return m;
  });
  const pulse = add(new THREE.SphereGeometry(0.22, 16, 12), mat(C.cinta, { emissive: 0xf2b705, emissiveIntensity: 0.8 }), 0, 0, 0);
  pulse.visible = false;

  scene.traverse((o) => {
    if (!o.isMesh) return;
    o.receiveShadow = true;
    o.castShadow = ![ground, floor, road, routeMesh].includes(o);
  });

  /* ---------------- Fusionar lo que se mueve junto: menos llamadas de dibujo por cuadro ---------------- */
  // Las piezas que comparten apariencia y se mueven juntas se funden en una sola malla,
  // en el espacio de su grupo. Lo que se anima por su cuenta queda aparte.
  const lookOf = (M) => [M.type, M.color && M.color.getHex(), M.roughness, M.metalness, M.map && M.map.uuid,
    M.emissive && M.emissive.getHex(), M.emissiveIntensity, M.transparent, M.opacity, M.side, M.flatShading, M.envMapIntensity].join(',');
  const fuse = (root, keep) => {
    root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const rel = new THREE.Matrix4();
    const buckets = new Map();
    const victims = [];
    const put = (geo, material, cast) => {
      const sig = [lookOf(material), cast, !!geo.index, Object.keys(geo.attributes).sort().join(',')].join('|');
      if (!buckets.has(sig)) buckets.set(sig, { material, cast, geos: [] });
      buckets.get(sig).geos.push(geo);
    };
    const walk = (o) => {
      for (const c of [...o.children]) {
        if (keep.has(c)) continue;
        if (c.isMesh && !c.isInstancedMesh && c.visible) {
          rel.multiplyMatrices(inv, c.matrixWorld);
          const g = c.geometry.clone().applyMatrix4(rel);
          if (Array.isArray(c.material)) {
            // Cada cara con su material pasa a su propio grupo de apariencia
            const idx = g.index;
            g.groups.forEach((gr) => {
              let sub;
              if (idx) {
                sub = g.clone();
                sub.setIndex(Array.from(idx.array.slice(gr.start, gr.start + gr.count)));
              } else {
                sub = new THREE.BufferGeometry();
                for (const [k, at] of Object.entries(g.attributes))
                  sub.setAttribute(k, new THREE.BufferAttribute(at.array.slice(gr.start * at.itemSize, (gr.start + gr.count) * at.itemSize), at.itemSize, at.normalized));
              }
              sub.clearGroups();
              put(sub, c.material[gr.materialIndex], c.castShadow);
            });
          } else {
            g.clearGroups();
            put(g, c.material, c.castShadow);
          }
          victims.push(c);
        }
        walk(c);
      }
    };
    walk(root);
    const made = [];
    for (const b of buckets.values()) {
      const merged = b.geos.length === 1 ? b.geos[0] : mergeGeometries(b.geos);
      if (!merged) return 0; // si algo no se puede fundir, se deja todo como estaba
      const m = new THREE.Mesh(merged, b.material);
      m.castShadow = b.cast; m.receiveShadow = true;
      made.push(m);
    }
    victims.forEach((c) => c.parent.remove(c));
    made.forEach((m) => root.add(m));
    return made.length;
  };
  const animated = new Set([...wheels, ...forkWheels, carriage]);
  fuse(scene, new Set([truck, fork, load, hero, marker, routeMesh, pulse, rollers, ...bars]));
  fuse(truck, animated);
  fuse(fork, animated);
  fuse(carriage, new Set());
  wheels.concat(forkWheels).forEach((w) => fuse(w, new Set()));
  fuse(load, new Set([hero, marker]));

  /* ---------------- Encuadres de cámara por parada ---------------- */
  const shots = [
    [[17, 24, 33], [1.5, 0, 0]],
    [[-3.2, 8.6, 17], [-12.2, 0.6, 3.9]],
    [[4.6, 3.6, -0.6], [-1.6, 1.5, -5.2]],
    [[12, 10.5, 21], [11.5, 0.6, 2.4]],
    [[29.5, 3.6, 9.5], [18.4, 1.3, -2.4]],
    [[3.5, 58, 48], [2.5, 0, 1.5]],
  ].map(([p, q]) => [new THREE.Vector3(...p), new THREE.Vector3(...q)]);

  // Encuadres para pantallas verticales.
  // Portada: mirando la operación a lo largo (bodega al fondo, camión y tienda al frente).
  // Parada 5: de frente a las barras de x = 5 a 17, en z = 8.4.
  const PORTRAIT = {
    0: [new THREE.Vector3(44, 58, 24), new THREE.Vector3(-3, 0, 0.5)],
    5: [new THREE.Vector3(11, 26, 58), new THREE.Vector3(11, 1.2, 6.6)],
  };

  /* ---------------- Scroll -> t (0 a 5) ---------------- */
  const chapters = [...document.querySelectorAll('.chapter')];
  let centers = [];
  const measure = () => {
    centers = chapters.map((el) => {
      const r = el.getBoundingClientRect();
      return r.top + window.scrollY + r.height / 2;
    });
    centers[0] = Math.min(centers[0], window.innerHeight / 2);
  };
  const targetT = () => {
    const vc = window.scrollY + window.innerHeight / 2;
    if (vc <= centers[0]) return 0;
    for (let i = 0; i < centers.length - 1; i++)
      if (vc < centers[i + 1]) return i + (vc - centers[i]) / (centers[i + 1] - centers[i]);
    return centers.length - 1;
  };

  const tmpPos = new THREE.Vector3(), tmpTgt = new THREE.Vector3();
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  let tNow = 0;
  let lastTruckX = TX0, lastFork = [A[0], A[1]];
  const clock = new THREE.Clock();

  const apply = (t, time) => {
    const i = Math.min(Math.floor(t), shots.length - 2);
    const f = ease(clamp01(t - i));
    tmpPos.copy(shots[i][0]).lerp(shots[i + 1][0], f);
    tmpTgt.copy(shots[i][1]).lerp(shots[i + 1][1], f);
    const p = poseAt(Math.min(t, 4.5));
    // Entre paradas la cámara sigue a la caja para que la acción no salga de cuadro
    if (i >= 1 && i <= 3) {
      const w = 0.65 * Math.sin(Math.PI * f);
      tmpPos.add(tmpPos.clone().sub(tmpTgt).multiplyScalar(0.35 * Math.sin(Math.PI * f)));
      tmpTgt.lerp(p.heroPos, w);
    }
    // En vertical el campo horizontal es estrecho: la cámara se aleja para que la escena se entienda
    if (camera.aspect < 1) {
      // En vertical el campo horizontal es estrecho: la cámara se aleja para que la escena se entienda.
      // La portada y la parada 5 tienen encuadre propio: se ven completas sin alejarse tanto.
      const far = Math.min(1.9, Math.pow(1 / camera.aspect, 0.6));
      const ov = i === 0 ? [PORTRAIT[0], 1 - f] : i === 4 ? [PORTRAIT[5], f] : null;
      const k = ov ? ov[1] : 0;
      tmpPos.sub(tmpTgt).multiplyScalar(far + (1 - far) * k).add(tmpTgt);
      if (k > 0) {
        tmpPos.lerp(ov[0][0], k);
        tmpTgt.lerp(ov[0][1], k);
      }
    }
    tmpPos.x += pointer.sx * 0.8;
    tmpPos.y += pointer.sy * 0.5;
    camera.position.copy(tmpPos);
    camera.lookAt(tmpTgt);

    fork.position.set(p.fx, 0, p.fz);
    fork.rotation.y = p.fth;
    carriage.position.y = p.lift;
    const fd = Math.hypot(p.fx - lastFork[0], p.fz - lastFork[1]);
    forkWheels.forEach((w) => { w.rotation.z -= fd / 0.3; });
    lastFork = [p.fx, p.fz];

    truck.position.set(p.truckX, 0, TRUCK_Z);
    const dx = p.truckX - lastTruckX;
    wheels.forEach((w) => { w.rotation.z -= dx / 0.42; });
    lastTruckX = p.truckX;

    load.position.set(p.loadPose.x, p.loadPose.y, p.loadPose.z);
    load.rotation.y = p.loadPose.th;
    hero.position.copy(p.heroPos);
    hero.rotation.y = p.heroRot;
    const bob = reduceMotion ? 0 : Math.sin(time * 2.4) * 0.08;
    marker.position.set(p.heroPos.x, p.heroPos.y + 0.75 + bob, p.heroPos.z);
    marker.rotation.y = reduceMotion ? 0 : time * 1.2;
    marker.visible = t < 4.6;

    routeGeo.setDrawRange(0, Math.floor(routeFrac(t) * TSEG) * TRAD * 6);

    const g = seg(t, 4.25, 4.85);
    bars.forEach((b, j) => {
      const local = ease(clamp01(g * 1.6 - j * 0.07));
      b.scale.y = Math.max(0.001, b.userData.h * local);
      b.visible = local > 0.01;
    });
    pulse.visible = t > 4.5;
    if (pulse.visible) {
      const q = route.getPointAt(reduceMotion ? 1 : (time * 0.12) % 1);
      pulse.position.set(q.x, 0.25, q.z);
    }
  };

  /* ---------------- Capa digital: lo que el sistema registra en cada paso ---------------- */
  const tagLayer = document.createElement('div');
  tagLayer.className = 'tags';
  tagLayer.setAttribute('aria-hidden', 'true');
  document.getElementById('stage').appendChild(tagLayer);
  const lastBar = bars[bars.length - 1];
  const TAGS = [
    { a: 0.55, b: 1.45, title: 'Entrada registrada', lines: ['38 cajas, proveedor y lote', 'Vence el 14 mar 2027'], at: () => hero.position },
    { a: 1.6, b: 2.45, title: 'Ubicada en bodega', lines: ['Estantería C, nivel 2', 'Saldo bodega: 1.240'], at: () => hero.position },
    { a: 2.5, b: 3.5, title: 'Cargue confirmado', lines: ['Camión 1', 'Pasa al inventario del camión'], at: () => hero.position },
    { a: 3.62, b: 4.45, title: 'Venta registrada', lines: ['−1 unidad', 'Saldo del vendedor: 45'], at: () => hero.position },
    { a: 4.55, b: 9, title: 'Pronóstico de demanda', lines: ['Próximas 3 semanas,', 'según lo vendido'], at: () => tagPos.set(lastBar.position.x, lastBar.scale.y, lastBar.position.z), dy: 0.4 },
  ];
  const tagPos = new THREE.Vector3();
  TAGS.forEach((g) => {
    g.el = document.createElement('div');
    g.el.className = 'tag';
    g.el.innerHTML = `<p class="tag__title"><span class="tag__dot"></span>${g.title}</p>` + g.lines.map((l) => `<p>${l}</p>`).join('');
    tagLayer.appendChild(g.el);
  });
  const proj = new THREE.Vector3();
  const updateTags = (t) => {
    const w = window.innerWidth, h = window.innerHeight;
    TAGS.forEach((g) => {
      const fade = Math.min(clamp01((t - g.a) / 0.12), clamp01((g.b - t) / 0.12));
      if (fade <= 0.001) { if (g.on) { g.el.style.opacity = 0; g.on = false; } return; }
      proj.copy(g.at());
      proj.y += g.dy ?? 1.25;
      proj.project(camera);
      const x = (proj.x * 0.5 + 0.5) * w;
      const y = (-proj.y * 0.5 + 0.5) * h;
      if (!g.on) g.w = g.el.offsetWidth;
      g.on = true;
      const half = g.w / 2 + 10;
      const right = w > 900 ? 130 : 0; // en escritorio, no tapar el índice de paradas
      const cx = Math.max(half, Math.min(w - half - right, x));
      const cy = Math.max(g.el.offsetHeight + 140, y);
      g.el.style.opacity = fade;
      g.el.style.transform = `translate(${cx.toFixed(1)}px, ${cy.toFixed(1)}px) translate(-50%, -100%)`;
      g.el.style.setProperty('--arrow', `${Math.max(-g.w / 2 + 18, Math.min(g.w / 2 - 18, x - cx)).toFixed(1)}px`);
    });
  };

  /* ---------------- Encuadre según pantalla ---------------- */
  const frame = (t) => {
    const w = window.innerWidth, h = window.innerHeight;
    const heroK = 1 - ease(clamp01(t));
    if (w > 900) camera.setViewOffset(w, h, -w * (0.17 + 0.13 * heroK), 0, w, h);
    else {
      // En móvil la tarjeta va abajo en cada parada y sale por arriba entre paradas
      const between = t >= 1 ? Math.sin(Math.PI * clamp01(t - Math.floor(t))) : 0;
      camera.setViewOffset(w, h, 0, h * (0.22 - 0.04 * heroK - 0.3 * between - 0.1 * ease(clamp01(t - 4))), w, h);
    }
    camera.updateProjectionMatrix();
  };
  const resize = () => {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setPixelRatio(pixelRatio());
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    frame(tNow);
    measure();
  };
  window.addEventListener('resize', resize);
  window.addEventListener('load', measure);
  resize();

  if (!reduceMotion) {
    window.addEventListener('pointermove', (e) => {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    }, { passive: true });
  }

  /* ---------------- Bucle: solo mientras el recorrido está a la vista ---------------- */
  let visible = true;
  new IntersectionObserver(([entry]) => {
    const was = visible;
    visible = entry.isIntersecting;
    if (visible && !was) requestAnimationFrame(loop);
  }).observe(document.querySelector('.story'));

  /* ---------------- Precalentar durante la pantalla de carga ----------------
     Compila los materiales y dibuja cada parada una vez, para que ningún shader,
     textura ni sombra se prepare por primera vez en medio del scroll. */
  renderer.compile(scene, camera);
  for (let k = 0; k <= 5; k += 0.5) {
    apply(k, 0);
    frame(k);
    renderer.render(scene, camera);
  }
  window.tbSceneReady = true;
  window.dispatchEvent(new Event('tb-scene-ready'));

  /* ---------------- Salida del recorrido ----------------
     Cuando llegan las soluciones, la maqueta sube y se desvanece con el scroll
     en lugar de quedarse quieta detrás y ser tapada de golpe. */
  const stage = document.getElementById('stage');
  const nextSection = document.getElementById('segmentos');
  let exitK = -1;
  const updateExit = () => {
    const top = nextSection.getBoundingClientRect().top;
    const h = window.innerHeight;
    const k = clamp01((h - top) / h);
    if (Math.abs(k - exitK) < 0.002) return;
    exitK = k;
    stage.style.opacity = (1 - 0.85 * k).toFixed(3);
    stage.style.transform = k > 0 ? `translate3d(0, ${(-k * h * 0.35).toFixed(1)}px, 0)` : '';
  };

  tNow = targetT();
  let idleFrames = 0, lastStamp = 0, slowAvg = 16, sampled = 0;
  function loop() {
    if (!visible) return;
    const goal = targetT();
    const prevT = tNow, prevX = pointer.sx, prevY = pointer.sy;
    tNow = reduceMotion ? goal : tNow + (goal - tNow) * 0.085;
    if (Math.abs(goal - tNow) < 0.0005) tNow = goal;
    pointer.sx += (pointer.x - pointer.sx) * 0.05;
    pointer.sy += (pointer.y - pointer.sy) * 0.05;
    updateExit();
    // En reposo solo se mueven el marcador y el pulso: basta con la mitad de cuadros
    const moving = tNow !== prevT || Math.abs(pointer.sx - prevX) + Math.abs(pointer.sy - prevY) > 0.0005;
    idleFrames = moving ? 0 : idleFrames + 1;
    // Ajuste automático: si durante el movimiento los cuadros pasan de ~22 ms, baja la resolución del 3D
    const now = performance.now();
    if (moving && lastStamp) {
      const dt = now - lastStamp;
      if (dt < 100) slowAvg = slowAvg * 0.95 + dt * 0.05; // ignora pausas largas (cambio de pestaña)
      sampled++;
      const target = slowAvg > 26 ? -0.1 : slowAvg < 15 ? 0.1 : 0;
      if (sampled > 90 && target && (quality + target) >= 0.8 && (quality + target) <= 1) {
        quality += target;
        renderer.setPixelRatio(pixelRatio());
        renderer.setSize(window.innerWidth, window.innerHeight, false);
        sampled = 0;
      }
    }
    lastStamp = now;
    if (moving || idleFrames % 2 === 0) {
      apply(tNow, clock.getElapsedTime());
      frame(tNow);
      renderer.render(scene, camera);
      updateTags(tNow);
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
