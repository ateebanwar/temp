import type * as THREE from 'three';

/**
 * Freezes `matrixAutoUpdate = false` on a strictly static mesh after baking its local matrix.
 * Use explicitly on static architecture/furniture meshes so zero dynamic doors, clock hands,
 * lock wheels, particles, or interactive props can ever be frozen by mistake.
 */
export function freezeStaticMesh(mesh: THREE.Object3D): void {
  mesh.updateMatrix();
  mesh.matrixAutoUpdate = false;
}

/**
 * Freezes all meshes tagged with `userData.staticArch === true` inside a subtree.
 */
export function freezeTaggedStaticMeshes(root: THREE.Object3D): number {
  root.updateMatrixWorld(true);
  let count = 0;
  root.traverse((node) => {
    if (
      (node as THREE.Mesh).isMesh &&
      node.userData &&
      (node.userData as { staticArch?: boolean }).staticArch === true
    ) {
      node.updateMatrix();
      node.matrixAutoUpdate = false;
      count += 1;
    }
  });
  return count;
}
