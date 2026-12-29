import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createShapeBatches, createShadowGeometry, createShadowMaterial } from './model-parts.js';

export function createRobot() {
  const group = new THREE.Group();
  group.name = 'Robô explorador';
  const body = new THREE.Group();
  group.add(body);
  const batches = createShapeBatches(body, {
    shell: new RoundedBoxGeometry(1, 1, 1, 2, .415),
    cylinder: new THREE.CylinderGeometry(.5, .5, 1, 12),
    oval: new THREE.SphereGeometry(.5, 20, 12),
    shadow: createShadowGeometry(),
  });
  const shell = new THREE.MeshStandardMaterial({ color: 0xe0f2ff, roughness: .36 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x10192d, roughness: .22, metalness: .22 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xff722e, emissive: 0x8a2406, roughness: .4 });
  const cyan = new THREE.MeshBasicMaterial({ color: 0x63ffff });
  const shadow = createShadowMaterial();
  const part = (parent, material, size, position, rotation) =>
    batches.shape('shell', material, size, position, rotation, parent);
  const { shape } = batches;
  shape('shadow', shadow, [1.9, 1.28, 1], [0, .072, 0], [-Math.PI / 2, 0, 0], group);

  // Chest plate, illuminated badge and rear power pack.
  shape('oval', dark, [.71, .63, .58], [0, .78, 0]);
  shape('oval', shell, [.69, .55, .42], [0, .8, .14]);
  shape('cylinder', orange, [.255, .06, .255], [0, .84, .339], [Math.PI / 2, 0, 0]);
  shape('oval', cyan, [.145, .145, .065], [0, .84, .369]);
  part(body, orange, [.5, .46, .3], [0, .81, -.24]);
  part(body, dark, [.37, .24, .085], [0, .82, -.364]);
  for (const y of [.78, .86]) part(body, cyan, [.21, .038, .035], [0, y, -.399]);

  shape('cylinder', dark, [.36, .21, .36], [0, 1.05, 0]);
  part(body, shell, [1.06, .77, .86], [0, 1.48, 0]);
  part(body, dark, [.94, .57, .41], [0, 1.52, .292], [-.16, 0, 0]);
  part(body, cyan, [.13, .036, .035], [0, 1.43, .476]);
  part(body, dark, [.52, .2, .14], [0, 1.5, -.39]);
  part(body, cyan, [.33, .07, .04], [0, 1.51, -.462]);
  shape('oval', dark, [.18, .14, .18], [.25, 1.8, -.1]);
  shape('cylinder', orange, [.05, .25, .05], [.25, 1.96, -.1]);
  shape('oval', orange, [.215, .215, .215], [.25, 2.1, -.1]);

  const arms = [];
  const legs = [];
  for (const side of [-1, 1]) {
    part(body, cyan, [.112, .185, .05], [side * .19, 1.565, .491], [-.16, 0, 0]);
    shape('oval', orange, [.24, .41, .41], [side * .495, 1.47, 0]);
    shape('oval', dark, [.125, .23, .23], [side * .57, 1.47, 0]);
    const arm = new THREE.Group();
    arm.position.set(side * .39, .92, 0);
    body.add(arm);
    part(arm, orange, [.28, .29, .32], [side * .02, -.04, 0]);
    part(arm, dark, [.17, .29, .18], [side * .06, -.2, .01]);
    part(arm, shell, [.23, .33, .25], [side * .09, -.32, .025]);
    part(arm, dark, [.2, .2, .23], [side * .095, -.51, .05]);
    arms.push(arm);
    const leg = new THREE.Group();
    leg.position.set(side * .19, .51, 0);
    body.add(leg);
    part(leg, dark, [.19, .33, .21], [0, -.08, 0]);
    part(leg, shell, [.245, .31, .285], [0, -.19, 0]);
    part(leg, dark, [.31, .22, .46], [0, -.39, .055]);
    part(leg, orange, [.265, .12, .22], [0, -.37, .185]);
    legs.push(leg);
  }
  batches.finish();

  let positioned = false;
  let disposed = false;
  return {
    group,
    update({ position, moving, time, reducedMotion }) {
      const dx = position.x - group.position.x;
      const dz = position.z - group.position.z;
      if (positioned && moving && (dx || dz)) group.rotation.y = Math.atan2(dx, dz);
      positioned = true;
      group.position.set(position.x, 0, position.z);

      const walking = moving && !reducedMotion;
      const swing = walking ? Math.sin(time * 13) : 0;
      body.position.y = walking ? Math.abs(swing) * .068 : 0;
      for (let i = 0; i < arms.length; i++) {
        const stride = i === 0 ? swing : -swing;
        arms[i].rotation.x = stride * .44;
        legs[i].rotation.x = -stride * .42;
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      batches.dispose();
      for (const material of [shell, dark, orange, cyan, shadow]) material.dispose();
    },
  };
}
