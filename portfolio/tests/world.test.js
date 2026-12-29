import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera, Raycaster, Vector3 } from 'three';
import { createWorld } from '../src/game/world.js';
import { createRobot } from '../src/game/robot.js';
import { createFollowCamera } from '../src/game/camera.js';
import { nearestTarget } from '../src/game/interactions.js';
import { stepPosition } from '../src/game/movement.js';

test('finite island supports the entire playable boundary and ends before open space', () => {
  const world = createWorld();
  try {
    world.group.updateMatrixWorld(true);
    const ray = new Raycaster();
    const groundAt = (x, z) => {
      ray.set(new Vector3(x, .1, z), new Vector3(0, -1, 0));
      return ray.intersectObject(world.group, true).filter(hit => hit.object.isMesh);
    };
    // Include the robot's footprint at the clamped extremes, not just its center.
    for (let offset = -20; offset <= 20; offset += 2) {
      for (const [x, z] of [[offset, -20], [offset, 20], [-20, offset], [20, offset]]) {
        const hits = groundAt(x, z);
        assert.ok(hits.some(hit => Math.abs(hit.point.y) < .001), `Missing level ground at ${x}, ${z}`);
      }
    }
    for (const [x, z] of [[40, 0], [-40, 0], [0, 40], [0, -40]]) {
      assert.equal(groundAt(x, z).length, 0, `Ground extends into space at ${x}, ${z}`);
    }
  } finally { world.dispose(); }
});

test('the forest connects six labs and five scan targets to the spawn', () => {
  const world = createWorld();
  try {
    assert.equal(world.targets.filter(target => target.kind === 'project').length, 6);
    assert.equal(world.targets.filter(target => target.kind === 'scan').length, 5);
    const options = { ...world, speed: 5, radius: .4 };
    const queue = [world.spawn];
    const visited = new Set();
    const reached = new Set();
    const axes = [{ x: 1, z: 0 }, { x: -1, z: 0 }, { x: 0, z: 1 }, { x: 0, z: -1 }];
    for (let i = 0; i < queue.length && reached.size < world.targets.length; i++) {
      const position = queue[i];
      const key = [Math.round(position.x * 4), Math.round(position.z * 4)].join(',');
      if (visited.has(key)) continue;
      visited.add(key);
      const target = nearestTarget(position, world.targets);
      if (target) reached.add(target.id);
      for (const axis of axes) queue.push(stepPosition(position, axis, .05, options));
    }
    for (const target of world.targets) {
      assert.equal(nearestTarget(target, world.targets)?.id, target.id);
      assert.ok(reached.has(target.id), target.id);
      assert.ok(!world.colliders.some(box =>
        target.x > box.minX - .4 && target.x < box.maxX + .4 &&
        target.z > box.minZ - .4 && target.z < box.maxZ + .4
      ), target.id);
    }
  } finally {
    world.dispose();
  }
});

test('every park interaction can be selected near each side of its object', () => {
  const world = createWorld();
  try {
    for (const target of world.targets) {
      const box = target.interactionBounds;
      assert.ok(box, target.id);
      const x = (box.minX + box.maxX) / 2, z = (box.minZ + box.maxZ) / 2;
      const visitors = [
        { x: box.minX - .7, z }, { x: box.maxX + .7, z },
        { x, z: box.minZ - .7 }, { x, z: box.maxZ + .7 },
      ];
      for (const visitor of visitors) {
        assert.equal(nearestTarget(visitor, world.targets)?.id, target.id, `${target.id} at ${visitor.x}, ${visitor.z}`);
      }
      assert.equal(nearestTarget({ x, z: box.maxZ + target.radius + .1 }, [target]), null);
    }
  } finally { world.dispose(); }
});

test('park residents walk on safe routes and freeze in place with reduced motion', () => {
  const world = createWorld();
  try {
    assert.equal(typeof world.update, 'function');
    const residents = world.group.getObjectByName('Vida do parque').children.filter(node => node.userData.parkActor);
    assert.equal(residents.length, 6);
    const before = residents.map(node => node.position.toArray());
    for (let step = 0; step < 2400; step++) {
      world.update(.05, false, { x: 0, z: 6 });
      for (const node of residents) {
        assert.ok(Math.abs(node.position.x) < 19 && Math.abs(node.position.z) < 19);
        assert.ok(!world.colliders.some(box => node.position.x > box.minX - .8 && node.position.x < box.maxX + .8 && node.position.z > box.minZ - .8 && node.position.z < box.maxZ + .8), node.name);
        assert.ok(world.targets.every(t => Math.hypot(node.position.x - t.x, node.position.z - t.z) > t.radius + .8), node.name);
      }
    }
    assert.ok(residents.some((node, i) => node.position.distanceTo(new Vector3(...before[i])) > .1));
    world.group.updateMatrixWorld(true);
    const matrices = [];
    residents.forEach(root => root.traverse(node => matrices.push(node.matrixWorld.toArray())));
    world.update(.05, true, { x: 0, z: 6 });
    world.update(.05, true, { x: 0, z: 6 });
    world.group.updateMatrixWorld(true);
    const frozen = [];
    residents.forEach(root => root.traverse(node => frozen.push(node.matrixWorld.toArray())));
    assert.deepEqual(frozen, matrices);
  } finally { world.dispose(); }
});

