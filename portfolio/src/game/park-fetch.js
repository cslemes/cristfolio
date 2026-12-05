import { Group } from 'three';
import { turnTo, walkTo } from './park-navigation.js';

const handlerHome = { x: 4.8, z: 16 };
const dogHome = { x: 6.4, z: 16 };
const release = { x: 5.4, y: 1.35, z: 15.65 };
const distanceTo = (actor, point) => Math.hypot(actor.position.x - point.x, actor.position.z - point.z);
const mix = (a, b, t) => a + (b - a) * t;

export function createFetchGame(group, part, dog, visitor, stride) {
  const ball = new Group();
  ball.name = 'Bola do cachorro';
  group.add(ball);
  part(ball, 3, [.35, .35, .35], [0, 0, 0]);
  part(ball, 2, [.37, .08, .37], [0, 0, 0]);

  let phase = 'pet', elapsed = 0, time = 0, normalReturns = 0;
  let throwPlan, hideout;
  dog.root.position.set(dogHome.x, 0, dogHome.z);
  dog.root.rotation.y = -Math.PI / 2;
  visitor.root.position.set(handlerHome.x, 0, handlerHome.z);
  visitor.root.rotation.y = Math.PI / 2;

  function switchTo(next) {
    phase = next;
    elapsed = 0;
  }

  function startThrow() {
    const force = 2.8 + Math.random() * 3.15;
    const direction = (Math.random() - .5) * .71;
    throwPlan = {
      x: release.x + Math.cos(direction) * force,
      z: release.z + Math.sin(direction) * force,
      airtime: .72 + force * .17,
      height: .72 + force * .24,
    };
    switchTo('throw');
  }

  function keepBallWith(actor, height, forward, side = 0) {
    const { position, rotation } = actor.root;
    ball.position.set(
      position.x + Math.sin(rotation.y) * forward + Math.cos(rotation.y) * side,
      height + actor.body.position.y,
      position.z + Math.cos(rotation.y) * forward - Math.sin(rotation.y) * side,
    );
  }

  function update(dt) {
    elapsed += dt;
    time += dt;
    let dogStep = 0, handlerStep = 0, arm = -.25;
    dog.root.userData.reaction = visitor.root.userData.reaction = 'none';
    dog.head.rotation.y = dog.tail.rotation.y = 0;
    visitor.body.rotation.y = visitor.limbs[1].rotation.z = 0;

    if (phase === 'pet') {
      turnTo(visitor.root, dogHome, dt);
      arm = -1.35 + Math.sin(elapsed * 5) * .15;
      ball.position.set(release.x, release.y, release.z);
      if (elapsed >= 1.8) startThrow();
    } else if (phase === 'throw') {
      turnTo(visitor.root, throwPlan, dt);
      turnTo(dog.root, throwPlan, dt);
      arm = -1.2 - Math.sin(Math.min(1, elapsed / .55) * Math.PI) * 1.15;
      if (elapsed >= .55) switchTo('fetch');
    } else if (phase === 'fetch') {
      const u = Math.min(1, elapsed / throwPlan.airtime);
      ball.position.set(mix(release.x, throwPlan.x, u), mix(release.y, .2, u) + 4 * throwPlan.height * u * (1 - u), mix(release.z, throwPlan.z, u));
      dogStep = walkTo(dog.root, throwPlan, 2.85, dt, .82);
      if (u === 1 && distanceTo(dog.root, throwPlan) < .87) {
        const refuses = normalReturns >= 3 || (normalReturns >= 1 && Math.random() < .32);
        if (refuses) {
          normalReturns = 0;
          hideout = { x: 10.3 + Math.random() * 1.1, z: 16.8 + Math.random() * .65 };
          switchTo('keep');
        } else {
          normalReturns++;
          switchTo('return');
        }
      }
    } else if (phase === 'return') {
      if (distanceTo(dog.root, dogHome) >= .07) dogStep = walkTo(dog.root, dogHome, 2.3, dt);
      else if (turnTo(dog.root, handlerHome, dt) < .2) switchTo('pet');
    } else if (phase === 'keep') {
      dogStep = walkTo(dog.root, hideout, 1.8, dt);
      if (elapsed > 2.6 && distanceTo(dog.root, hideout) < .1) {
        ball.position.set(dog.root.position.x + Math.sin(dog.root.rotation.y) * .74, .2, dog.root.position.z + Math.cos(dog.root.rotation.y) * .74);
        switchTo('recover');
      }
    } else if (phase === 'recover') {
      dogStep = walkTo(dog.root, dogHome, 1.9, dt);
      handlerStep = walkTo(visitor.root, ball.position, 2.2, dt, .75);
      if (distanceTo(visitor.root, ball.position) < .81) switchTo('reset');
    } else if (phase === 'reset') {
      dogStep = walkTo(dog.root, dogHome, 1.9, dt);
      handlerStep = walkTo(visitor.root, handlerHome, 2.25, dt);
      if (distanceTo(visitor.root, handlerHome) < .07 && distanceTo(dog.root, dogHome) < .07) switchTo('pet');
    }

    stride(dog, time, dogStep > 0);
    stride(visitor, time, handlerStep > 0);
    if (phase === 'return' || phase === 'keep') keepBallWith(dog, .88, .98);
    if (phase === 'reset') { keepBallWith(visitor, .96, .27, .4); arm = -1; }
    visitor.limbs[3].rotation.x = arm;
    ball.rotation.y = time * 3;
    dog.root.userData.activity = visitor.root.userData.activity = phase;
  }
  update(0);
  return update;
}
