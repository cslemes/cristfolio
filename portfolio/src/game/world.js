import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createShapeBatches, createShadowGeometry, createShadowMaterial } from './model-parts.js';
import { createWorldTexture } from './world-textures.js';
import { buildForest } from './forest.js';
import { buildIsland, createStarfield } from './island.js';
import { createParkLife } from './park-life.js';
import { createPizzaCart } from './pizza-cart.js';
import { createRemoteCar } from './remote-car.js';
import { projects } from '../data/portfolio.js';
import { bounds, colliders as benchColliders, guideTarget, scanObjects, spawn, targets as layoutTargets } from './layout.js';

const labs = [
  { id: 'rag', name: 'Conhecimento conectado', accent: 0x76e6da, shade: 0x457c75 },
  { id: 'vision', name: 'Além do que se vê', accent: 0xd1a7ec, shade: 0x796789 },
  { id: 'rl', name: 'Aprender a decidir', accent: 0xf1ca77, shade: 0x90805a },
  { id: 'carla', name: 'Percepção em movimento', accent: 0xf5a18c, shade: 0x967969 },
  { id: 'quantum', name: projects.quantum.title, accent: 0x8bb4ff, shade: 0x52698a },
  { id: 'words', name: projects.words.title, accent: 0xffda85, shade: 0x88784d },
];

// Give each crown an uneven edge and a shaded underside. The same lobes are
// reused at different angles so the tree line doesn't repeat a sphere pattern.
function createCanopyGeometry() {
  const geometry = new THREE.SphereGeometry(.5, 14, 10);
  const vertices = geometry.attributes.position;
  const colors = [];
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i), y = vertices.getY(i), z = vertices.getZ(i);
    const ripple = Math.sin(23 * x + 6 * y) * Math.cos(18 * z - 9 * y);
    const scale = 1 + .105 * ripple + .052 * Math.sin(31 * (x + z) + y);
    vertices.setXYZ(i, x * scale, y * scale, z * scale);
    const value = .74 + y * .64 + ripple * .12;
    colors.push(value, value, value);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function createBuilder(group) {
  const geometries = {
    box: new THREE.BoxGeometry(),
    rounded: new RoundedBoxGeometry(1, 1, 1, 2, .32),
    paver: new RoundedBoxGeometry(1, 1, 1, 1, .145),
    oval: new THREE.SphereGeometry(.5, 12, 8),
    arch: new THREE.TorusGeometry(.5, .044, 10, 32, Math.PI),
    disc: new THREE.CylinderGeometry(.5, .5, 1, 48),
    trunk: new THREE.CylinderGeometry(.32, .5, 1, 7),
    cylinder: new THREE.CylinderGeometry(.5, .5, 1, 12),
    hex: new THREE.CylinderGeometry(.5, .5, 1, 6),
    diamond: new THREE.OctahedronGeometry(.5),
    leaf: new THREE.IcosahedronGeometry(.5, 0),
    canopy: createCanopyGeometry(),
    islandTop: new THREE.CylinderGeometry(1, 1, 1, 8),
    islandShoulder: new THREE.CylinderGeometry(1, 28 / 29, 1, 8),
    islandBody: new THREE.CylinderGeometry(1, 24 / 28, 1, 8),
    islandTip: new THREE.CylinderGeometry(1, 7 / 24, 1, 8),
    blade: new THREE.ConeGeometry(.5, 1, 3),
    shadow: createShadowGeometry(),
    ring: new THREE.TorusGeometry(.5, .04, 5, 28),
    slimRing: new THREE.TorusGeometry(.5, .002, 5, 48),
  };
  const materials = new Set();
  const textures = new Set();
  const batches = createShapeBatches(group, geometries);
  const { shape } = batches;
  const shadow = createShadowMaterial();
  materials.add(shadow);
  let disposed = false;

  function material(color, luminous = false, map = null) {
    const result = luminous
      ? new THREE.MeshBasicMaterial({ color })
      : new THREE.MeshStandardMaterial({ color, map, roughness: map ? .93 : .56 });
    if (map) textures.add(map);
    materials.add(result);
    return result;
  }

  function sign(name, accent, x, z, size = 1, height = 3.46, parent = group) {
    if (typeof document === 'undefined') return;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const font = '600 51px system-ui, sans-serif';
    ctx.font = font;
    canvas.width = Math.ceil(ctx.measureText(name).width) + 76;
    canvas.height = 112;
    ctx.beginPath();
    ctx.roundRect(3, 3, canvas.width - 6, 106, 50);
    ctx.fillStyle = '#0b1426';
    ctx.fill();
    ctx.strokeStyle = '#' + accent.toString(16).padStart(6, '0');
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = '#effaff';
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, canvas.width / 2, 54);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    textures.add(map);
    const label = new THREE.SpriteMaterial({ map, depthWrite: false, toneMapped: false });
    materials.add(label);
    const sprite = new THREE.Sprite(label);
    sprite.position.set(x, height, z);
    sprite.userData.width = .83 * canvas.width / canvas.height;
    sprite.scale.set(sprite.userData.width * size, .83 * size, 1);
    sprite.userData.signSize = size;
    parent.add(sprite);
    return sprite;
  }

  return {
    shape,
    shadow: (x, y, z, width, depth, parent) =>
      shape('shadow', shadow, [width, depth, 1], [x, y, z], [-Math.PI / 2, 0, 0], parent),
    box: (material, size, position, rotation) => shape('box', material, size, position, rotation),
    material,
    sign,
    finish: batches.finish,
    dispose() {
      if (disposed) return;
      disposed = true;
      batches.dispose();
      materials.forEach(material => material.dispose());
      textures.forEach(texture => texture.dispose());
    },
  };
}