test('birds fly and the gardener greets visitors before continuing the round', () => {
  const world = createWorld();
  try {
    const life = world.group.getObjectByName('Vida do parque');
    const birds = life.children.filter(node => node.userData.parkBird);
    assert.equal(birds.length, 4);
    const gardener = life.getObjectByName('Jardineiro robótico');
    const gardening = new Set();
    const initialBird = birds[0].position.clone();
    for (let i = 0; i < 480; i++) {
      world.update(.05, false, world.spawn);
      gardening.add(gardener.userData.activity);
      for (const bird of birds) assert.ok(bird.position.y > 4 && bird.position.y < 10);
    }
    assert.ok(gardening.has('walk') && gardening.has('water'));
    assert.ok(birds[0].position.distanceTo(initialBird) > .2);
    const snapshot = () => {
      const values = [];
      life.updateMatrixWorld(true);
      life.traverse(node => values.push(node.matrixWorld.toArray()));
      return values;
    };
    const frozen = snapshot();
    world.update(.05, true, world.spawn);
    assert.deepEqual(snapshot(), frozen);
    const gardenerBefore = gardener.position.clone();
    for (let i = 0; i < 60; i++) world.update(.05, false, { x: gardenerBefore.x, z: gardenerBefore.z - 2.5 });
    assert.equal(gardener.userData.reaction, 'wait');
    assert.deepEqual(gardener.position, gardenerBefore);
    world.update(.05, false, { x: gardenerBefore.x, z: gardenerBefore.z - 3.7 });
    assert.equal(gardener.userData.reaction, 'wait');
    for (let i = 0; i < 20; i++) world.update(.05, false, world.spawn);
    assert.equal(gardener.userData.reaction, 'none');
  } finally { world.dispose(); }
});

test('the remote car moves with its scan target and stops for nearby visitors', () => {
  const world = createWorld();
  try {
    const car = world.group.getObjectByName('Carrinho de controle remoto');
    const child = world.group.getObjectByName('Criança com controle remoto');
    const target = world.targets.find(entry => entry.id === 'vehicle');
    assert.ok(child);
    assert.equal(world.group.getObjectByName('Cão robótico'), undefined);
    const before = car.position.clone();
    const heading = child.rotation.y;
    for (let i = 0; i < 120; i++) world.update(.05, false, world.spawn);
    assert.ok(car.position.distanceTo(before) > 1);
    assert.ok(Math.abs(child.rotation.y - heading) > .1);
    assert.equal(target.z, car.position.z);
    const visitor = { x: target.interactionBounds.maxX + .65, z: car.position.z };
    assert.equal(nearestTarget(visitor, world.targets)?.id, 'vehicle');
    const stopped = car.position.clone();
    for (let i = 0; i < 40; i++) world.update(.05, false, visitor);
    assert.deepEqual(car.position, stopped);
    for (let i = 0; i < 40; i++) world.update(.05, false, world.spawn);
    assert.ok(car.position.distanceTo(stopped) > .5);
  } finally { world.dispose(); }
});


test('birds reserve fruit trees, feed while perched and leave fruit to regrow', () => {
  const world = createWorld();
  try {
    const life = world.group.getObjectByName('Vida do parque');
    const birds = life.children.filter(node => node.userData.parkBird);
    const trees = life.children.filter(node => node.userData.fruitTree);
    assert.ok(trees.length >= birds.length);
    const harvested = new Set(), maturedAgain = new Set(), fed = new Set(), returnedToFlight = new Set();
    for (let step = 0; step < 1600; step++) {
      const before = trees.map(tree => tree.userData.ripeness);
      world.update(.05, false, world.spawn);
      const reservations = birds.map(bird => bird.userData.tree).filter(Boolean);
      assert.equal(new Set(reservations).size, reservations.length);
      for (const bird of birds) {
        if (bird.userData.activity === 'feed') {
          const tree = life.getObjectByName(bird.userData.tree);
          assert.ok(bird.position.distanceTo(tree.position) < .4);
          fed.add(bird);
        }
        if (fed.has(bird) && bird.userData.activity === 'fly') returnedToFlight.add(bird);
      }
      trees.forEach((tree, i) => {
        if (tree.userData.ripeness < before[i]) {
          assert.equal(tree.userData.ripeness, 0);
          assert.ok(birds.some(bird => bird.userData.tree === tree.name && bird.userData.activity === 'feed'));
          harvested.add(tree);
        }
        if (harvested.has(tree) && before[i] < 1 && tree.userData.ripeness === 1) maturedAgain.add(tree);
      });
    }
    assert.equal(fed.size, birds.length);
    assert.equal(returnedToFlight.size, birds.length);
    assert.ok(harvested.size > 1 && maturedAgain.size > 0);
  } finally { world.dispose(); }
});

