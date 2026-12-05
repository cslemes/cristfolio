import { BoxGeometry, DynamicDrawUsage, Group, InstancedMesh, MeshBasicMaterial, MeshStandardMaterial, Object3D } from 'three';
import { createParkActivities } from './park-activities.js';
import { createDeerForaging } from './deer-foraging.js';
import { createPicnic } from './park-picnic.js';
import { createGeese } from './park-geese.js';

// Park residents and resources share batches instead of drawing every piece.
export function createParkLife(fruitTrees) {
  const group = new Group();
  group.name = 'Vida do parque';
  const geometry = new BoxGeometry();
  const materials = [0xd2ded2, 0x233946, 0x5ee9e0, 0xd99a63, 0x94b8d2, 0xb8a0d2, 0x79b54f].map((color, i) =>
    i === 2 ? new MeshBasicMaterial({ color }) : new MeshStandardMaterial({ color, roughness: .8, flatShading: true }));
  const parts = materials.map(() => []);
  const residents = [];
  let disposed = false;

  function part(parent, color, size, position, tilt = 0) {
    const node = new Object3D();
    node.scale.set(...size); node.position.set(...position); node.rotation.x = tilt;
    parent.add(node); parts[color].push(node);
    return node;
  }
  function leg(parent, x, y, z, length, color, limbs) {
    const pivot = new Group(); pivot.position.set(x, y, z); parent.add(pivot);
    part(pivot, color, [.16, length, .17], [0, -length / 2, 0]);
    part(pivot, 1, [.23, .13, .32], [0, -length + .05, .05]);
    limbs.push(pivot);
  }
  function animal(kind, name, color, route, phase) {
    const root = new Group(); root.name = name; root.userData.parkActor = true; group.add(root);
    const body = new Group(); root.add(body); const limbs = [];
    const tall = kind === 'deer', height = tall ? 1.03 : .67;
    part(body, 1, [.72, .42, 1.15], [0, height, 0]);
    part(body, color, [.76, .2, 1.03], [0, height + .2, 0]);
    part(body, 2, [.06, .07, .72], [-.39, height + .1, 0]);
    part(body, 2, [.06, .07, .72], [.39, height + .1, 0]);
    const headY = tall ? 1.6 : .94;
    const head = new Group(); head.position.set(0, headY, .65); body.add(head);
    let neck;
    if (tall) {
      neck = new Group(); neck.position.set(0, .94, .12); body.add(neck);
      part(neck, 0, [.28, .6, .32], [0, .36, .33], -.15);
      head.position.sub(neck.position);
      neck.add(head);
    }
    part(head, 0, [.52, .36, .5], [0, 0, 0]);
    part(head, 1, [.32, .18, .33], [0, -.08, .33]);
    for (const side of [-1, 1]) {
      part(head, 2, [.07, .1, .18], [side * .27, .04, .14]);
      part(head, color, [.13, kind === 'fox' ? .38 : .22, .18], [side * .2, .27, -.1], -.15);
      if (tall) {
        part(head, 3, [.07, .5, .07], [side * .2, .43, -.13], -.2);
        part(head, 3, [.29, .07, .07], [side * .28, .57, -.17]);
      }
      for (const end of [-1, 1]) leg(body, side * .28, height - .12, end * .38, height - .13, color, limbs);
    }
    const tail = new Group(); tail.position.set(0, height + .14, -.55); body.add(tail);
    part(tail, color, [kind === 'fox' ? .28 : .12, .19, kind === 'fox' ? .8 : .5], [0, 0, -.3], -.5);
    if (kind === 'fox') part(body, 0, [.26, .18, .24], [0, height + .3, -1.15], -.5);
    residents.push({ root, body, head, tail, neck, limbs, route, phase, clock: 0 });
  }
  function robot(name, color) {
    const root = new Group(); root.name = name; root.userData.parkActor = true; group.add(root);
    const body = new Group(); root.add(body); const limbs = [];
    part(body, color, [.65, .58, .43], [0, .96, 0]);
    part(body, 0, [.74, .47, .55], [0, 1.52, 0]);
    part(body, 1, [.6, .23, .04], [0, 1.54, .3]);
    part(body, 2, [.36, .06, .04], [0, 1.55, .33]);
    part(body, 2, [.18, .15, .025], [0, 1, .24]);
    part(body, 1, [.47, .38, .25], [0, 1, -.32]);
    for (const side of [-1, 1]) {
      leg(body, side * .18, .65, 0, .57, 0, limbs);
      const arm = new Group(); arm.position.set(side * .45, 1.16, 0); body.add(arm);
      part(arm, color, [.19, .5, .2], [0, -.22, 0]);
      part(arm, 1, [.2, .16, .21], [0, -.5, 0]); limbs.push(arm);
    }
    return { root, body, limbs };
  }
  animal('fox', 'Raposa robótica', 3, [-12, 0, 2.2, 2.2], .3);
  animal('deer', 'Cervo robótico', 0);
  animal('dog', 'Cão robótico', 4, [8, 16, 2.4, 1.2], 3.2);
  const gardener = robot('Jardineiro robótico', 5);
  const visitor = robot('Visitante robótico', 4);
  const activities = createParkActivities(group, part, residents[2], visitor, gardener, fruitTrees);
  const picnic = createPicnic(group, part, [robot('Robô do piquenique 1', 5), robot('Robô do piquenique 2', 3)]);
  const swim = createGeese(group, part);
  const fox = residents[0];
  const forage = createDeerForaging(group, part, residents[1]);

  const batches = parts.map((nodes, index) => {
    const mesh = new InstancedMesh(geometry, materials[index], nodes.length);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    // Residents occupy bounded routes; avoid stale per-frame culling bounds.
    mesh.frustumCulled = false;
    group.add(mesh); return mesh;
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
    parts.forEach((nodes, index) => {
      nodes.forEach((node, i) => batches[index].setMatrixAt(i, node.matrixWorld));
      batches[index].instanceMatrix.needsUpdate = true;
    });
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
      picnic(step);
      swim(step);
      activities.update(step, player);
      sync();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      batches.forEach(mesh => mesh.dispose()); geometry.dispose(); materials.forEach(material => material.dispose());
    },
  };
}
