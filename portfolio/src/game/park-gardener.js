import { Group } from 'three';
import { turnTo, walkTo } from './park-navigation.js';

// The perimeter path avoids the projects, the dog's play area and the lake itself.
const junction = { x: 13.15, z: 5.4 };
const shore = { x: 16.6, z: 5.4 };
const lane = [
  { x: -14.4, z: 12.8 }, { x: -14.4, z: 16 }, { x: -9, z: 16 },
  { x: -7, z: 16 }, { x: -5, z: 16 }, { x: -5, z: 18.5 },
  { x: 3, z: 18.5 }, { x: 13.15, z: 18.5 }, junction,
  { x: 13.15, z: 1.5 }, { x: 13.15, z: -7.8 },
];
const junctionIndex = lane.indexOf(junction);
const lake = { x: 16.7, z: 0 };
const sites = [
  [2, 0, 1.2, .76], [3, 0, 1.2, .46], [4, 0, 1.2, .64],
  [0, -1.15, 0, .66], [6, 0, 1.05, .8], [9, -1.15, 0, .71], [10, 1.15, 0, .88],
];

export function createGardener(group, part, actor) {
  const { root, body, limbs } = actor;
  let laneIndex = 3, nextPoint = null, patrolDirection = 1;
  root.position.set(lane[laneIndex].x, 0, lane[laneIndex].z);
  const beds = sites.map(([index, dx, dz, moisture], i) => {
    const bed = new Group();
    bed.name = `Canteiro ${i + 1}`;
    const stand = lane[index];
    bed.position.set(stand.x + dx, 0, stand.z + dz);
    bed.rotation.y = Math.atan2(dx, dz);
    bed.userData = { flowerBed: true, moisture };
    group.add(bed);
    part(bed, 1, [1.25, .18, .8], [0, .09, 0]);
    const plants = [-.4, 0, .4].map(dx => {
      const plant = new Group();
      plant.position.set(dx, .17, 0); bed.add(plant);
      part(plant, 6, [.065, .4, .065], [0, .2, 0]);
      part(plant, dx === 0 ? 3 : 5, [.24, .14, .24], [0, .44, 0]);
      return plant;
    });
    return { bed, plants, index, drying: .0019 + (i % 4) * .00057 };
  });

  const can = new Group(); limbs[3].add(can); can.position.set(0, -.5, .18);
  part(can, 4, [.36, .34, .36], [0, 0, 0]);
  part(can, 2, [.12, .12, .42], [0, .06, .3], -.4);
  const gauge = part(can, 2, [.045, .22, .12], [.19, 0, 0]);
  const drops = Array.from({ length: 5 }, () => part(group, 2, [.06, .12, .06], [0, 0, 0]));
  let water = .31, job = 'beds', target = null, stride = 0, time = 0;
  root.userData.water = water;
  root.userData.activity = 'idle';

  const at = point => Math.hypot(root.position.x - point.x, root.position.z - point.z) < .04;
  function navigate(destination, dt) {
    nextPoint ??= laneIndex + Math.sign(destination - laneIndex);
    const step = walkTo(root, lane[nextPoint], 3.2, dt);
    if (at(lane[nextPoint])) {
      laneIndex = nextPoint;
      nextPoint = null;
    }
    return step;
  }

  return function update(dt, greeting) {
    time += dt;
    for (const { bed, plants, drying } of beds) {
      bed.userData.moisture = Math.max(0, bed.userData.moisture - drying * dt);
      for (const [index, plant] of plants.entries()) {
        plant.rotation.z = (index - 1 || .6) * (1 - bed.userData.moisture) * .6;
        plant.scale.y = .66 + bed.userData.moisture * .34;
      }
    }
    for (const drop of drops) drop.scale.setScalar(0);
    if (greeting) return;

    let activity = 'walk', moved = 0, wateredBed;
    if (job === 'beds' && water < .075) { job = 'to-lake'; target = null; }
    if (job === 'to-lake') {
      if (laneIndex !== junctionIndex || nextPoint !== null) moved = navigate(junctionIndex, dt);
      else {
        moved = walkTo(root, shore, 2.2, dt);
        if (at(shore)) job = 'refill';
      }
    } else if (job === 'return') {
      moved = walkTo(root, junction, 2.2, dt);
      if (at(junction)) job = 'beds';
    } else if (job === 'refill') {
      activity = 'refill';
      if (turnTo(root, lake, dt) < .18) {
        water = Math.min(1, water + .42 * dt);
        if (water === 1) job = 'return';
      }
    } else {
      if (!target) {
        target = beds.reduce((driest, bed) => bed.bed.userData.moisture < driest.bed.userData.moisture ? bed : driest);
        if (target.bed.userData.moisture > .55) target = null;
      }
      if (target) {
        const { bed, index } = target;
        if (laneIndex !== index || nextPoint !== null) {
          moved = navigate(index, dt);
        } else if (turnTo(root, bed.position, dt) < .18) {
          activity = 'water';
          wateredBed = bed;
          const amount = Math.min(.30 * dt, water / .58, .92 - bed.userData.moisture);
          water = Math.max(0, water - amount * .58);
          bed.userData.moisture += amount;
          if (bed.userData.moisture >= .919) target = null;
        }
      } else {
        if (laneIndex === 0) patrolDirection = 1;
        if (laneIndex === lane.length - 1) patrolDirection = -1;
        activity = 'patrol';
        moved = navigate(laneIndex + patrolDirection, dt);
      }
    }

    root.userData.activity = activity;
    root.userData.reaction = 'none';
    root.userData.water = water;
    gauge.scale.y = Math.max(.025, .22 * water);
    body.rotation.y = limbs[1].rotation.z = 0;
    stride += moved * 5;
    const sway = moved ? Math.sin(stride) * .4 : 0;
    body.position.y = .065 * Math.abs(sway);
    limbs.forEach((limb, i) => { limb.rotation.x = sway * (i === 0 || i === 3 ? 1 : -1); });
    if (activity === 'water' || activity === 'refill') {
      const refilling = activity === 'refill';
      limbs[3].rotation.x = refilling ? -.42 : -.85;
      for (const [index, drop] of drops.entries()) {
        const flow = (time * 1.5 + index / drops.length) % 1;
        drop.scale.set(.06, .12, .06);
        if (refilling) drop.position.set(root.position.x - .4 * flow, .25 + flow * .65, 3.95 + flow * .8);
        else {
          const bed = wateredBed.position;
          const reach = .4 + .6 * flow;
          drop.position.set(root.position.x + (bed.x - root.position.x) * reach, 1.05 - flow * .55, root.position.z + (bed.z - root.position.z) * reach);
        }
      }
    }
  };
}