test('the deer seeks food, eats available grass and changes pastures as they regrow', () => {
  const world = createWorld();
  try {
    const life = world.group.getObjectByName('Vida do parque');
    const deer = life.getObjectByName('Cervo robótico');
    const patches = life.children.filter(node => node.userData.pasture);
    assert.equal(patches.length, 5);
    const eaten = new Set();
    let grewBack = false, sought = false;
    for (let i = 0; i < 1600; i++) {
      const grass = patches.map(patch => patch.userData.grass);
      const before = deer.position.clone(), hunger = deer.userData.hunger;
      world.update(.05, false, world.spawn);
      sought ||= deer.userData.activity === 'seek';
      patches.forEach((patch, index) => {
        if (patch.userData.grass < grass[index]) {
          assert.equal(deer.userData.activity, 'graze');
          assert.ok(deer.position.distanceTo(patch.position) < 1);
          assert.deepEqual(deer.position, before);
          assert.ok(deer.userData.hunger < hunger);
          eaten.add(patch);
        }
        if (eaten.has(patch) && patch.userData.grass > grass[index]) grewBack = true;
      });
    }
    assert.ok(sought);
    assert.ok(eaten.size >= 2);
    assert.ok([...eaten].some(a => [...eaten].some(b => a.position.distanceTo(b.position) > 8)));
    assert.ok(grewBack);
  } finally { world.dispose(); }
});

test('the gardener prioritizes dry beds and refills only at the lake', () => {
  const world = createWorld();
  try {
    const life = world.group.getObjectByName('Vida do parque');
    const gardener = life.getObjectByName('Jardineiro robótico');
    const beds = life.children.filter(node => node.userData.flowerBed);
    assert.equal(beds.length, 7);
    assert.ok(Math.max(...beds.map(bed => bed.position.z)) - Math.min(...beds.map(bed => bed.position.z)) > 20);
    const watered = new Set();
    let filled = false, dried = false, patrolled = false;
    for (let i = 0; i < 4800; i++) {
      const moisture = beds.map(bed => bed.userData.moisture), water = gardener.userData.water;
      world.update(.05, false, world.spawn);
      if (gardener.userData.activity === 'patrol' && beds.every(bed => bed.userData.moisture > .55)) patrolled = true;
      if (gardener.userData.water > water) {
        filled = true;
        assert.equal(gardener.userData.activity, 'refill');
        assert.ok(Math.hypot(gardener.position.x - 16.6, gardener.position.z - 5.4) < .1);
      }
      beds.forEach((bed, index) => {
        if (bed.userData.moisture < moisture[index]) dried = true;
        if (bed.userData.moisture > moisture[index]) {
          if (watered.size === 0) assert.equal(index, moisture.indexOf(Math.min(...moisture)));
          assert.equal(gardener.userData.activity, 'water');
          assert.ok(gardener.userData.water < water);
          assert.ok(gardener.position.distanceTo(bed.position) < 1.5);
          watered.add(bed);
        }
      });
    }
    assert.ok(filled && dried && patrolled);
    assert.equal(watered.size, beds.length);
    assert.ok(beds.every(bed => bed.userData.moisture > .25));
  } finally { world.dispose(); }
});

test('disposing static plaza resources releases each shared resource exactly once', () => {
  const world = createWorld();
  const resources = new Map();
  world.group.traverse(({ geometry, material }) => {
    for (const resource of [geometry, material]) {
      if (!resource || resources.has(resource)) continue;
      resources.set(resource, 0);
      resource.addEventListener('dispose', () => resources.set(resource, resources.get(resource) + 1));
    }
  });
  assert.ok(resources.size > 10);
  world.dispose();
  world.dispose();
  assert.deepEqual(new Set(resources.values()), new Set([1]));
});

