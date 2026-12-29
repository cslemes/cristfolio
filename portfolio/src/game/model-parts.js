import * as THREE from 'three';

// Fixed parts can share a draw call as long as they move with the same parent.
export function createShapeBatches(group, geometries) {
  const batches = new Map();
  const transform = new THREE.Object3D();
  const instances = [];

  function shape(geometry, material, size, position, rotation = [0, 0, 0], parent = group) {
    transform.position.set(...position);
    transform.rotation.set(...rotation);
    transform.scale.set(...size);
    transform.updateMatrix();
    const key = `${parent.uuid}:${geometry}:${material.uuid}`;
    if (!batches.has(key)) batches.set(key, { geometry: geometries[geometry], material, matrices: [], parent });
    batches.get(key).matrices.push(transform.matrix.clone());
  }

  function finish() {
    for (const { geometry, material, matrices, parent } of batches.values()) {
      const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
      mesh.receiveShadow = material.isMeshStandardMaterial === true;
      matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
      mesh.computeBoundingSphere();
      parent.add(mesh);
      instances.push(mesh);
    }
    batches.clear();
  }

  function dispose() {
    instances.forEach(mesh => mesh.dispose());
    Object.values(geometries).forEach(geometry => geometry.dispose());
  }
  return { shape, finish, dispose };
}

// Interpolate opacity from the center to the rim without a shadow map.
export function createShadowGeometry() {
  const geometry = new THREE.CircleGeometry(.5, 20);
  const colors = new THREE.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count * 4), 4);
  for (let i = 0; i < colors.count; i++) colors.setXYZW(i, 1, 1, 1, i === 0 ? 1 : 0);
  geometry.setAttribute('color', colors);
  return geometry;
}

export function createShadowMaterial() {
  return new THREE.MeshBasicMaterial({
    color: 0x091b2a, vertexColors: true, opacity: .6, transparent: true, depthWrite: false,
  });
}