function buildLab(builder, palette, lab, bench) {
  const { box, shape, material, sign } = builder;
  const { pavement, inset, road, marking, black, shell, clearBlue, pink, orange } = palette;
  const { x, z } = bench;
  const accent = material(lab.accent, true);
  const shade = material(lab.shade);
  const b = (m, size, [dx, y, dz], rotation) => box(m, size, [x + dx, y, z + dz], rotation);
  const s = (geometry, m, size, [dx, y, dz], rotation) => shape(geometry, m, size, [x + dx, y, z + dz], rotation);

  // Flush deck markings extend beyond the bench. Its pillars and worktop fit its collider.
  s('disc', shade, [6.84, .018, 6.84], [0, .005, 0]);
  s('disc', pavement, [6.62, .015, 6.62], [0, .016, 0]);
  s('disc', inset, [6.14, .014, 6.14], [0, .025, 0]);
  builder.shadow(x, .038, z, 4.8, 3.3);
  for (const side of [-1, 1]) {
    s('cylinder', road, [.32, 1.46, .32], [side * 1.32, .78, -.75]);
    s('cylinder', shell, [.38, .68, .38], [side * 1.32, 1.05, -.75]);
    s('cylinder', accent, [.37, .12, .37], [side * 1.32, 1.44, -.75]);
    s('oval', accent, [.26, .09, .26], [side * 2.56, .05, 0]);
  }
  s('arch', shell, [2.64, 2.64, 3], [0, 1.5, -.75]);
  s('arch', accent, [2.4, 2.4, 1.4], [0, 1.5, -.67]);
  s('disc', road, [2.89, .55, 1.85], [0, .32, .06]);
  s('disc', shade, [2.97, .23, 1.96], [0, .48, .02]);
  s('disc', accent, [2.99, .077, 1.96], [0, .593, .02]);
  s('disc', black, [3, .1, 1.96], [0, .675, .02]);
  sign(lab.name, lab.accent, x, z + .13);

  if (lab.id === 'rag') {
    s('hex', shade, [.95, .18, .95], [0, .81, 0]);
    s('diamond', accent, [.76, 1.04, .76], [0, 1.41, 0], [.12, .4, .16]);
    s('ring', marking, [1.1, 1.1, .45], [0, 1.2, 0], [Math.PI / 2.8, 0, 0]);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        b(i === 1 ? shade : shell, [.52, .048, .62], [side * .95, .755 + i * .055, .11], [0, side * i * -.13, 0]);
      }
      b(accent, [.35, .009, .035], [side * .95, .897, .16]);
    }
  }

  if (lab.id === 'vision') {
    for (const side of [-1, 1]) {
      b(shade, [.2, 1, .32], [side * .91, 1.18, -.02]);
      b(accent, [.04, .93, .042], [side * .799, 1.18, .082]);
    }
    s('rounded', shade, [2.02, .28, .42], [0, 1.68, -.01]);
    s('oval', black, [.63, .61, .4], [0, 1.66, .13]);
    s('ring', accent, [.4, .4, .45], [0, 1.66, .327]);
    s('oval', clearBlue, [.22, .22, .09], [0, 1.66, .32]);
    s('hex', shell, [.74, .11, .74], [0, .79, .12]);
    s('diamond', pink, [.37, .47, .37], [0, 1.03, .12], [0, .8, .2]);
    b(accent, [1.4, .02, .03], [0, .74, .46]);
  }

  if (lab.id === 'rl') {
    s('hex', shade, [1.65, .1, 1.65], [0, .77, .02]);
    s('hex', inset, [1.49, .035, 1.49], [0, .834, .02]);
    s('ring', accent, [1.42, 1.42, .18], [0, .862, .02], [Math.PI / 2, 0, 0]);
    for (const side of [-1, 1]) {
      b(shade, [.33, .3, .5], [side * 1.12, .875, -.1]);
      b(accent, [.1, .04, .05], [side * 1.12, 1.04, -.1]);
      b(shell, [.16, .31, .2], [side * .32, 1.18, .02], [0, 0, side * .33]);
      b(black, [.19, .16, .33], [side * .17, .96, .02]);
    }
    s('oval', shell, [.54, .42, .43], [0, 1.17, .02]);
    s('rounded', shell, [.62, .45, .49], [0, 1.55, .02]);
    s('rounded', black, [.53, .29, .17], [0, 1.56, .223]);
    for (const side of [-1, 1]) s('oval', accent, [.075, .11, .05], [side * .105, 1.57, .31]);
  }

  if (lab.id === 'carla') {
    b(road, [2.7, .054, 1.37], [0, .756, .05]);
    for (const side of [-1, 1]) {
      b(accent, [2.56, .025, .034], [0, .795, side * .62 + .05]);
      b(shade, [.095, .29, .095], [side * 1.24, .94, -.5]);
      b(accent, [.14, .06, .14], [side * 1.24, 1.11, -.5]);
    }
    for (const dx of [-1.05, -.68, -.31, .06, .43, .8, 1.17]) {
      b(marking, [.18, .025, .028], [dx, .795, .092]);
    }
    buildVehicle(builder, palette, [x + .16, .79, z + .34], .67, orange);
    s('hex', clearBlue, [.93, .04, .93], [-.67, .825, -.18]);
  }
  if (lab.id === 'quantum') {
    s('disc', shade, [1.21, .15, 1.21], [0, .8, 0]);
    for (const tilt of [-1.05, 0, 1.05]) {
      s('ring', accent, [1.76, .75, .56], [0, 1.58, 0], [.28, 0, tilt]);
      s('oval', shell, [.19, .19, .19], [.88 * Math.cos(tilt), 1.58 + .85 * Math.sin(tilt), .24 * Math.sin(tilt)]);
    }
    s('oval', clearBlue, [.43, .43, .43], [0, 1.58, 0]);
  }
  if (lab.id === 'words') {
    const letters = ['111101111101101', '110101110101110', '111100100100111'];
    for (const [i, dx] of [-.83, 0, .83].entries()) {
      const y = i === 1 ? 1.39 : 1.14;
      s('cylinder', i === 1 ? accent : shell, [.84, .29, .84], [dx, y, .04], [Math.PI / 2, 0, 0]);
      for (let j = 0; j < 15; j++) {
        if (letters[i][j] === '1') b(black, [.107, .096, .034], [dx + (j % 3 - 1) * .105, y + (2 - Math.floor(j / 3)) * .094, .194]);
      }
    }
  }
}