test('the pizza cart moves the scan target, stops for visitors and stays inside its route', () => {
  const world = createWorld(), otherWorld = createWorld();
  try {
    const cart = world.group.getObjectByName('Carrinho de pizza');
    const target = world.targets.find(entry => entry.id === 'pizza');
    const otherTarget = otherWorld.targets.find(entry => entry.id === 'pizza');
    const position = cart.position.clone();
    for (let i = 0; i < 130; i++) world.update(.05, false, world.spawn);
    assert.ok(cart.position.distanceTo(position) > 2);
    assert.equal(target.z, cart.position.z);
    assert.equal(otherTarget.z, position.z);
    const servingPosition = cart.position.clone();
    for (let i = 0; i < 40; i++) world.update(.05, false, { x: target.x, z: target.z });
    assert.deepEqual(cart.position, servingPosition);
    assert.equal(cart.userData.activity, 'sell');
    const obstacles = world.colliders.slice(0, -1);
    const cartBounds = world.colliders.at(-1);
    let reachedEast = false;
    for (let i = 0; i < 680; i++) {
      world.update(.05, false, world.spawn);
      reachedEast ||= cart.position.x > 4;
      assert.ok(obstacles.every(box => cartBounds.maxX < box.minX || cartBounds.minX > box.maxX || cartBounds.maxZ < box.minZ || cartBounds.minZ > box.maxZ));
    }
    assert.ok(reachedEast);
    const frozenPosition = cart.position.clone();
    world.update(.05, true, world.spawn);
    assert.deepEqual(cart.position, frozenPosition);
  } finally {
    otherWorld.dispose();
    world.dispose();
  }
});

test('the explorer keeps its shadow grounded and releases shared parts once', () => {
  const robot = createRobot();
  const resources = new Map();
  robot.group.traverse(mesh => {
    if (!mesh.isInstancedMesh) return;
    for (const resource of [mesh, mesh.geometry, mesh.material]) {
      if (resources.has(resource)) continue;
      resources.set(resource, 0);
      resource.addEventListener('dispose', () => resources.set(resource, resources.get(resource) + 1));
    }
  });
  const pose = (time, reducedMotion) => {
    robot.update({ position: { x: 1, z: 2 }, moving: true, time, reducedMotion });
    robot.group.updateMatrixWorld(true);
    const matrices = [];
    robot.group.traverse(node => {
      if (node.isInstancedMesh) matrices.push(node.matrixWorld.toArray());
    });
    return matrices;
  };
  try {
    const shadow = robot.group.children.find(node => node.material?.transparent);
    const resting = pose(0, true);
    const ground = shadow.matrixWorld.clone();
    assert.notDeepEqual(pose(1, false), resting);
    assert.deepEqual(shadow.matrixWorld, ground);
    assert.deepEqual(pose(1, true), resting);
  } finally {
    robot.dispose();
    robot.dispose();
  }
  assert.deepEqual(new Set(resources.values()), new Set([1]));
});

test('robot follows position and faces travel, then retains facing at rest', () => {
  const robot = createRobot();
  try {
    robot.update({ position: { x: 0, z: 6 }, moving: false, time: 0, reducedMotion: false });
    robot.update({ position: { x: 1, z: 6 }, moving: true, time: 1, reducedMotion: true });
    assert.deepEqual(robot.group.position.toArray(), [1, 0, 6]);
    assert.equal(robot.group.rotation.y, Math.PI / 2);
    robot.update({ position: { x: -2, z: -3 }, moving: false, time: 2, reducedMotion: true });
    assert.deepEqual(robot.group.position.toArray(), [-2, 0, -3]);
    assert.equal(robot.group.rotation.y, Math.PI / 2);
  } finally {
    robot.dispose();
  }
});

test('follow camera smooths travel, widens in portrait, and snaps for reduced motion', () => {
  const camera = new PerspectiveCamera(45, 1, .1, 200);
  const follow = createFollowCamera(camera);
  follow.resize(16 / 9);
  follow.snap({ x: 0, z: 0 });
  const landscapeDistance = camera.position.distanceTo(new Vector3(0, 1, 0));
  follow.update({ x: 8, z: 0 }, .05, false);
  assert.ok(camera.position.x > 0 && camera.position.x < 8);
  follow.update({ x: 8, z: 0 }, .05, true);
  assert.equal(camera.position.x, 8);
  follow.resize(390 / 844);
  follow.snap({ x: 8, z: 0 });
  assert.ok(camera.position.distanceTo(new Vector3(8, 1, 0)) > landscapeDistance);
  const forward = camera.getWorldDirection(new Vector3());
  const towardRobot = new Vector3(8, 1, 0).sub(camera.position).normalize();
  assert.ok(forward.distanceTo(towardRobot) < .00001);
});
