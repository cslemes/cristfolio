import { BoxGeometry, Color, ConeGeometry, DynamicDrawUsage, Group, InstancedMesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, SphereGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createShadowGeometry, createShadowMaterial } from './model-parts.js';
import { createParkActivities } from './park-activities.js';
import { createDeerForaging } from './deer-foraging.js';
import { createPicnic } from './park-picnic.js';
import { createGeese } from './park-geese.js';
import { createRemoteDriver } from './remote-car.js';

// Park residents and resources share batches instead of drawing every piece.
export function createParkLife(fruitTrees, remoteCar) {
  const group = new Group();
  group.name = 'Vida do parque';
  const geometries = {
    shell: new RoundedBoxGeometry(1, 1, 1, 1, .39),
    oval: new SphereGeometry(.5, 12, 8),
    tip: new ConeGeometry(.5, 1, 7),
    flat: new BoxGeometry(),
    shadow: createShadowGeometry(),
  };
  const colors = [0xeaf4ed, 0x1d3241, 0x5ee9e0, 0xe49350, 0x85b6d7, 0xb09bd7, 0x79b54f].map(hex => new Color(hex));
  const surface = new MeshStandardMaterial({ roughness: .47 });
  const light = new MeshBasicMaterial();
  const shadow = createShadowMaterial();
  const parts = new Map();
  const residents = [];
  let disposed = false;

  function part(parent, color, size, position, tilt = 0, shape = 'shell') {
    const node = new Object3D();
    node.scale.set(...size); node.position.set(...position); node.rotation.x = tilt;
    parent.add(node);
    const material = shape === 'shadow' ? shadow : color === 2 ? light : surface;
    const key = `${shape}:${material.id}`;
    if (!parts.has(key)) parts.set(key, { geometry: geometries[shape], material, nodes: [] });
    parts.get(key).nodes.push({ node, color: colors[color] });
    return node;
  }
  function leg(parent, x, y, z, length, color, limbs) {
    const pivot = new Group(); pivot.position.set(x, y, z); parent.add(pivot);
    part(pivot, color, [.19, length * .65, .21], [0, -length * .24, 0]);
    part(pivot, 1, [.15, length * .51, .16], [0, -length * .68, 0]);
    part(pivot, color, [.16, .14, .17], [0, -length * .56, .02], 0, 'oval');
    part(pivot, 1, [.23, .15, .33], [0, -length + .05, .05]);
    limbs.push(pivot);
  }
  function animal(kind, name, color, route, phase) {
    const root = new Group(); root.name = name; root.userData.parkActor = true; group.add(root);
    const body = new Group(); root.add(body); const limbs = [];
    const tall = kind === 'deer', height = tall ? 1.03 : .67;
    part(root, 1, [1.68, 2.36, 1], [0, .069, 0], -Math.PI / 2, 'shadow');
    part(body, 1, [.73, .56, 1.38], [0, height, 0], 0, 'oval');
    part(body, color, [.81, .54, 1.34], [0, height + .12, 0], 0, 'oval');
    part(body, 0, [.53, .42, .59], [0, height, .4], 0, 'oval');
    for (const side of [-1, 1]) {
      part(body, 2, [.058, .055, .56], [side * .39, height + .09, 0]);
    }
    const headY = tall ? 1.6 : .94;
    const head = new Group(); head.position.set(0, headY, .65); body.add(head);
    let neck;
    if (tall) {
      neck = new Group(); neck.position.set(0, .94, .12); body.add(neck);
      part(neck, 0, [.34, .86, .36], [0, .36, .33], .54);
      head.position.sub(neck.position);
      neck.add(head);
    }
    if (!tall) part(body, 0, [.54, .53, .46], [0, .756, .511], 0, 'oval');
    part(head, color, [.59, .51, .63], [0, .03, 0], 0, 'oval');
    part(head, 0, [.37, .26, .48], [0, -.068, .29], 0, 'oval');
    part(head, 1, [.18, .136, .16], [0, -.03, .49], 0, 'oval');
    for (const side of [-1, 1]) {
      part(head, 1, [.133, .146, .13], [side * .172, .072, .215], 0, 'oval');
      part(head, 2, [.06, .072, .06], [side * .177, .085, .269], 0, 'oval');
      const ear = part(head, color, [.22, tall ? .32 : .41, .2], [side * .207, .29, -.06], -.15, tall ? 'oval' : 'tip');
      ear.rotation.z = -side * .43;
      if (!tall) part(head, 1, [.107, .182, .062], [side * .202, .266, .009], -.23, 'tip').rotation.z = ear.rotation.z;
      if (tall) {
        part(head, 3, [.065, .58, .07], [side * .19, .5, -.13], -.36).rotation.z = -side * .38;
        part(head, 3, [.06, .3, .06], [side * .34, .64, -.18], -.2).rotation.z = -side * .86;
      }
      for (const end of [-1, 1]) leg(body, side * .28, height - .12, end * .38, height - .13, color, limbs);
    }
    part(body, color, tall ? [.13, .19, .4] : [.325, .36, .98], [0, height + .14, -.85], .44, 'oval');
    if (!tall) part(body, 0, [.235, .27, .41], [0, height + .295, -1.205], .44, 'oval');
    residents.push({ root, body, neck, limbs, route, phase, clock: 0 });
  }
  function robot(name, color) {
    const root = new Group(); root.name = name; root.userData.parkActor = true; group.add(root);
    const body = new Group(); root.add(body); const limbs = [];
    part(root, 1, [1.7, 1.14, 1], [0, .072, 0], -Math.PI / 2, 'shadow');
    part(body, color, [.69, .71, .54], [0, .96, 0], 0, 'oval');
    part(body, 1, [.31, .22, .31], [0, 1.28, 0]);
    part(body, 0, [.85, .62, .7], [0, 1.58, 0]);
    part(body, 1, [.74, .4, .3], [0, 1.61, .235], -.15);
    part(body, 2, [.15, .12, .05], [0, 1, .278]);
    part(body, 1, [.47, .42, .31], [0, 1, -.266]);
    for (const side of [-1, 1]) {
      part(body, 2, [.09, .14, .048], [side * .153, 1.635, .38]);
      part(body, color, [.19, .32, .32], [side * .394, 1.56, 0], 0, 'oval');
      leg(body, side * .18, .65, 0, .57, 0, limbs);
      const arm = new Group(); arm.position.set(side * .45, 1.16, 0); body.add(arm);
      part(arm, color, [.25, .27, .24], [0, -.07, 0]);
      part(arm, 1, [.15, .29, .16], [0, -.21, 0]);
      part(arm, 0, [.19, .26, .21], [0, -.34, 0]);
      part(arm, 1, [.2, .16, .21], [0, -.5, 0]); limbs.push(arm);
    }
    return { root, body, limbs };
  }
  animal('fox', 'Raposa robótica', 3, [-12, 0, 2.2, 2.2], .3);
  animal('deer', 'Cervo robótico', 0);
  const gardener = robot('Jardineiro robótico', 5);
  const drive = createRemoteDriver(part, robot('Criança com controle remoto', 4), remoteCar);
  const activities = createParkActivities(group, part, gardener, fruitTrees);
  const picnic = createPicnic(group, part, [robot('Robô do piquenique 1', 5), robot('Robô do piquenique 2', 3)]);
  const swim = createGeese(group, part);
  const fox = residents[0];
  const forage = createDeerForaging(group, part, residents[1]);

  const batches = [...parts.values()].map(({ geometry, material, nodes }) => {
    const mesh = new InstancedMesh(geometry, material, nodes.length);
    if (material !== shadow) nodes.forEach(({ color }, i) => mesh.setColorAt(i, color));
    mesh.receiveShadow = material === surface;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    // Residents occupy bounded routes; avoid stale per-frame culling bounds.
    mesh.frustumCulled = false;
    group.add(mesh); return { mesh, nodes };
  });
  function poseFox() {
    const { root, body, limbs, route, phase, clock } = fox;
    const [x, z, rx, rz] = route, angle = phase + clock * .2;
    root.position.set(x + Math.cos(angle) * rx, 0, z + Math.sin(angle) * rz);
    root.rotation.y = Math.atan2(-Math.sin(angle) * rx, Math.cos(angle) * rz);
    const stride = Math.sin(clock * 5 + phase);
    body.position.y = .025 * Math.abs(stride);
    // Opposite sides alternate; quadrupeds pair diagonal legs.
    limbs.forEach((limb, i) => { limb.rotation.x = stride * (i === 0 || i === 3 ? .32 : -.32); });
    root.userData.activity = 'walk';
  }
  function sync() {
    group.updateMatrixWorld(true);
    for (const { mesh, nodes } of batches) {
      nodes.forEach(({ node }, i) => mesh.setMatrixAt(i, node.matrixWorld));
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  poseFox(); picnic(0); sync();
  return {
    group,
    update(dt, reducedMotion, player) {
      if (disposed || reducedMotion || !Number.isFinite(dt) || dt <= 0) return;
      const step = Math.min(dt, .05);
      if (!player || Math.hypot(player.x - fox.root.position.x, player.z - fox.root.position.z) >= 2) {
        fox.clock += step;
        poseFox();
      }
      forage(step, player);
      drive(step);
      picnic(step);
      swim(step);
      activities.update(step, player);
      sync();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      batches.forEach(({ mesh }) => mesh.dispose());
      Object.values(geometries).forEach(geometry => geometry.dispose());
      for (const material of [surface, light, shadow]) material.dispose();
    },
  };
}
