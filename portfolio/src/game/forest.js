import { targets, spawn } from './layout.js';

// Static, instanced scenery. Keep tall foliage outside the playable clearing.
export function buildForest(builder, palette) {
  const { box, shape, material } = builder;
  const { pavement, road, shell, cyan, orange, soil, green } = palette;
  const bark = material(0x675746);
  const moss = material(0x7d9655);
  const water = material(0x2899ae);
  water.roughness = .2;
  const waterLight = material(0x89c9cf, true);
  const leaves = [
    [0x398457, 0x8dcc58], [0x176f66, 0x40c394],
    [0xc57337, 0xffc452], [0x32677a, 0x69baba],
  ].map(pair => pair.map(color => material(color)));
  for (const pair of leaves) for (const layer of pair) {
    layer.vertexColors = true;
    layer.roughness = .96;
  }
  const flowers = [0xe5afff, 0xff9377, 0xffdf78].map(color => material(color, true));
  const colliders = [{ minX: 14.05, maxX: 19.35, minZ: -4.15, maxZ: 4.15 }];
  let seed = 891;
  const random = () => ((seed = seed * 16807 % 2147483647) - 1) / 2147483646;

  // Flat paths preserve the game's planar movement and its existing targets.
  for (const { x, z, kind } of targets) {
    if (kind !== 'project') continue;
    const angle = Math.atan2(x, z);
    const length = Math.hypot(x, z);
    const steps = Math.ceil((length - 2) / 1.36);
    const stride = (length - 2) / steps;
    for (let i = 0; i < steps; i++) {
      const t = (2 + stride * (i + .5)) / length;
      shape('paver', pavement, [2.22, .05, stride - .035], [x * t, .002, z * t], [0, angle, 0]);
    }
    const dx = Math.cos(angle) * 1.23, dz = -Math.sin(angle) * 1.23;
    box(road, [.085, .035, length - 2], [x * .6 + dx, .03, z * .6 + dz], [0, angle, 0]);
    for (const t of [.35, .55, .75, .95]) {
      box(road, [.24, .13, .32], [x * t + dx, .06, z * t + dz], [0, angle, 0]);
      box(cyan, [.13, .025, .18], [x * t + dx, .14, z * t + dz], [0, angle, 0]);
    }
  }
  for (let z = 3; z <= 19; z += 1.5) shape('paver', pavement, [2.36, .05, 1.455], [0, .002, z]);
  shape('disc', pavement, [6.8, .035, 6.8], [0, .018, 0]);
  shape('disc', road, [5.9, .02, 5.9], [0, .045, 0]);
  shape('disc', pavement, [4.45, .01, 4.45], [0, .061, 0]);
  shape('ring', cyan, [4.9, 4.9, .4], [0, .065, 0], [-Math.PI / 2, 0, 0]);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    box(shell, [.25, .02, .5], [Math.sin(a) * 2.7, .065, Math.cos(a) * 2.7], [0, a, 0]);
  }
  shape('disc', pavement, [1.8, .025, 1.8], [spawn.x, .03, spawn.z]);

  // A shallow, curved stone rim keeps the swimming route inside the water.
  shape('rounded', pavement, [5.3, .36, 8.3], [16.7, -.03, 0]);
  shape('rounded', water, [4.87, .21, 7.85], [16.7, .057, 0]);
  for (let i = 0; i < 18; i++) {
    const a = i * 2.4, radius = .8 * Math.sqrt(i / 18);
    shape('oval', waterLight, [.26 + random() * .55, .012, .046],
      [16.7 + Math.cos(a) * radius * 2.38, .165, Math.sin(a) * radius * 3.8]);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4;
      shape('oval', green, [.55, .05, .45], [16.7 + side * (.67 + .49 * Math.cos(a)), .175, side * (3 + .33 * Math.sin(a))]);
    }
    shape('leaf', flowers[0], [.32, .25, .32], [16.7 + side * .71, .26, side * 3.2]);
  }

  const fruitTrees = [];
  function tree(x, z, height, index, producesFruit = false) {
    const [foliage, tips] = leaves[index % leaves.length];
    const angle = x * .73 + z * .21;
    builder.shadow(x + .5, .009, z - .24, 5.6, 4.1);
    builder.shadow(x, .01, z, 2.1, 1.7);
    shape('trunk', bark, [.63, height * .72, .63], [x, height * .36, z]);
    for (let k = 0; k < 3; k++) {
      const a = angle + k * Math.PI * 2 / 3;
      const dx = Math.cos(a), dz = Math.sin(a);
      const span = height * (.26 + k * .017);
      const y = height * (.57 + k * .056);
      shape('trunk', bark, [.29, span * 1.32, .29],
        [x + dx * span * .45, y - .6, z + dz * span * .45], [0, -a, -.82]);
      shape('canopy', foliage, [height * .66, height * .47, height * .57],
        [x + dx * span, y, z + dz * span], [0, -a, .16]);
      shape('canopy', tips, [1.36, .94, 1.24],
        [x + dx * span * 1.12, y + .56, z + dz * span * 1.12], [0, -a, .22]);
    }
    // Keep the highest cluster directly under the fruit and landing perch.
    shape('canopy', tips, [height * .76, height * .54, height * .68],
      [x, height * .79, z], [0, angle, 0]);
    for (const side of [-1, 1]) {
      shape('canopy', foliage, [1.15, .75, 1], [x + side * .75, .24, z - .25], [0, angle, .15]);
      shape('leaf', moss, [.74, .51, .67], [x + side * 1.19, .18, z + .08]);
    }
    if (index % 4 === 0) {
      shape('cylinder', road, [.7, .55, .7], [x, .7, z]);
      box(cyan, [.1, .22, .05], [x, .75, z + .36]);
    }
    if (producesFruit) fruitTrees.push({ x, y: height * 1.06, z });
  }
  // Finite groves on the decorative margin; shadows also fit on the island.
  for (const [index, [x, z]] of [[-12, -21], [0, -24], [12, -21], [-23, -5], [23, -5], [-22, 8], [22, 8]].entries()) {
    tree(x, z, 3.8 + (index % 3) * .35, index);
  }
  for (const [index, [x, z, producesFruit]] of [[-17, -15, true], [-17, -1, true], [-21, 12], [17, -15, true], [21.2, 13.3], [-5, -17, true], [5, -17, true]].entries()) {
    tree(x, z, 3.8, index, producesFruit);
    colliders.push({ minX: x - .35, maxX: x + .35, minZ: z - .35, maxZ: z + .35 });
  }
  // Rocks and old sensors are beyond the playable bounds.
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * Math.PI * 2;
    const x = Math.cos(a) * 24.7, z = Math.sin(a) * 24.7;
    if (Math.abs(x) < 21 && Math.abs(z) < 21) continue;
    shape('leaf', i % 3 ? pavement : soil, [1.3 + random(), .7 + random(), 1.7], [x, .25, z], [0, a, .15]);
  }
  for (const [x, z] of [[-21, -12], [21, -12], [-24, 3]]) {
    shape('cylinder', road, [.7, 3, .7], [x, 1.5, z]);
    shape('hex', shell, [1, .6, 1], [x, 3, z]);
    shape('hex', cyan, [.75, .12, .75], [x, 3.37, z]);
    box(bark, [.13, 3, .14], [x + .35, 1.5, z], [0, 0, -.12]);
  }
  for (const side of [-1, 1]) {
    shape('cylinder', road, [1.09, 2.55, 1.09], [side * 4, 1.27, -23]);
    shape('cylinder', shell, [1.23, .68, 1.23], [side * 4, 2.28, -23]);
  }
  shape('arch', shell, [8, 8, 3], [0, 2.56, -23]);
  shape('arch', cyan, [7.4, 7.4, 1.6], [0, 2.56, -22.95]);
  shape('oval', road, [3, 1.6, 1.5], [-23, .15, 0]);
  shape('oval', moss, [2.2, .74, 1.4], [-23, .8, 0]);
  shape('oval', orange, [.6, .12, .06], [-22.6, .63, .65]);

  // Avoid the central interaction area, paths, terminals and reservoir.
  function clearForPlant(x, z) {
    return Math.hypot(x, z) > 4.5 && Math.abs(x) > 1.8 &&
      Math.abs(Math.abs(x) - Math.abs(z)) > 2.4 &&
      !(x > 13.7 && x < 19.7 && Math.abs(z) < 4.6) &&
      targets.every(t => Math.hypot(x - t.x, z - t.z) > 3.6);
  }
  for (let i = 0; i < 1100; i++) {
    const x = (random() - .5) * 40, z = (random() - .5) * 40;
    if (!clearForPlant(x, z)) continue;
    const h = .18 + random() * .3;
    const angle = random() * 6;
    const blade = i % 3 ? moss : green;
    shape('blade', blade, [.094, h, .085], [x, h / 2, z], [0, angle, .15]);
    shape('blade', blade, [.082, h * .8, .07], [x + .11, h * .35, z], [0, angle, -.48]);
    if (i % 8 === 0) {
      const petals = flowers[i % 3];
      for (let j = 0; j < 5; j++) {
        const a = j * Math.PI * .4 + angle;
        shape('leaf', petals, [.151, .075, .116],
          [x + Math.cos(a) * .094, h + .027, z - Math.sin(a) * .094], [0, a, .35]);
      }
      shape('leaf', orange, [.14, .115, .14], [x, h + .046, z]);
      box(green, [.029, h, .029], [x, h / 2, z]);
    }
  }
  return { colliders, fruitTrees };
}
