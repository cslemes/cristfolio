import { Group } from 'three';
import { walkTo } from './park-navigation.js';
import { interactionDistance } from './interactions.js';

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
  const box = (material, size, position, parent = root, rotation) => builder.shape('paver', material, size, position, rotation, parent);
  const cylinder = (material, size, position, parent = root, rotation) => builder.shape('cylinder', material, size, position, rotation, parent);
  builder.shape('disc', road, [.94, .013, .94], [0, .05, 0], undefined, scanner);
  box(cyan, [.17, .009, .05], [0, .063, .29], scanner);
  box(road, [1.32, .49, .69], [0, .45, .39]);
  box(shade, [1.49, .12, .78], [0, .75, .39]);
  box(shade, [.86, .07, .12], [0, .79, -.13]);
  for (let i = 0; i < 6; i++) box(i % 2 ? shell : orange, [.21, .14, .04], [(i - 2.5) * .21, .62, .75]);

  builder.shadow(0, .07, .15, 2.55, 2.34, root);
  const wheels = [], legs = [];
  for (const side of [-1, 1]) {
    const wheel = new Group(); wheel.position.set(side * .7, .245, .38); root.add(wheel); wheels.push(wheel);
    cylinder(road, [.49, .15, .49], [0, 0, 0], wheel, [0, 0, Math.PI / 2]);
    cylinder(shade, [.33, .16, .33], [0, 0, 0], wheel, [0, 0, Math.PI / 2]);
    box(marking, [.025, .27, .045], [side * .084, 0, 0], wheel);

    const leg = new Group(); leg.position.set(side * .168, .57, -.58); root.add(leg); legs.push(leg);
    builder.shape('rounded', road, [.196, .58, .242], [0, -.207, 0], undefined, leg);
    builder.shape('rounded', shell, [.24, .154, .35], [0, -.47, .045], undefined, leg);
    builder.shape('oval', road, [.3, .3, .3], [side * .324, 1.043, -.484], undefined, root);
    builder.shape('rounded', shell, [.205, .565, .236], [side * .39, .905, -.307], [-.88, 0, side * .126], root);
    builder.shape('oval', road, [.218, .21, .238], [side * .412, .758, -.09], undefined, root);
  }
  const cook = new Group(); root.add(cook);
  const part = (kind, material, size, position, rotation) => builder.shape(kind, material, size, position, rotation, cook);
  part('oval', road, [.55, .29, .43], [0, .609, -.58]);
  part('oval', shell, [.69, .72, .59], [0, .91, -.58]);
  part('oval', orange, [.46, .48, .18], [0, .89, -.33]);
  part('cylinder', road, [.28, .18, .28], [0, 1.26, -.58]);
  part('rounded', shell, [.84, .59, .68], [0, 1.57, -.57]);
  part('rounded', road, [.72, .38, .28], [0, 1.59, -.346], [-.15, 0, 0]);
  for (const side of [-1, 1]) {
    part('oval', cyan, [.1, .135, .05], [side * .15, 1.61, -.202]);
    part('oval', shell, [.34, .39, .47], [side * .209, 2.094, -.57]);
  }
  part('cylinder', shell, [.61, .25, .61], [0, 1.91, -.57]);
  part('oval', shell, [.45, .46, .58], [0, 2.14, -.57]);
  builder.shape('disc', shell, [.72, .036, .72], [0, .83, .4], undefined, root);
  builder.shape('disc', soil, [.64, .075, .64], [0, .879, .4], undefined, root);
  builder.shape('disc', orange, [.54, .028, .54], [0, .93, .4], undefined, root);
  for (let i = 0; i < 6; i++) {
    const angle = i * Math.PI / 3;
    cylinder(pink, [.082, .017, .082], [.17 * Math.sin(angle), .95, .4 + .17 * Math.cos(angle)]);
  }
  const sign = builder.sign('Pizza da praça', 0xf1ca77, 0, 0, .57, 2.84, root);

  const collider = {};
  target.interactionBounds = collider;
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
      const customer = player && interactionDistance(player, target) < target.radius + .3;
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
