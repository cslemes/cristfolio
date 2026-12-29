import { Group } from 'three';

export function createGeese(group, part) {
  const lakeCenterX = 16.7;
  const geese = Array.from({ length: 3 }, (_, index) => {
    const root = new Group();
    root.name = `Ganso robótico ${index + 1}`;
    root.userData.parkGoose = true;
    group.add(root);
    const body = new Group();
    root.add(body);
    part(body, 0, [.61, .43, .93], [0, .055, -.06], 0, 'oval');
    for (const side of [-1, 1]) {
      part(body, 4, [.19, .25, .66], [side * .24, .12, -.13], .15, 'oval');
      part(body, 2, [.055, .045, .25], [side * .32, .13, -.17]);
    }
    part(body, 0, [.33, .12, .3], [0, .14, -.55], -.3);
    const neck = new Group();
    neck.position.set(0, .1, .23);
    body.add(neck);
    part(neck, 0, [.19, .44, .19], [0, .22, 0], -.15);
    part(neck, 0, [.31, .29, .38], [0, .48, .09], 0, 'oval');
    part(neck, 3, [.18, .09, .24], [0, .44, .3]);
    part(neck, 1, [.28, .065, .11], [0, .515, .15]);
    const wake = [-1, 1].map(side => {
      const streak = part(root, 2, [.045, .012, .55], [side * .23, 0, -.58]);
      streak.rotation.y = -side * .38;
      return streak;
    });
    return { root, body, neck, wake, phase: index * Math.PI * 2 / 3, index };
  });

  let time = 0;
  function update(dt) {
    time += dt;
    for (const { root, body, neck, wake, phase, index } of geese) {
      const angle = phase + time * .38 + Math.sin(time * .8 + phase) * .15;
      root.position.set(lakeCenterX + Math.cos(angle) * .94, .17, Math.sin(angle) * 2.3);
      root.rotation.y = Math.atan2(-Math.sin(angle) * .94, Math.cos(angle) * 2.3);
      body.position.y = .068 + Math.sin(time * 5 + phase) * .027;
      const peck = (time + index * 2.6) % 9;
      neck.rotation.x = peck < 1.15 ? Math.sin(peck * Math.PI / 1.15) ** 2 * 1.15 : .06 * Math.sin(time * 3 + phase);
      for (const streak of wake) streak.scale.z = .48 + Math.sin(time * 5 + phase) * .1;
    }
  }
  update(0);
  return update;
}
