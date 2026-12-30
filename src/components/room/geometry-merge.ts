import type * as THREE from 'three';
import type { ThreeNamespace } from './room-types';

export interface MergeGeometryPart {
  readonly geometry: THREE.BufferGeometry;
  readonly matrix?: THREE.Matrix4;
}

/**
 * Merges static BufferGeometries (with optional transforms) into a single BufferGeometry
 * with normalized position, normal, and uv attributes so architectural motifs share one draw call.
 */
export function mergeStaticGeometries(
  three: ThreeNamespace,
  parts: readonly MergeGeometryPart[]
): THREE.BufferGeometry {
  const prepared: THREE.BufferGeometry[] = [];
  let totalVertices = 0;

  for (const part of parts) {
    const nonIndexed = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
    if (part.matrix) {
      nonIndexed.applyMatrix4(part.matrix);
    }
    if (!nonIndexed.getAttribute('normal')) {
      nonIndexed.computeVertexNormals();
    }
    const posAttr = nonIndexed.getAttribute('position');
    totalVertices += posAttr.count;
    prepared.push(nonIndexed);
  }

  const positions = new Float32Array(totalVertices * 3);
  const normals = new Float32Array(totalVertices * 3);
  const uvs = new Float32Array(totalVertices * 2);

  let offset = 0;
  for (const geo of prepared) {
    const posAttr = geo.getAttribute('position');
    const normAttr = geo.getAttribute('normal');
    const uvAttr = geo.getAttribute('uv');
    const count = posAttr.count;

    for (let i = 0; i < count; i += 1) {
      const dst3 = (offset + i) * 3;
      const dst2 = (offset + i) * 2;
      positions[dst3] = posAttr.getX(i);
      positions[dst3 + 1] = posAttr.getY(i);
      positions[dst3 + 2] = posAttr.getZ(i);
      normals[dst3] = normAttr.getX(i);
      normals[dst3 + 1] = normAttr.getY(i);
      normals[dst3 + 2] = normAttr.getZ(i);
      uvs[dst2] = uvAttr ? uvAttr.getX(i) : 0;
      uvs[dst2 + 1] = uvAttr ? uvAttr.getY(i) : 0;
    }

    offset += count;
    geo.dispose();
  }

  for (const part of parts) {
    part.geometry.dispose();
  }

  const merged = new three.BufferGeometry();
  merged.setAttribute('position', new three.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new three.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new three.BufferAttribute(uvs, 2));
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Merges static BufferGeometries while keeping indexed topology intact (`Uint16Array` up to
 * 65,535 vertices, `Uint32Array` beyond), synthesizing sequential indices only for un-indexed
 * inputs and preserving optional `color` attributes cleanly for lower VRAM & better cache reuse.
 */
export function mergeIndexedGeometries(
  three: ThreeNamespace,
  parts: readonly MergeGeometryPart[]
): THREE.BufferGeometry {
  const prepared: THREE.BufferGeometry[] = [];
  let totalVertices = 0;
  let totalIndices = 0;
  let hasAnyColor = false;

  for (const part of parts) {
    const geo = part.geometry.clone();
    if (part.matrix) {
      geo.applyMatrix4(part.matrix);
    }
    if (!geo.getAttribute('normal')) {
      geo.computeVertexNormals();
    }
    if (geo.getAttribute('color')) {
      hasAnyColor = true;
    }
    const posAttr = geo.getAttribute('position');
    totalVertices += posAttr.count;
    totalIndices += geo.index ? geo.index.count : posAttr.count;
    prepared.push(geo);
  }

  const positions = new Float32Array(totalVertices * 3);
  const normals = new Float32Array(totalVertices * 3);
  const uvs = new Float32Array(totalVertices * 2);
  const colors = hasAnyColor ? new Float32Array(totalVertices * 3) : null;
  const indices =
    totalVertices <= 65535 ? new Uint16Array(totalIndices) : new Uint32Array(totalIndices);

  let vertOffset = 0;
  let idxOffset = 0;
  for (const geo of prepared) {
    const posAttr = geo.getAttribute('position');
    const normAttr = geo.getAttribute('normal');
    const uvAttr = geo.getAttribute('uv');
    const colAttr = geo.getAttribute('color');
    const count = posAttr.count;

    for (let i = 0; i < count; i += 1) {
      const dst3 = (vertOffset + i) * 3;
      const dst2 = (vertOffset + i) * 2;
      positions[dst3] = posAttr.getX(i);
      positions[dst3 + 1] = posAttr.getY(i);
      positions[dst3 + 2] = posAttr.getZ(i);
      normals[dst3] = normAttr.getX(i);
      normals[dst3 + 1] = normAttr.getY(i);
      normals[dst3 + 2] = normAttr.getZ(i);
      uvs[dst2] = uvAttr ? uvAttr.getX(i) : 0;
      uvs[dst2 + 1] = uvAttr ? uvAttr.getY(i) : 0;
      if (colors) {
        if (colAttr) {
          colors[dst3] = colAttr.getX(i);
          colors[dst3 + 1] = colAttr.getY(i);
          colors[dst3 + 2] = colAttr.getZ(i);
        } else {
          colors[dst3] = 1;
          colors[dst3 + 1] = 1;
          colors[dst3 + 2] = 1;
        }
      }
    }

    if (geo.index) {
      const srcIdx = geo.index;
      for (let i = 0; i < srcIdx.count; i += 1) {
        indices[idxOffset + i] = srcIdx.getX(i) + vertOffset;
      }
      idxOffset += srcIdx.count;
    } else {
      for (let i = 0; i < count; i += 1) {
        indices[idxOffset + i] = vertOffset + i;
      }
      idxOffset += count;
    }

    vertOffset += count;
    geo.dispose();
  }

  for (const part of parts) {
    part.geometry.dispose();
  }

  const merged = new three.BufferGeometry();
  merged.setAttribute('position', new three.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new three.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new three.BufferAttribute(uvs, 2));
  if (colors) {
    merged.setAttribute('color', new three.BufferAttribute(colors, 3));
  }
  merged.setIndex(new three.BufferAttribute(indices, 1));
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}
