import { Group, Vector3 } from 'three';
import { createGardener } from './park-gardener.js';
import { createBirdFeeding } from './bird-feeding.js';
import { createFetchGame } from './park-fetch.js';

const lerp = (a, b, t) => a + (b - a) * t;
const distanceTo = (player, root) => player ? Math.hypot(player.x - root.position.x, player.z - root.position.z) : Infinity;

function createEncounter() {
  let elapsed = null;
  return (distance, dt) => {
    if (distance > 4.3 || (elapsed === null && distance > 3.2)) {
      elapsed = null;
      return null;
    }
    elapsed = (elapsed ?? 0) + dt;
    return elapsed;
  };
}

function turnToward(part, root, player, limit, dt) {
  const dx = player.x - root.position.x, dz = player.z - root.position.z;
  if (Math.hypot(dx, dz) < .1) return;
  const relative = Math.atan2(dx, dz) - root.rotation.y;
  const angle = Math.atan2(Math.sin(relative), Math.cos(relative));
  const target = Math.max(-limit, Math.min(limit, angle));
  part.rotation.y = lerp(part.rotation.y, target, 1 - Math.exp(-8 * dt));
}

function chooseFlightLeg(bird) {
  const angle = Math.random() * Math.PI * 2;
  const radius = 4 + Math.random() * 9;
  bird.destination.set(Math.cos(angle) * radius, 6.7 + Math.random() * 2.4, -3 + Math.sin(angle) * radius * .8);
  if (bird.destination.distanceTo(bird.root.position) < 4) {
    bird.destination.x *= -1;
    bird.destination.z = -6 - bird.destination.z;
  }
  bird.speed = 2 + Math.random() * 1.6;
  bird.legTime = 5 + Math.random() * 4;
}

function flyBird(bird, dt) {
  const { root, wings, destination, velocity, steering } = bird;
  bird.legTime -= dt;
  if (bird.legTime <= 0 || destination.distanceToSquared(root.position) < 1.2) chooseFlightLeg(bird);
  steering.subVectors(destination, root.position).normalize().multiplyScalar(bird.speed);
  steering.y = Math.max(-.85, Math.min(.85, steering.y));
  const previousHeading = root.rotation.y;
  velocity.lerp(steering, 1 - Math.exp(-1.6 * dt));
  root.position.addScaledVector(velocity, dt);
  root.rotation.y = Math.atan2(velocity.x, velocity.z);
  const turn = root.rotation.y - previousHeading;
  const bank = -Math.sin(turn) * 8;
  root.rotation.z = lerp(root.rotation.z, Math.max(-.38, Math.min(.38, bank)), 1 - Math.exp(-5 * dt));

  bird.wingTime -= dt;
  if (bird.wingTime <= 0) {
    bird.gliding = !bird.gliding;
    bird.wingTime = (bird.gliding ? .9 : 1.8) + Math.random() * 1.7;
  }
  bird.flap += dt * 9;
  const wingAngle = bird.gliding ? .07 : Math.sin(bird.flap) * .48;
  wings.forEach((wing, side) => {
    wing.rotation.z = lerp(wing.rotation.z, (side ? 1 : -1) * wingAngle, 1 - Math.exp(-16 * dt));
  });
}

// All visible pieces use the park's existing geometry and material batches.
export function createParkActivities(group, part, dog, visitor, gardener, fruitTrees) {
  const meetPair = createEncounter(), meetGardener = createEncounter();
  const play = createFetchGame(group, part, dog, visitor, stride);
  const tendPlants = createGardener(group, part, gardener);
  const feeding = createBirdFeeding(group, part, fruitTrees, chooseFlightLeg);

  const birds = Array.from({ length: 4 }, (_, i) => {
    const root = new Group(); root.name = `Pássaro robótico ${i + 1}`;
    root.userData = { parkBird: true, activity: 'fly' }; group.add(root);
    part(root, i % 2 ? 4 : 0, [.24, .25, .65], [0, 0, 0]);
    const head = new Group(); head.position.z = .16; root.add(head);
    part(head, 3, [.13, .1, .24], [0, .02, .26]);
    part(head, 2, [.26, .07, .13], [0, .11, -.01]);
    part(root, 1, [.35, .07, .3], [0, 0, -.4]);
    for (const side of [-1, 1]) part(root, 3, [.07, .06, .19], [side * .075, -.16, .04]);
    const wings = [-1, 1].map(side => {
      const wing = new Group(); wing.position.x = side * .12; root.add(wing);
      part(wing, i % 2 ? 0 : 4, [.85, .07, .38], [side * .42, 0, -.05]);
      part(wing, 2, [.3, .04, .4], [side * .75, 0, -.05]);
      return wing;
    });
    const angle = i * Math.PI / 2;
    root.position.set(Math.cos(angle) * 9, 6.9 + i * .45, -3 + Math.sin(angle) * 7);
    const bird = { root, head, wings, destination: new Vector3(), velocity: new Vector3(), steering: new Vector3(), wingTime: 1 + i * .4, flap: i, gliding: false, hunger: .34 + i * .073 };
    chooseFlightLeg(bird);
    bird.velocity.subVectors(bird.destination, root.position).setY(0).normalize().multiplyScalar(bird.speed);
    root.rotation.y = Math.atan2(bird.velocity.x, bird.velocity.z);
    return bird;
  });

  function stride(actor, time, walking) {
    const swing = walking ? Math.sin(time * 9) * .4 : 0;
    actor.body.position.y = walking ? Math.abs(swing) * .06 : 0;
    actor.limbs.forEach((limb, i) => { limb.rotation.x = swing * (i === 0 || i === 3 ? 1 : -1); });
  }
  function greet(robot, player, elapsed, dt) {
    const waving = elapsed < 1.5;
    robot.root.userData.reaction = waving ? 'greet' : 'wait';
    stride(robot, elapsed, false);
    turnToward(robot.body, robot.root, player, Math.PI, dt);
    const arm = robot.limbs[1];
    const raise = waving ? Math.min(1, elapsed * 6, (1.5 - elapsed) * 6) : 0;
    arm.rotation.z = (-2.1 + Math.sin(elapsed * 14) * .23) * raise;
    arm.rotation.x = -.3 * raise;
  }
  tendPlants(0, false);
  return {
    update(dt, player) {
      // Keep the ball and both actors on the same paused timeline during a greeting.
      const pairDistance = Math.min(distanceTo(player, dog.root), distanceTo(player, visitor.root));
      const pairVisit = meetPair(pairDistance, dt);
      if (pairVisit === null) {
        play(dt);
      } else {
        greet(visitor, player, pairVisit, dt);
        dog.root.userData.reaction = 'watch';
        stride(dog, pairVisit, false);
        // Keep the dog's muzzle aligned with the ball while it is carrying it.
        if (!['return', 'keep'].includes(dog.root.userData.activity)) turnToward(dog.head, dog.root, player, 1.05, dt);
        dog.tail.rotation.y = Math.sin(pairVisit * 13) * .42;
      }
      const gardenVisit = meetGardener(distanceTo(player, gardener.root), dt);
      tendPlants(dt, gardenVisit !== null);
      if (gardenVisit !== null) greet(gardener, player, gardenVisit, dt);
      feeding.grow(dt);
      for (const bird of birds) if (!feeding.update(bird, dt)) flyBird(bird, dt);
    },
  };
}
