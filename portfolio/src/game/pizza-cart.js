import { Group } from 'three';
import { walkTo } from './park-navigation.js';

const stops = [
  { x: -5.38, z: 3, pause: 3 },
  { x: -5.38, z: 12, pause: 2.4 },
  { x: 5.1, z: 12, pause: 2.4 },
  { x: 5.1, z: 9.5, pause: 0 },
  { x: -5.38, z: 9.5, pause: 0 },
];

export function createPizzaCart(group, builder, palette, target) {
  const root = new Group();
  root.name = 'Carrinho de pizza';
  root.position.set(stops[0].x, 0, stops[0].z);
  group.add(root);
  const scanner = new Group();
  group.add(scanner);
  const { road, shade, marking, cyan, shell, orange, soil, pink } = palette;
  const box = (material, size, position, parent = root, rotation) => builder.shape('box', material, size, position, rotation, parent);
  const cylinder = (material, size, position, parent = root, rotation) => builder.shape('cylinder', material, size, position, rotation, parent);
  builder.shape('hex', road, [.94, .013, .94], [0, .05, 0], undefined, scanner);
  box(cyan, [.17, .009, .05], [0, .063, .29], scanner);
  box(road, [1.32, .49, .69], [0, .45, .39]);
  box(shade, [1.49, .12, .78], [0, .75, .39]);
  box(shade, [.86, .07, .12], [0, .79, -.13]);
  for (let i = 0; i < 6; i++) box(i % 2 ? shell : orange, [.21, .14, .04], [(i - 2.5) * .21, .62, .75]);

  const wheels = [], legs = [];
  for (const side of [-1, 1]) {
    const wheel = new Group(); wheel.position.set(side * .7, .245, .38); root.add(wheel); wheels.push(wheel);
    cylinder(road, [.49, .15, .49], [0, 0, 0], wheel, [0, 0, Math.PI / 2]);
    cylinder(shade, [.33, .16, .33], [0, 0, 0], wheel, [0, 0, Math.PI / 2]);
    box(marking, [.025, .27, .045], [side * .084, 0, 0], wheel);

    const leg = new Group(); leg.position.set(side * .19, .52, -.58); root.add(leg); legs.push(leg);
    box(road, [.19, .48, .23], [0, -.24, 0], leg);
    box(shell, [.22, .09, .33], [0, -.46, .04], leg);
    box(shell, [.18, .55, .22], [side * .42, .88, -.31], root, [-.77, 0, 0]);
    box(road, [.19, .14, .2], [side * .4, .74, -.09]);
  }
  const cook = new Group(); root.add(cook);
  box(shell, [.62, .59, .43], [0, .88, -.58], cook);
  box(orange, [.43, .43, .07], [0, .88, -.35], cook);
  box(shell, [.74, .43, .53], [0, 1.44, -.57], cook);
  box(road, [.64, .18, .04], [0, 1.46, -.28], cook);
  for (const side of [-1, 1]) box(cyan, [.1, .085, .045], [side * .15, 1.46, -.25], cook);
  cylinder(shell, [.67, .15, .67], [0, 1.72, -.57], cook);
  cylinder(shell, [.56, .26, .56], [0, 1.9, -.57], cook);
  cylinder(shell, [.72, .036, .72], [0, .83, .4]);
  cylinder(soil, [.64, .075, .64], [0, .879, .4]);
  cylinder(orange, [.54, .028, .54], [0, .93, .4]);
  for (let i = 0; i < 6; i++) {
    const angle = i * Math.PI / 3;
    cylinder(pink, [.082, .017, .082], [.17 * Math.sin(angle), .95, .4 + .17 * Math.cos(angle)]);
  }
  const sign = builder.sign('Pizza da praça', 0xf1ca77, 0, 0, .57, 2.61, root);

  const collider = {};
  let nextStop = 1, pause = stops[0].pause, distance = 0;
  function syncInteraction() {
    target.x = root.position.x + 1.38;
    target.z = root.position.z;
    scanner.position.set(target.x, 0, target.z);
    const sin = Math.abs(Math.sin(root.rotation.y)), cos = Math.abs(Math.cos(root.rotation.y));
    const halfX = .78 * cos + .76 * sin, halfZ = .76 * cos + .78 * sin;
    Object.assign(collider, {
      minX: root.position.x - halfX, maxX: root.position.x + halfX,
      minZ: root.position.z - halfZ, maxZ: root.position.z + halfZ,
    });
  }
  syncInteraction();
  root.userData.activity = 'sell';

  return {
    collider, root, sign,
    update(dt, reducedMotion, player) {
      if (reducedMotion || !Number.isFinite(dt) || dt <= 0) return;
      const step = Math.min(.05, dt);
      const customer = player && (
        Math.hypot(player.x - target.x, player.z - target.z) < 2.8 ||
        Math.hypot(player.x - root.position.x, player.z - root.position.z) < 2.15
      );
      let moved = 0;
      if (!customer) {
        if (pause > 0) pause -= step;
        else {
          const stop = stops[nextStop];
          moved = walkTo(root, stop, 1.45, step);
          if (Math.hypot(root.position.x - stop.x, root.position.z - stop.z) < .035) {
            pause = stop.pause;
            nextStop = (nextStop + 1) % stops.length;
          }
          syncInteraction();
        }
      }
      root.userData.activity = moved ? 'push' : 'sell';
      distance += moved;
      for (const wheel of wheels) wheel.rotation.x = distance / .245;
      const stride = moved ? Math.sin(distance * 10) * .34 : 0;
      legs[0].rotation.x = stride;
      legs[1].rotation.x = -stride;
      cook.position.y = .055 * Math.abs(stride);
    },
  };
}
