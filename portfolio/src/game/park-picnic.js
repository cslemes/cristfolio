import { Group } from 'three';

export function createPicnic(group, part, couple) {
  const picnic = new Group();
  picnic.name = 'Piquenique do casal';
  picnic.position.set(17.6, 0, 7.7);
  group.add(picnic);
  part(picnic, 1, [3.8, .035, 2.65], [0, .025, 0], 0, 'flat');
  for (let row = 0; row < 5; row++) {
    for (let column = 0; column < 7; column++) {
      part(picnic, (row + column) % 2 ? 5 : 0, [.51, .02, .49], [(column - 3) * .51, .052, (row - 2) * .49], 0, 'flat');
    }
  }

  part(picnic, 3, [.66, .34, .5], [0, .23, -.57]);
  part(picnic, 0, [.62, .05, .43], [0, .41, -.57]);
  for (const side of [-1, 1]) part(picnic, 1, [.06, .26, .07], [side * .22, .51, -.57]);
  part(picnic, 1, [.49, .065, .07], [0, .63, -.57]);
  part(picnic, 0, [.5, .05, .37], [0, .09, .47]);
  for (const x of [-.13, .02, .16]) part(picnic, 3, [.11, .1, .14], [x, .16, .47]);

  couple.forEach(({ root, body, limbs }, i) => {
    const side = i === 0 ? -1 : 1;
    root.position.set(picnic.position.x + side * 1.14, .03, picnic.position.z - .14);
    root.rotation.y = -side * .98;
    body.position.y = -.44;
    for (const index of [0, 2]) limbs[index].rotation.x = -Math.PI / 2;
    part(picnic, i === 0 ? 3 : 4, [.64, .14, .62], [side * 1.14, .13, -.15]);
    part(limbs[3], 0, [.16, .24, .17], [0, -.53, .15]);
    part(limbs[3], 2, [.14, .025, .15], [0, -.402, .15]);
  });

  let time = 0;
  return function update(dt) {
    time += dt;
    couple.forEach(({ body, limbs }, i) => {
      const beat = (time + i * 4) % 8;
      const sip = beat < 2.6 ? Math.sin(Math.PI * beat / 2.6) ** 2 : 0;
      const gesture = beat > 4 && beat < 6 ? Math.sin(Math.PI * (beat - 4) / 2) : 0;
      limbs[3].rotation.x = -.42 - 1.34 * sip;
      limbs[3].rotation.z = -.24 * sip;
      limbs[1].rotation.x = -.25 - .42 * gesture;
      limbs[1].rotation.z = -.2 - .3 * gesture;
      body.rotation.y = Math.sin(time * 1.4 + i * Math.PI) * .09;
    });
  };
}
