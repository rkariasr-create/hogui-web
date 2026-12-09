// Dormitorio en 3D que se ordena con el scroll. Se carga solo cuando la sección se acerca.
// Recibe el avance (0 a 1) con el evento "hogui:scene" y lo suaviza en cada cuadro.
import * as THREE from './vendor/three/three.module.min.js';
import { RoundedBoxGeometry } from './vendor/three/RoundedBoxGeometry.js';
import { RoomEnvironment } from './vendor/three/RoomEnvironment.js';

// Solo se monta si el equipo lo aguanta con holgura; si no, queda la ilustración liviana.
export function canRun3D() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  if (navigator.connection && navigator.connection.saveData) return false;
  if ((navigator.deviceMemory || 8) < 4 || (navigator.hardwareConcurrency || 8) < 4) return false;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2', { failIfMajorPerformanceCaveat: true }) || c.getContext('webgl', { failIfMajorPerformanceCaveat: true });
    if (!gl) return false;
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const name = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    if (/swiftshader|llvmpipe|software|basic render/i.test(name)) return false;
    // Gráficos integrados antiguos de Intel (Mac de 2012 a 2016 y similares): mejor la versión liviana.
    if (/Intel.*(HD Graphics( [2-6]\d{2,3})?|Iris( Pro)?( Graphics)? ?(5\d{3}|6\d{3})?)$/i.test(name) && !/Iris (Xe|Plus)/i.test(name)) return false;
    return true;
  } catch (e) { return false; }
}