function buildVehicle(builder, palette, origin, scale, color, parent) {
  const { shape } = builder;
  const { black, clearBlue, shell, pink } = palette;
  const position = offset => origin.map((value, i) => value + offset[i] * scale);
  const scaleSize = size => size.map(value => value * scale);
  const part = (kind, material, size, offset, rotation) =>
    shape(kind, material, scaleSize(size), position(offset), rotation, parent);
  builder.shadow(origin[0], origin[1] + .015, origin[2], 1.84 * scale, 1.15 * scale, parent);
  part('rounded', black, [1.25, .19, .63], [0, .165, 0]);
  part('rounded', color, [1.32, .29, .69], [0, .28, 0]);
  part('oval', black, [.97, .52, .607], [-.07, .341, 0]);
  part('oval', color, [.58, .12, .48], [-.11, .558, 0]);
  for (const side of [-1, 1]) {
    part('oval', clearBlue, [.59, .177, .079], [-.083, .463, side * .252]);
    part('rounded', color, [.048, .22, .05], [-.105, .46, side * .272]);
    for (const end of [-1, 1]) {
      const axle = [Math.PI / 2, 0, 0];
      part('cylinder', black, [.332, .136, .332], [end * .42, .166, side * .322], axle);
      part('cylinder', shell, [.18, .025, .18], [end * .42, .166, side * .387], axle);
      part('oval', end > 0 ? shell : pink, [.077, .09, .157], [end * .621, .316, side * .18]);
    }
  }
}

