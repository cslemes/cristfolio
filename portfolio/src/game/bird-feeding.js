import { Group, Vector3 } from 'three';

const smooth = t => t * t * (3 - 2 * t);

export function createBirdFeeding(group, part, trees, resumeFlight) {
  const orchards = trees.map(({ x, y, z }, index) => {
    const root = new Group();
    root.name = `Árvore de frutos ${index + 1}`;
    root.position.set(x + .42, y, z + .68);
    root.userData = { fruitTree: true, ripeness: [1, .6, 1, .84, 1][index] ?? 1 };
    group.add(root);
    part(root, 1, [.32, .12, 1.35], [0, 0, -.12]);
    const fruits = [-.2, .03, .22].map((dx, i) => {
      const position = [dx, .13 + i * .045, -.43 - i * .08];
      return {
        bud: part(root, 6, [.19, .19, .19], position),
        ripe: part(root, 3, [.21, .21, .21], position),
      };
    });
    const perch = root.position.clone().add(new Vector3(0, .25, .26));
    const approach = perch.clone().setY(6.85);
    return { root, fruits, perch, approach, reservedBy: null };
  });

  function drawFruit(tree) {
    const ripeness = tree.root.userData.ripeness;
    for (const [i, { bud, ripe }] of tree.fruits.entries()) {
      const growth = Math.min(1, Math.max(0, ripeness * 1.4 - i * .13));
      const ready = ripeness >= 1;
      bud.scale.setScalar(ready ? 0 : .17 * growth);
      ripe.scale.setScalar(ready ? .22 : 0);
    }
  }
  orchards.forEach(drawFruit);

  function reserveTree(bird) {
    let best = null, distance = Infinity;
    for (const tree of orchards) {
      if (tree.reservedBy || tree.root.userData.ripeness < 1) continue;
      const separation = tree.approach.distanceToSquared(bird.root.position);
      if (separation < distance) { best = tree; distance = separation; }
    }
    if (best) {
      best.reservedBy = bird;
      bird.tree = best;
      bird.root.userData.tree = best.root.name;
      bird.root.userData.activity = 'approach';
    }
  }

  function moveTo(bird, target, speed, dt) {
    const direction = bird.steering.subVectors(target, bird.root.position);
    const distance = direction.length();
    if (distance <= speed * dt) { bird.root.position.copy(target); return true; }
    bird.root.position.addScaledVector(direction, speed * dt / distance);
    if (Math.hypot(direction.x, direction.z) > .05) {
      const delta = Math.atan2(direction.x, direction.z) - bird.root.rotation.y;
      bird.root.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * Math.min(1, dt * 4);
    }
    return false;
  }

  function animate(bird, dt, perched) {
    bird.flap += dt * 12;
    bird.root.rotation.z *= Math.exp(-7 * dt);
    for (const [i, wing] of bird.wings.entries()) {
      const side = i ? 1 : -1;
      wing.rotation.y = perched ? side * 1.35 : 0;
      wing.rotation.z = perched ? 0 : side * Math.sin(bird.flap) * .56;
    }
  }

  return {
    grow(dt) {
      for (const tree of orchards) {
        tree.root.userData.ripeness = Math.min(1, tree.root.userData.ripeness + dt / 24);
        drawFruit(tree);
      }
    },
    update(bird, dt) {
      const state = bird.root.userData;
      bird.hunger = Math.min(1, bird.hunger + dt * .026);
      if (!bird.tree && state.activity === 'fly' && bird.hunger >= .66) reserveTree(bird);
      const tree = bird.tree;
      if (!tree) return false;

      animate(bird, dt, state.activity === 'feed');
      if (state.activity === 'approach') {
        if (moveTo(bird, tree.approach, 3.7, dt)) {
          state.activity = 'land';
          bird.landing = 0;
        }
      } else if (state.activity === 'land') {
        bird.landing = Math.min(1, bird.landing + dt * .64);
        bird.root.position.lerpVectors(tree.approach, tree.perch, smooth(bird.landing));
        const angle = Math.PI - bird.root.rotation.y;
        bird.root.rotation.y += Math.atan2(Math.sin(angle), Math.cos(angle)) * Math.min(1, dt * 6);
        if (bird.landing === 1) {
          state.activity = 'feed';
          bird.peckTime = 0;
        }
      } else if (state.activity === 'feed') {
        bird.peckTime += dt;
        bird.head.rotation.x = Math.max(0, Math.sin(bird.peckTime * 10)) * .75;
        if (bird.peckTime >= 1.25 && tree.root.userData.ripeness >= 1) {
          tree.root.userData.ripeness = 0;
          bird.hunger = .13;
          drawFruit(tree);
        }
        if (bird.peckTime >= 1.9) {
          bird.head.rotation.x = 0;
          state.activity = 'takeoff';
        }
      } else if (state.activity === 'takeoff' && moveTo(bird, tree.approach, 2.3, dt)) {
        tree.reservedBy = null;
        bird.tree = null;
        delete state.tree;
        state.activity = 'fly';
        bird.velocity.set(0, 0, 0);
        resumeFlight(bird);
      }
      return true;
    },
  };
}
