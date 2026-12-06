export function interactionDistance(position, target) {
  const box = target.interactionBounds;
  if (!box) return Math.hypot(position.x - target.x, position.z - target.z);
  const dx = Math.max(box.minX - position.x, position.x - box.maxX, 0);
  const dz = Math.max(box.minZ - position.z, position.z - box.maxZ, 0);
  return Math.hypot(dx, dz);
}

export function nearestTarget(position, targets) {
  let nearest = null;
  let nearestDistance = Infinity;
  for (const target of targets) {
    const distance = interactionDistance(position, target);
    if (distance > target.radius) continue;
    if (nearest === null || distance < nearestDistance ||
        (distance === nearestDistance && target.id < nearest.id)) {
      nearest = target;
      nearestDistance = distance;
    }
  }
  return nearest;
}