function buildScanDisplays(builder, palette) {
  const { box, shape } = builder;
  const { road, shade, marking, cyan, shell, orange, soil, green, mint, pink } = palette;
  return new Map(scanObjects.filter(({ id }) => id !== 'pizza' && id !== 'vehicle').map(({ id, x, z }) => {
    const direction = id === 'crate' ? -1 : Math.sign(x);
    const displayX = x + direction * 1.38;
    const b = (material, size, [dx, y, dz], rotation) => box(material, size, [displayX + dx, y, z + dz], rotation);
    const s = (geometry, material, size, [dx, y, dz], rotation) => shape(geometry, material, size, [displayX + dx, y, z + dz], rotation);

    shape('disc', road, [.94, .013, .94], [x, .05, z]);
    box(marking, [.14, .009, .045], [x, .063, z - .29]);
    box(cyan, [.14, .009, .045], [x, .063, z + .29]);
    builder.shadow(displayX, .037, z, 2.32, 1.92);
    s('disc', road, [1.37, .21, 1.18], [0, .11, 0]);
    s('disc', shade, [1.31, .07, 1.12], [0, .25, 0]);
    s('disc', marking, [1.35, .025, 1.16], [0, .209, 0]);

    if (id === 'plant') {
      s('oval', shell, [.72, .62, .72], [0, .516, 0]);
      s('cylinder', shell, [.71, .105, .71], [0, .72, 0]);
      s('cylinder', soil, [.62, .045, .62], [0, .759, 0]);
      s('cylinder', green, [.059, .75, .059], [0, 1.13, 0]);
      for (let i = 0; i < 8; i++) {
        const a = i * 2.4;
        s('oval', i % 2 ? green : mint, [.55, .102, .26],
          [.21 * Math.cos(a), 1 + .078 * i, -.21 * Math.sin(a)], [0, a, .41 + .07 * i]);
      }
      s('oval', pink, [.19, .23, .19], [0, 1.62, 0]);
    }

    if (id === 'antenna') {
      s('disc', shell, [.62, .16, .62], [0, .37, 0]);
      s('cylinder', shade, [.125, .84, .125], [0, .85, 0]);
      s('oval', shell, [.95, .95, .29], [0, 1.28, 0], [-.82, 0, -.29]);
      s('ring', cyan, [.85, .85, .52], [0, 1.35, .07], [-.82, 0, -.29]);
      s('cylinder', shade, [.044, .42, .044], [0, 1.46, .17], [.75, 0, 0]);
      s('oval', cyan, [.15, .15, .15], [0, 1.64, .34]);
    }

    if (id === 'crate') {
      s('paver', soil, [.85, .72, .78], [0, .645, 0]);
      for (const y of [.33, .97]) b(orange, [.9, .07, .84], [0, y, 0]);
      for (const side of [-1, 1]) {
        b(shade, [.077, .68, .84], [side * .416, .65, 0]);
      }
      b(orange, [.075, .73, .021], [0, .66, .409], [0, 0, -Math.PI / 4]);
      b(marking, [.17, .095, .028], [.24, .8, .423]);
    }

    return [id, { minX: displayX - .69, maxX: displayX + .69, minZ: z - .61, maxZ: z + .61 }];
  }));
}

