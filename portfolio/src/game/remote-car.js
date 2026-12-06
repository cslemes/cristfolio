import { Group } from 'three';
import { interactionDistance } from './interactions.js';
import { turnTo } from './park-navigation.js';

const route = { x: 9.1, z: -3.15, width: 1.85, length: 1.72 };

export function createRemoteCar(group, target, buildModel) {
  const root = new Group();
  root.name = 'Carrinho de controle remoto';
  group.add(root);
  buildModel(root);
  const collider = {};
  target.interactionBounds = collider;
  let time = 0, angle = Math.PI;

  function pose() {
    root.position.set(route.x + Math.cos(angle) * route.width, .025, route.z + Math.sin(angle) * route.length);
    root.rotation.y = Math.atan2(-Math.cos(angle) * route.length, -Math.sin(angle) * route.width);
    // Keep a destination on the path-facing side for the existing map and scanner.
    target.x = root.position.x - 1.38;
    target.z = root.position.z;
    const cos = Math.abs(Math.cos(root.rotation.y)), sin = Math.abs(Math.sin(root.rotation.y));
    const halfX = .68 * cos + .39 * sin, halfZ = .39 * cos + .68 * sin;
    Object.assign(collider, {
      minX: root.position.x - halfX, maxX: root.position.x + halfX,
      minZ: root.position.z - halfZ, maxZ: root.position.z + halfZ,
    });
  }
  pose();
  return {
    root, collider,
    update(dt, reducedMotion, player) {
      if (reducedMotion || dt <= 0 || (player && interactionDistance(player, target) <= target.radius + .2)) return;
      time += dt;
      angle += dt * (.74 + Math.sin(time * 1.35) * .2);
      pose();
    },
  };
}

export function createRemoteDriver(part, child, car) {
  const { root, body, limbs } = child;
  root.position.set(10.9, 0, 2.55);
  root.scale.setScalar(.76);
  root.rotation.y = Math.PI;
  // Both hands are raised to the same height as the controller.
  limbs[1].rotation.x = limbs[3].rotation.x = -1.28;
  limbs[1].rotation.z = .48;
  limbs[3].rotation.z = -.48;
  const controller = new Group();
  controller.position.set(0, .99, .53);
  body.add(controller);
  part(controller, 1, [.53, .14, .28], [0, 0, 0]);
  part(controller, 2, [.09, .045, .1], [-.16, .09, 0]);
  part(controller, 3, [.085, .045, .085], [.15, .09, 0]);
  part(controller, 1, [.04, .33, .04], [.2, .2, .08], -.25);
  let time = 0;
  return dt => {
    time += dt;
    turnTo(root, car.position, dt);
    const steer = Math.sin(time * 2.8);
    body.rotation.z = steer * .05;
    controller.rotation.z = steer * .14;
    limbs[1].rotation.x = -1.28 + steer * .10;
    limbs[3].rotation.x = -1.28 - steer * .10;
  };
}
