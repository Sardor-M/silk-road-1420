/**
 * Films our own 3D models from the side, with the sun behind them, into the small picture strips of the opening.
 *   node tools/opening/film.mjs        writes public/opening/{camels,walker,city}.webp (needs the dev server)
 * camels.webp: 12 x 4 frames of 320 x 262, 24 steps of one stride: first the ridden camel, then the one with bales. walker.webp: 12 x 2 frames of 116 x 164.
 */
import { openBrowser, SITE } from '../browser.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
const browser = await openBrowser({ defaultViewport: { width: 640, height: 360 } });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 400)));
page.on('console', (m) => {
  if (m.type() === 'error') console.log('[error]', m.text().slice(0, 400));
});
await page.goto(`${SITE}/?place=tashkent&only=camel&hud=0&quality=low&cam=0,5,20,0,1,0`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready', { timeout: 90000 });
const files = await page.evaluate(async () => {
  const { ctx, renderer, THREE } = __app,
    here = (p) => import(/* @vite-ignore */ `/src/${p}`);
  renderer.setAnimationLoop(null);
  const [{ mergeHerd }, { Walker }, { Passenger }, { Reins }, M, { buildStrips }] = await Promise.all(
    ['herd', 'walker', 'passenger', 'reins', 'materials', 'strips'].map((n) => here(`actors/camel/${n}.js`)),
  );
  const scene = new THREE.Scene(),
    OVER = 2;
  const sun = new THREE.DirectionalLight(new THREE.Color(1, 0.66, 0.36), 7.5);
  sun.position.set(-6, 4.2, 2.2);
  scene.add(sun, sun.target);
  const front = new THREE.DirectionalLight(new THREE.Color(1, 0.72, 0.5), 0.55);
  front.position.set(6, 3, 5);
  scene.add(front, front.target);
  scene.add(new THREE.HemisphereLight(new THREE.Color(0.42, 0.52, 0.9), new THREE.Color(0.5, 0.34, 0.24), 1.15));
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 900);
  const curve = (x) => {
    x = Math.max(0, x) * 0.95;
    const y = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
    return Math.min(1, y);
  };
  const srgb = (x) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
  /** Draws the scene seen from +x: z runs to the left. box: { z0, z1, y0, y1 } in metres. */
  async function shoot(w, h, box, dist = 60) {
    const W = w * OVER,
      H = h * OVER,
      target = new THREE.RenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
    const cz = (box.z0 + box.z1) / 2,
      cy = (box.y0 + box.y1) / 2;
    camera.left = -(box.z1 - box.z0) / 2;
    camera.right = -camera.left;
    camera.top = (box.y1 - box.y0) / 2;
    camera.bottom = -camera.top;
    camera.position.set(dist, cy, cz);
    camera.lookAt(0, cy, cz);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(target);
    (await renderer.renderAsync?.(scene, camera)) ?? renderer.render(scene, camera);
    const raw = await renderer.readRenderTargetPixelsAsync(target, 0, 0, W, H);
    renderer.setRenderTarget(null);
    const stride = raw.length / H,
      img = new ImageData(w, h),
      half = raw instanceof Uint16Array ? THREE.DataUtils.fromHalfFloat : (v) => v;
    let odd = 0;
    for (const v of raw) if (Number.isNaN(half(v)) || half(v) > 1e3) odd++;
    if (odd) console.error('broken pixels', odd, W, H);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const s = [0, 0, 0, 0];
        for (let j = 0; j < OVER; j++)
          for (let i = 0; i < OVER; i++) {
            const o = (y * OVER + j) * stride + (x * OVER + i) * 4,
              a = Math.min(1, half(raw[o + 3]));
            for (let k = 0; k < 3; k++) s[k] += curve(half(raw[o + k]) / (a || 1)) * a;
            s[3] += a;
          }
        const o = (y * w + x) * 4;
        for (let k = 0; k < 3; k++) img.data[o + k] = 255 * srgb(s[3] ? s[k] / s[3] : 0);
        img.data[o + 3] = (255 * s[3]) / OVER ** 2;
      }
    target.dispose();
    return img;
  }
  const sheet = (w, h) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  };
  const save = async (c, q) => {
    const b = await new Promise((r) => c.toBlob(r, 'image/webp', q));
    return { bytes: Array.from(new Uint8Array(await b.arrayBuffer())) };
  };
  const out = {};

  // camels
  const tex = await M.loadTextures(ctx.assets),
    source = (await ctx.assets.gltf('models/camel-herd.glb')).scene,
    locks = source.getObjectByName('locks');
  if (!locks.geometry.userData.strips) {
    try {
      locks.geometry = buildStrips(locks.geometry);
    } catch {
      /* already done by the caravan */
    }
  }
  const materials = {
    body: M.paintedMaterial(tex.skin, { varied: true }),
    locks: M.locksMaterial(tex.locks),
    gear: M.paintedMaterial(tex.tack, { varied: true, side: THREE.DoubleSide }),
    people: M.paintedMaterial(tex.rider, { varied: true }),
  };
  const FW = 320,
    FH = 262,
    N = 24,
    camels = sheet(FW * 12, FH * 4),
    g = camels.getContext('2d');
  const kinds = [
    { size: 1, coat: [0.72, 0.6, 0.52], gear: ['halter', 'cloth', 'seat'], rider: true },
    { size: 1, coat: [1, 1, 1], gear: ['halter', 'cloth', 'bales'] },
  ];
  for (const [row, kind] of kinds.entries()) {
    const herd = mergeHerd(source, [kind], materials);
    scene.add(herd.object);
    herd.surround(new THREE.Vector3(), 1e4);
    const w = new Walker(herd.roots[0], { heightAt: () => 0, size: 1, calm: 1e6 });
    w.moods.yaw = 0;
    let driver = null,
      reins = null;
    if (kind.rider) {
      const seat = new THREE.Object3D();
      driver = new Passenger(w, seat);
      driver.view = 'behind';
      driver.k = 1;
      reins = new Reins(w.sk);
      herd.roots[0].add(reins.mesh);
    }
    const state = { position: new THREE.Vector3(0, 0, 0), heading: 0, speed: 1.15, turn: 0 },
      dt = 1 / 240;
    const step = () => {
      state.position.z += state.speed * dt;
      w.update(state, dt);
      driver?.update(dt, 0);
      reins?.update(1, 0);
    };
    for (let i = 0; i < 240 * 14; i++) step();
    while (w.feet.phase % 1 > 0.01) step();
    for (let f = 0; f < N; f++) {
      const start = Math.floor(w.feet.phase),
        goal = f / N;
      while (w.feet.phase % 1 < goal && Math.floor(w.feet.phase) === start) step();
      herd.object.updateMatrixWorld(true);
      const z = state.position.z,
        img = await shoot(FW, FH, { z0: z - 1.95, z1: z + 2.25, y0: -0.06, y1: 3.376 });
      g.putImageData(img, (f % 12) * FW, (row * 2 + Math.floor(f / 12)) * FH);
    }
    scene.remove(herd.object);
  }
  out.camels = await save(camels, 0.5);

  // the man who walks in front
  const [{ loadLibrary, loadStack }, { createCrowd }, { stage }] = await Promise.all(
    ['library', 'crowd', 'stage'].map((n) => here(`actors/people/${n}.js`)),
  );
  const [library, cloth, faces] = await Promise.all([loadLibrary(), loadStack('cloth'), loadStack('faces')]);
  const [man] = stage('clip:walk_staff', library, new URLSearchParams('outfit=chapan&seed=5'));
  const { dress, dice } = await here('actors/people/looks.js');
  Object.assign(man, dress('merchant', dice(11), { main: 'madder', hat: 'turban', beard: 'full', wealth: 0.3, props: ['staff'] }), {
    x: 0,
    y: 0,
    z: 0,
    heading: 0,
  });
  const crowd = createCrowd({ library, cloth, faces, people: [man] });
  scene.add(crowd.object);
  crowd.object.traverse((o) => {
    o.frustumCulled = false;
  });
  const eye = new THREE.PerspectiveCamera(58, 1, 0.1, 50);
  eye.position.set(3, 1, 0);
  eye.lookAt(0, 1, 0);
  eye.updateMatrixWorld();
  const PW = 116,
    PH = 164,
    walker = sheet(PW * 12, PH * 2),
    wg = walker.getContext('2d');
  crowd.object.traverse((o) => {
    if (o.material?.isMeshBasicNodeMaterial) o.visible = false;
  }); // the shadow casters
  crowd.play(man, 'walk_staff', 0);
  man.fade = 1;
  for (let f = 0; f < N; f++) {
    man.phase = f / N;
    man.travelled = 0;
    for (let i = 0; i < 2; i++) crowd.update(0, 0, eye, { lamps: 0, sky: new THREE.Color(0.1, 0.13, 0.22) });
    wg.putImageData(await shoot(PW, PH, { z0: -0.7, z1: 0.7, y0: -0.03, y1: 1.95 }, 6), (f % 12) * PW, Math.floor(f / 12) * PH);
  }
  scene.remove(crowd.object);
  out.walker = await save(walker, 0.7);

  // the city, as it stands on the horizon of the gorge
  const { createCity } = await here('places/pass/world/city.js'),
    { CITY, FLOOR } = await here('places/pass/world/fields.js');
  const city = createCity({ apply() {}, fade: () => null });
  city.position.set(-CITY.x, -FLOOR - 5, -CITY.z);
  city.frustumCulled = false;
  const turn = new THREE.Group();
  turn.rotation.y = Math.PI / 2;
  turn.add(city);
  scene.add(turn);
  sun.position.set(-3, 3.4, 5);
  front.intensity = 0.9;
  const CW = 1200,
    CH = 372,
    picture = sheet(CW, CH);
  picture.getContext('2d').putImageData(await shoot(CW, CH, { z0: -165, z1: 165, y0: -4, y1: 98.3 }, 400), 0, 0);
  out.city = await save(picture, 0.72);
  return out;
});
mkdirSync('public/opening', { recursive: true });
for (const n of ['camels', 'walker', 'city']) {
  writeFileSync(`public/opening/${n}.webp`, Buffer.from(files[n].bytes));
  console.log(n, (files[n].bytes.length / 1024).toFixed(0), 'KB');
}
await browser.close();