function buildGuide(builder, palette, x, z) {
  const { road, shell, orange, black, cyan } = palette;
  const part = (kind, material, size, y, dz = 0, dx = 0, rotation) =>
    builder.shape(kind, material, size, [x + dx, y, z + dz], rotation);
  builder.shadow(x, .076, z, 2.35, 1.69);
  part('disc', road, [1.5, .19, 1.25], .1);
  part('disc', cyan, [1.44, .043, 1.2], .19);
  part('oval', orange, [.9, .89, .67], 1.08);
  part('oval', black, [.35, .35, .1], 1.09, .33);
  part('rounded', cyan, [.058, .136, .035], 1.055, .39);
  part('oval', cyan, [.073, .073, .04], 1.185, .38);
  part('cylinder', road, [.37, .26, .37], 1.49);
  part('rounded', shell, [1.02, .72, .82], 1.89);
  part('rounded', black, [.88, .48, .35], 1.92, .28, 0, [-.15, 0, 0]);
  part('oval', orange, [1.07, .24, .97], 2.2, .086);
  part('oval', road, [.88, .39, .76], 2.26);
  for (const side of [-1, 1]) {
    part('oval', cyan, [.116, .174, .061], 1.95, .452, side * .184);
    part('oval', orange, [.19, .35, .35], 1.88, 0, side * .492);
    part('rounded', shell, [.25, .61, .29], .57, 0, side * .207);
    part('rounded', black, [.32, .2, .47], .31, .056, side * .207);
    part('oval', road, [.27, .31, .33], 1.29, 0, side * .445);
    part('rounded', shell, [.237, .49, .262], 1.034, .06, side * .53, [-.23, 0, side * .19]);
    part('oval', black, [.235, .25, .268], .785, .12, side * .57);
  }
  builder.sign(guideTarget.label, 0xf1ca77, x, z, .81);
}

