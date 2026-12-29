import { Group } from 'three';
import { turnTo, walkTo } from './park-navigation.js';

// Connected trails between the west grove, the northern trees and the east grove.
const trail = [
  { x: -14.8, z: -.2 }, { x: -14.8, z: -8.6 }, { x: -14.8, z: -15.65 },
  { x: -8.3, z: -15.65 }, { x: 0, z: -15.65 }, { x: 5.3, z: -15.65 },
  { x: 12.9, z: -15.65 }, { x: 12.9, z: -9.05 },
];
const patchSites = [[0, -.75, 0, .78], [1, .75, 0, .72], [3, 0, -.75, .84], [5, 0, .75, .78], [7, .75, 0, .92]];

export function createDeerForaging(group, part, deer) {
  const patches = patchSites.map(([trailIndex, dx, dz, grass], index) => {
    const root = new Group();
    root.name = `Pasto ${index + 1}`;
    const point = trail[trailIndex];
    root.position.set(point.x + dx, 0, point.z + dz);
    root.userData = { pasture: true, grass };
    group.add(root);
    const blades = Array.from({ length: 19 }, (_, i) => {
      const angle = i * 2.4, radius = Math.sqrt(i / 19) * .76;
      const height = .26 + (i % 5) * .075;
      const mesh = part(root, 6, [.065, height, .085], [Math.cos(angle) * radius, height / 2, Math.sin(angle) * radius], Math.sin(i) * .23, 'tip');
      return { mesh, height };
    });
    return { root, blades, trailIndex, rest: 0 };
  });
  const { root, neck, body, limbs } = deer;
  let atPoint = 5, nextPoint = null, direction = 1, target = null, stride = 0, dip = 0, chew = 0;
  let hunger = .42;
  root.position.set(trail[atPoint].x, 0, trail[atPoint].z);
  root.rotation.y = Math.PI / 2;
  root.userData.hunger = hunger;
  root.userData.activity = 'walk';

  function drawGrass() {
    for (const { root: patch, blades } of patches) {
      for (const { mesh, height } of blades) {
        mesh.scale.y = height * (.13 + .87 * patch.userData.grass);
        mesh.position.y = mesh.scale.y / 2;
      }
    }
  }
  drawGrass();

  function travel(destination, speed, dt) {
    nextPoint ??= atPoint + Math.sign(destination - atPoint);
    const point = trail[nextPoint];
    const moved = walkTo(root, point, speed, dt);
    if (Math.hypot(root.position.x - point.x, root.position.z - point.z) < .04) {
      atPoint = nextPoint;
      nextPoint = null;
    }
    return moved;
  }

  return function update(dt, player) {
    for (const patch of patches) {
      patch.rest = Math.max(0, patch.rest - dt);
      if (patch.rest === 0) patch.root.userData.grass = Math.min(1, patch.root.userData.grass + .026 * dt);
    }
    let activity = 'walk', moved = 0;
    const yielding = player && Math.hypot(player.x - root.position.x, player.z - root.position.z) < 2;
    if (target && (hunger < .19 || target.root.userData.grass < .09)) target = null;
    if (!target && hunger >= .66) {
      let best = -Infinity;
      for (const patch of patches) {
        if (patch.root.userData.grass < .38) continue;
        const score = patch.root.userData.grass - .018 * root.position.distanceTo(patch.root.position);
        if (score > best) { best = score; target = patch; }
      }
    }
    if (yielding) {
      activity = 'wait';
    } else if (target) {
      const grass = target.root;
      if (atPoint !== target.trailIndex || nextPoint !== null) {
        activity = 'seek';
        moved = travel(target.trailIndex, 2.18, dt);
      } else if (turnTo(root, grass.position, dt) < .2) {
        activity = 'graze';
        if (dip > .9) {
          const bite = Math.min(grass.userData.grass, .22 * dt);
          grass.userData.grass -= bite;
          hunger = Math.max(0, hunger - bite * .67);
          target.rest = 5;
        }
      } else {
        activity = 'seek';
      }
    } else {
      if (atPoint === 0) direction = 1;
      if (atPoint === trail.length - 1) direction = -1;
      moved = travel(atPoint + direction, 1.3, dt);
    }
    if (activity !== 'graze') hunger = Math.min(1, hunger + .05 * dt);
    stride += moved * 8;
    const swing = moved ? Math.sin(stride) * .32 : 0;
    body.position.y = Math.abs(swing) * .08;
    limbs.forEach((limb, i) => { limb.rotation.x = swing * (i === 0 || i === 3 ? 1 : -1); });
    dip += Math.sign(Number(activity === 'graze') - dip) * Math.min(dt * 1.25, Math.abs(Number(activity === 'graze') - dip));
    chew += dt * 9;
    neck.rotation.x = dip * (1.49 + Math.sin(chew) * .035);
    root.userData.hunger = hunger;
    root.userData.activity = activity;
    drawGrass();
  };
}