export function mountRoom(holder) {
  const canvas = document.createElement('canvas');
  canvas.className = 'room3d';
  canvas.setAttribute('aria-hidden', 'true');
  holder.prepend(canvas);

  const mobile = matchMedia('(max-width: 860px)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  const target = new THREE.Vector3(0.0, 0.62, -0.1);

  // ---------- Materiales ----------
  const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...o });
  const mat = {
    wall: M('#EDF3F4'), wall2: M('#E4EDEF'), floor: M('#E2CFB2', { roughness: 0.7 }), base: M('#C9D6DA'),
    teal: M('#007C7C', { roughness: 0.75 }), aqua: M('#8ED7CF', { roughness: 0.95, side: THREE.DoubleSide }),
    white: M('#FBFCFC', { roughness: 0.9 }), frame: M('#E3E9EB'), wood: M('#CDB38F', { roughness: 0.65 }),
    dark: M('#2F3A40', { roughness: 0.6 }), rug: M('#B9E2DC', { roughness: 1 }), leaf: M('#4E9A84', { roughness: 0.8 }),
    sky: new THREE.MeshBasicMaterial({ color: '#CFEFEA' }), shade: M('#F6F1E6', { roughness: 0.9, emissive: '#FFE9B8', emissiveIntensity: 0 }),
    book1: M('#007C7C'), book2: M('#3E4A52'), book3: M('#9ADBD3'), book4: M('#E6D3B5'),
    dust: M('#AAB7BC', { transparent: true }), basket: M('#D9E7E6', { roughness: 0.95 })
  };
  const box = (w, h, d, m, r = 0.03) => { const g = new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.2, h / 2.2, d / 2.2)); const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
  const add = (o, x, y, z, parent = scene) => { o.position.set(x, y, z); parent.add(o); return o; };

  // ---------- Habitación (diorama) ----------
  add(box(4.3, 0.16, 4.3, mat.base, 0.05), 0, -0.08, 0);
  add(box(4, 0.04, 4, mat.floor, 0.01), 0, 0.02, 0);
  add(box(4.3, 2.7, 0.14, mat.wall, 0.04), 0, 1.35, -2.08);
  add(box(0.14, 2.7, 4.3, mat.wall2, 0.04), -2.08, 1.35, 0);
  // Ventana en la pared izquierda
  const win = new THREE.Group(); add(win, -2.0, 1.45, -0.35);
  add(new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.25), mat.sky), 0.005, 0, 0, win).rotation.y = Math.PI / 2;
  const WW = 1.1, WH = 1.25;
  [[0.08, 0.07, WW + 0.14, 0, WH / 2, 0], [0.16, 0.06, WW + 0.24, 0.05, -WH / 2, 0], [0.08, WH, 0.07, 0, 0, WW / 2], [0.08, WH, 0.07, 0, 0, -WW / 2], [0.05, WH, 0.035, 0, 0, 0], [0.05, 0.035, WW, 0, 0.12, 0]]
    .forEach(([w, h, d, x, y, z]) => win.add(add(box(w, h, d, mat.white, 0.012), x + 0.03, y, z, win)));
  // Repisa y cuadro
  add(box(0.8, 0.05, 0.26, mat.wood, 0.015), 1.45, 1.42, -1.9);
  const pic = add(new THREE.Group(), 0.25, 1.95, -1.98);
  pic.add(box(0.62, 0.44, 0.04, mat.white, 0.012));
  const art = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.32), M('#9ADBD3')); art.position.z = 0.022; pic.add(art);
  const hill = new THREE.Mesh(new THREE.CircleGeometry(0.16, 24, 0, Math.PI), M('#007C7C')); hill.position.set(-0.08, -0.16, 0.025); pic.add(hill);
  const sun = new THREE.Mesh(new THREE.CircleGeometry(0.05, 20), M('#FBFCFC')); sun.position.set(0.13, 0.06, 0.025); pic.add(sun);

  // ---------- Cama ----------
  const BED = { x0: -0.55, x1: 1.05, z0: -1.95, z1: 0.05, top: 0.56 };
  add(box(1.72, 1.2, 0.12, mat.teal, 0.05), 0.25, 0.62, -1.94);
  add(box(1.66, 0.26, 2.04, mat.frame, 0.05), 0.25, 0.17, -0.93);
  [[-0.5, -1.86], [1.0, -1.86], [-0.5, 0.0], [1.0, 0.0]].forEach(([x, z]) => add(box(0.07, 0.08, 0.07, mat.wood, 0.01), x, 0.04, z));
  add(box(1.58, 0.24, 1.96, mat.white, 0.07), 0.25, 0.42, -0.93);

  // Edredón: tela que pasa de arrugada a tendida.
  const DW = 2.2, DL = 1.72, SX = 44, SZ = 36;
  const dg = new THREE.PlaneGeometry(DW, DL, SX, SZ); dg.rotateX(-Math.PI / 2);
  const P = dg.attributes.position, N = P.count;
  const tidy = new Float32Array(N * 3), messy = new Float32Array(N * 3);
  const cx = 0.25, hw = 0.8, zHead = -1.22, zFoot = 0.05;
  const noise = (x, z) => Math.sin(x * 4.1 + z * 2.3) * 0.5 + Math.sin(x * 7.7 - z * 5.1) * 0.3 + Math.sin(z * 11 + x * 3) * 0.2;
  for (let i = 0; i < N; i++) {
    const u = P.getX(i), v = P.getZ(i);                     // u: -1.1..1.1, v: -0.86..0.86
    const x = cx + u, z = (zHead + zFoot) / 2 + v + 0.06;
    const ex = Math.max(0, Math.abs(x - cx) - hw), ez = Math.max(0, z - zFoot);
    const tx = ex > 0 ? cx + Math.sign(x - cx) * (hw + 0.025) : x;
    const tz = ez > 0 ? zFoot + 0.025 : z;
    let ty = BED.top - ex - ez;
    if (z < zHead + 0.18) ty += 0.035 * Math.max(0, 1 - (z - zHead) / 0.18); // doblez en la cabecera
    tidy.set([tx, Math.max(0.17, ty), tz], i * 3);
    // Arrugado: girado, recogido hacia la derecha, cayendo al piso por el costado.
    const a = 0.42, mx0 = (x - cx) * 0.78, mz0 = (z + 0.55) * 0.8;
    let mx = cx + 0.25 + mx0 * Math.cos(a) - mz0 * Math.sin(a), mz = -0.55 + mx0 * Math.sin(a) + mz0 * Math.cos(a);
    const n = noise(x * 1.3, z * 1.3);
    let my = BED.top + 0.05 + Math.max(0, n) * 0.22 + Math.abs(Math.sin(x * 3.3 + z * 1.7)) * 0.08;
    const over = Math.max(0, mx - 1.07);
    if (over > 0) { my = Math.max(0.045, my - over * 2.2); mx = 1.07 + over * 0.45; }
    mz += n * 0.05; mx += Math.sin(z * 6 + x) * 0.04;
    messy.set([mx, my, mz], i * 3);
  }
  const duvet = new THREE.Mesh(dg, mat.aqua); duvet.castShadow = duvet.receiveShadow = true; scene.add(duvet);

  // ---------- Objetos que se ordenan ----------
  // Cada uno: objeto, posición y giro desordenados, posición y giro ordenados, y su ventana del recorrido [inicio, fin].
  const movers = [];
  const mover = (obj, from, to, w) => { scene.add(obj); movers.push({ obj, from, to, w }); return obj; };
  const pil = () => box(0.66, 0.14, 0.4, mat.white, 0.07);
  mover(pil(), { p: [1.55, 0.08, -0.05], r: [0.05, 0.9, 0.1] }, { p: [-0.12, 0.66, -1.66], r: [-0.32, 0, 0] }, [0.1, 0.34]);
  mover(pil(), { p: [0.45, 0.66, -1.0], r: [0.25, 1.1, 0.35] }, { p: [0.62, 0.66, -1.66], r: [-0.32, 0, 0] }, [0.08, 0.3]);
  // Velador, lámpara y taza
  add(box(0.46, 0.5, 0.42, mat.wood, 0.04), -1.0, 0.25, -1.7);
  const lamp = new THREE.Group();
  const lb = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.03, 24), mat.dark); lb.position.y = 0.015; lb.castShadow = true; lamp.add(lb);
  const ls = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 10), mat.dark); ls.position.y = 0.19; ls.castShadow = true; lamp.add(ls);
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.18, 28, 1, true), mat.shade); sh.position.y = 0.4; sh.castShadow = true; lamp.add(sh);
  const bulb = new THREE.PointLight('#FFE2B0', 0, 2.2, 1.6); bulb.position.y = 0.36; lamp.add(bulb);
  mover(lamp, { p: [-1.1, 0.5, -1.72], r: [0, 0, 0.95] }, { p: [-1.08, 0.5, -1.74], r: [0, 0, 0] }, [0.6, 0.72]);
  const mug = new THREE.Group();
  const mb = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.1, 20), mat.white); mb.castShadow = true; mug.add(mb);
  const mh = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.009, 8, 16), mat.white); mh.position.x = 0.05; mug.add(mh);
  mover(mug, { p: [0.15, 0.05, 1.15], r: [Math.PI / 2, 0.6, 0] }, { p: [-0.86, 0.55, -1.6], r: [0, -0.5, 0] }, [0.64, 0.78]);
  // Libros: del piso a la repisa
  [[mat.book1, 0.28, [-0.65, 0.03, 0.9], [0, 0.4, Math.PI / 2], 1.18], [mat.book2, 0.24, [0.95, 0.03, 1.25], [0, -0.7, Math.PI / 2], 1.25], [mat.book3, 0.3, [-1.35, 0.03, 0.4], [0, 1.2, Math.PI / 2], 1.31], [mat.book4, 0.22, [0.55, 0.03, 0.75], [0, 2.1, Math.PI / 2], 1.37]]
    .forEach(([m, h, fp, fr, tx], i) => mover(box(0.05, h, 0.2, m, 0.01), { p: fp, r: fr }, { p: [tx, 1.445 + h / 2, -1.9], r: [0, 0, 0] }, [0.58 + i * 0.03, 0.74 + i * 0.03]));
  // Zapatos
  const shoe = () => box(0.11, 0.08, 0.27, mat.dark, 0.04);
  mover(shoe(), { p: [-0.9, 0.04, 1.3], r: [0, 0.9, 0] }, { p: [-0.32, 0.04, 0.45], r: [0, 0, 0] }, [0.66, 0.84]);
  mover(shoe(), { p: [0.95, 0.06, 0.55], r: [0, -2.2, 1.4] }, { p: [-0.17, 0.04, 0.45], r: [0, 0, 0] }, [0.68, 0.86]);
  // Cesto de ropa
  const bk = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.23, 0.42, 32, 1, true), mat.basket); bk.material.side = THREE.DoubleSide; bk.castShadow = bk.receiveShadow = true; add(bk, 1.6, 0.23, 0.95);
  const bkb = new THREE.Mesh(new THREE.CircleGeometry(0.23, 32), mat.basket); bkb.rotation.x = -Math.PI / 2; add(bkb, 1.6, 0.03, 0.95);
  // Ropa: piezas de tela que se recogen y entran al cesto
  const clothes = [];
  [['#007C7C', [-0.6, 0.035, 1.2], 0.5, [1.58, 0.36, 0.93]], ['#3E4A52', [0.9, 0.035, 0.95], -0.8, [1.62, 0.39, 0.97]], ['#E6D3B5', [0.2, 0.6, -0.6], 1.4, [1.6, 0.42, 0.95]]]
    .forEach(([c, fp, fr, tp], i) => {
      const g = new THREE.PlaneGeometry(0.55, 0.45, 14, 12); g.rotateX(-Math.PI / 2);
      const base = g.attributes.position.array.slice();
      const m = new THREE.Mesh(g, M(c, { roughness: 1, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true;
      mover(m, { p: fp, r: [0, fr, 0], s: 1 }, { p: tp, r: [0, 0.3 * i, 0], s: 0.42 }, [0.36 + i * 0.04, 0.56 + i * 0.03]);
      clothes.push({ g, base, seed: i * 1.7 });
    });
  // Alfombra
  const rug = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.012, 1.15), mat.rug); rug.receiveShadow = true;
  mover(rug, { p: [0.05, 0.046, 0.7], r: [0, 0.32, 0] }, { p: [0.25, 0.046, 0.72], r: [0, 0, 0] }, [0.7, 0.88]);
  // Planta
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.34, 28), mat.white); pot.castShadow = true; add(pot, -1.6, 0.21, 1.5);
  for (let i = 0; i < 9; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), mat.leaf); l.scale.set(0.55, 1.5, 0.3); const a = i / 9 * Math.PI * 2; l.position.set(-1.6 + Math.cos(a) * 0.08, 0.55 + (i % 3) * 0.06, 1.5 + Math.sin(a) * 0.08); l.rotation.set(Math.sin(a) * 0.5, a, Math.cos(a) * 0.5); l.castShadow = true; scene.add(l); }
  // Polvo
  const dust = [];
  for (let i = 0; i < 22; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.012 + (i % 3) * 0.006, 8, 6), mat.dust); d.position.set(-1.6 + ((i * 0.618) % 1) * 3.4, 0.05, -0.3 + ((i * 0.377) % 1) * 2.1); scene.add(d); dust.push(d); }

  // ---------- Luz ----------
  scene.add(new THREE.HemisphereLight('#F4FBFB', '#B9A88E', 0.55));
  const sunL = new THREE.DirectionalLight('#FFF1DC', 2.6);
  sunL.position.set(-5, 5.5, 1.2); sunL.target.position.set(0.3, 0, -0.4); scene.add(sunL.target);
  sunL.castShadow = true; sunL.shadow.mapSize.set(1024, 1024);
  Object.assign(sunL.shadow.camera, { left: -3.2, right: 3.2, top: 3.2, bottom: -3.2, near: 1, far: 14 }); sunL.shadow.bias = -0.0004; sunL.shadow.normalBias = 0.02; sunL.shadow.radius = 4;
  scene.add(sunL);
  const fill = new THREE.DirectionalLight('#DDEFF2', 0.35); fill.position.set(4, 3, 5); scene.add(fill);

  // ---------- Animación ----------
  const ease = t => t * t * (3 - 2 * t);
  const win01 = (p, a, b) => ease(Math.min(1, Math.max(0, (p - a) / (b - a))));
  const lerp = (a, b, t) => a + (b - a) * t;
  const tmpE = new THREE.Euler(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  function apply(p) {
    const k = win01(p, 0.06, 0.36);
    const arr = P.array;
    for (let i = 0; i < N * 3; i++) arr[i] = lerp(messy[i], tidy[i], k);
    P.needsUpdate = true; dg.computeVertexNormals();
    for (const m of movers) {
      const t = win01(p, m.w[0], m.w[1]);
      // Arco: los objetos se levantan un poco al moverse, como si alguien los recogiera.
      const lift = Math.sin(t * Math.PI) * 0.35 * (m.from.p[1] < 0.2 && m.to.p[1] > 0.3 ? 1 : 0.4);
      m.obj.position.set(lerp(m.from.p[0], m.to.p[0], t), lerp(m.from.p[1], m.to.p[1], t) + lift, lerp(m.from.p[2], m.to.p[2], t));
      qa.setFromEuler(tmpE.set(...m.from.r)); qb.setFromEuler(tmpE.set(...m.to.r)); m.obj.quaternion.slerpQuaternions(qa, qb, t);
      const s = lerp(m.from.s ?? 1, m.to.s ?? 1, t); m.obj.scale.setScalar(s);
    }
    clothes.forEach((c, i) => {
      const t = win01(p, 0.36 + i * 0.04, 0.56 + i * 0.03), a = c.g.attributes.position.array;
      for (let j = 0; j < a.length; j += 3) { const x = c.base[j], z = c.base[j + 2]; a[j] = x; a[j + 2] = z; a[j + 1] = (1 - t) * (Math.abs(Math.sin(x * 9 + c.seed) * Math.cos(z * 8 - c.seed)) * 0.08) + t * 0.01 * Math.sin(x * 4); }
      c.g.attributes.position.needsUpdate = true; c.g.computeVertexNormals();
    });
    const dk = win01(p, 0.78, 0.92);
    dust.forEach(d => { d.material.opacity = 1 - dk; d.visible = dk < 0.99; });
    const lk = win01(p, 0.85, 1);
    mat.shade.emissiveIntensity = lk * 0.9; bulb.intensity = lk * 1.4;
    sunL.intensity = 2.3 + p * 0.9; mat.sky.color.set('#CFEFEA').lerp(new THREE.Color('#F2FBF9'), p);
    // Cámara: un giro lento y un acercamiento leve.
    const ang = lerp(0.66, 0.84, p), dist = mobile ? lerp(7.6, 7.1, p) : lerp(8.0, 7.5, p);
    camera.position.set(Math.sin(ang) * dist, lerp(4.3, 3.9, p), Math.cos(ang) * dist);
    camera.lookAt(target);
  }

  // ---------- Bucle: suaviza el avance y dibuja solo cuando hace falta ----------
  let goal = 0, cur = -1, visible = true, last = performance.now(), raf = 0;
  let dead = false;
  function size() {
    if (dead) return;
    const w = holder.clientWidth, h = holder.clientHeight; if (!w || !h) return;
    // Tope de píxeles para no exigir de más a la tarjeta gráfica en pantallas grandes.
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(1400000 / (w * h))));
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); cur = -1; kick();
  }
  function frame(now) {
    raf = 0; if (dead) return; const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const next = cur < 0 ? goal : cur + (goal - cur) * (1 - Math.exp(-dt * 7));
    const moving = Math.abs(goal - next) > 0.0004;
    if (cur < 0 || Math.abs(next - cur) > 0.00005) { cur = moving ? next : goal; apply(cur); renderer.render(scene, camera); }
    if (moving && visible) kick();
  }
  function kick() { if (!raf && !dead && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  addEventListener('hogui:scene', e => { goal = e.detail; kick(); });
  new ResizeObserver(size).observe(holder);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) kick(); }).observe(holder);
  // Si el navegador corta la tarjeta gráfica, se apaga la escena y vuelve la ilustración.
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); dead = true; holder.classList.remove('is3d'); canvas.remove(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
  // Si un cuadro tarda demasiado de forma sostenida, el equipo va justo: volvemos a la versión liviana.
  let slow = 0, t0 = 0;
  const _render = renderer.render.bind(renderer);
  renderer.render = (sc, cam) => { t0 = performance.now(); _render(sc, cam); const d = performance.now() - t0; slow = d > 45 ? slow + 1 : Math.max(0, slow - 1); if (slow > 6 && !dead) { dead = true; holder.classList.remove('is3d'); setTimeout(() => { renderer.dispose(); renderer.forceContextLoss(); canvas.remove(); }, 650); } };
  size();
  holder.classList.add('is3d');
  return { renderer };
}