export function createWorld({ shadowSize = 2048 } = {}) {
  const group = new THREE.Group();
  group.name = 'Ilha do bosque artificial';
  const builder = createBuilder(group);
  const targets = layoutTargets.map(target => ({ ...target }));
  const targetsById = new Map(targets.map(target => [target.id, target]));
  const { material } = builder;
  const grassMap = createWorldTexture('grass');
  const stoneMap = createWorldTexture('stone');
  const palette = {
    pavement: material(0xe3decb, false, stoneMap), inset: material(0x68a879, false, grassMap),
    road: material(0x304458), black: material(0x182e34), shade: material(0x657e79),
    marking: material(0xb3cdc2, true), cyan: material(0x71e5d8, true),
    shell: material(0xe5eced), clearBlue: material(0x72b8cb, true), pink: material(0xec9b9d, true),
    orange: material(0xe9b776), soil: material(0x8b7155), green: material(0x638b54), mint: material(0x8cbaa0),
  };

  buildIsland(builder, palette);
  const { colliders: forestColliders, fruitTrees } = buildForest(builder, palette);
  labs.forEach((lab, index) => {
    const collider = benchColliders[index];
    const { minX, maxX, minZ, maxZ } = collider;
    targetsById.get(lab.id).interactionBounds = collider;
    buildLab(builder, palette, lab, { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2 });
  });
  const displayColliders = buildScanDisplays(builder, palette);
  for (const [id, collider] of displayColliders) targetsById.get(id).interactionBounds = collider;
  const pizzaCart = createPizzaCart(group, builder, palette, targetsById.get('pizza'));
  const remoteCar = createRemoteCar(group, targetsById.get('vehicle'), parent => {
    buildVehicle(builder, palette, [0, 0, 0], 1, palette.orange, parent);
    builder.shape('box', palette.road, [.035, .32, .035], [-.25, .59, 0], [0, 0, .18], parent);
  });
  const guideX = guideTarget.x, guideZ = guideTarget.z - 1.65;
  buildGuide(builder, palette, guideX, guideZ);
  builder.finish();
  // Moving models live under their own pivots and stay out of the static map.
  for (const mesh of group.children) {
    if (mesh.isInstancedMesh && mesh.receiveShadow) mesh.castShadow = true;
  }

  const marker = new THREE.Mesh(new THREE.ConeGeometry(.47, .92, 4), material(0xffd565, true));
  marker.name = 'Destino indicado pelo guia';
  marker.rotation.z = Math.PI;
  marker.visible = false;
  group.add(marker);
  function setDestination(id) {
    const destination = targets.find(target => target.kind === 'project' && target.contentId === id);
    marker.visible = Boolean(destination);
    if (destination) marker.position.set(destination.x, 4.7, destination.z);
  }

  const sky = new THREE.HemisphereLight(0xe0efff, 0x9da896, 1.55);
  const key = new THREE.DirectionalLight(0xffedce, 2.65);
  key.position.set(-28, 42, 19);
  key.castShadow = true;
  key.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(key.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 12, far: 92 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = .035;
  key.shadow.bias = -.00025;
  key.shadow.radius = 2.5;
  key.shadow.intensity = .64;
  const underside = new THREE.DirectionalLight(0x8ebbdc, 1.1);
  underside.position.set(20, -15, 40);
  group.add(sky, key, underside);
  const stars = createStarfield();
  group.add(stars);
  const life = createParkLife(fruitTrees, remoteCar.root);
  group.add(life.group);
  const labels = group.children.filter(node => node.isSprite);
  if (pizzaCart.sign) labels.push(pizzaCart.sign);
  let disposed = false;
  function dispose() {
    if (disposed) return;
    disposed = true;
    builder.dispose();
    key.dispose();
    stars.geometry.dispose();
    stars.material.dispose();
    life.dispose();
    marker.geometry.dispose();
  }

  function update(dt, reducedMotion, playerPosition) {
    if (disposed) return;
    pizzaCart.update(dt, reducedMotion, playerPosition);
    remoteCar.update(dt, reducedMotion, playerPosition);
    life.update(dt, reducedMotion, playerPosition);
    if (!playerPosition) return;
    for (const label of labels) {
      const position = label === pizzaCart.sign ? pizzaCart.root.position : label.position;
      const distance = Math.hypot(playerPosition.x - position.x, playerPosition.z - position.z);
      const scale = label.userData.signSize * (1 + 1.2 * Math.max(0, Math.min(1, (10 - distance) / 6)));
      label.scale.set(label.userData.width * scale, .83 * scale, 1);
    }
  }

  const guideCollider = { minX: guideX - .75, maxX: guideX + .75, minZ: guideZ - .625, maxZ: guideZ + .625 };
  targetsById.get('guide').interactionBounds = guideCollider;
  return { group, targets, colliders: [...benchColliders, ...displayColliders.values(), ...forestColliders, guideCollider, remoteCar.collider, pizzaCart.collider], bounds, spawn, update, setDestination, dispose };
}
