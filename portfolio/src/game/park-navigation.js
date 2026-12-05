export function turnTo(actor, target, dt) {
  const dx = target.x - actor.position.x, dz = target.z - actor.position.z;
  if (Math.hypot(dx, dz) < .001) return 0;
  const delta = Math.atan2(dx, dz) - actor.rotation.y;
  const angle = Math.atan2(Math.sin(delta), Math.cos(delta));
  actor.rotation.y += Math.sign(angle) * Math.min(Math.abs(angle), dt * 4);
  return Math.abs(angle);
}

export function walkTo(actor, target, speed, dt, reach = 0) {
  const dx = target.x - actor.position.x, dz = target.z - actor.position.z;
  const distance = Math.hypot(dx, dz);
  const angle = turnTo(actor, target, dt);
  if (angle > .8 || distance <= reach) return 0;
  const step = Math.min(distance - reach, speed * dt);
  actor.position.x += dx / distance * step;
  actor.position.z += dz / distance * step;
  return step;
}
