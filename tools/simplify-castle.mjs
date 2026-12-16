import fs from 'node:fs';
import path from 'node:path';
import { MeshoptSimplifier } from 'meshoptimizer';

const dir = path.resolve(process.argv[2] || '.arena/models/processed');
const target = Number(process.argv[3] || 90000);
const read = (name, Type) => {
  const buffer = fs.readFileSync(path.join(dir, name));
  return new Type(buffer.buffer, buffer.byteOffset, buffer.byteLength / Type.BYTES_PER_ELEMENT);
};
await MeshoptSimplifier.ready;
const positions = read('castle-positions.bin', Float32Array);
const uv = read('castle-uvs.bin', Float32Array);
const indices = read('castle-indices.bin', Uint32Array);
const [simplified, error] = MeshoptSimplifier.simplifyWithAttributes(indices, positions, 3, uv, 2, [0.5, 0.5], null, target, 0.025, ['Permissive', 'Prune']);
const [remap, count] = MeshoptSimplifier.compactMesh(simplified);
const compactPositions = new Float32Array(count * 3);
const compactUV = new Float32Array(count * 2);
for (let i = 0; i < remap.length; i++) {
  if (remap[i] === 0xffffffff) continue;
  const dest = remap[i];
  compactPositions.set(positions.subarray(i * 3, i * 3 + 3), dest * 3);
  compactUV.set(uv.subarray(i * 2, i * 2 + 2), dest * 2);
}
// compactMesh remaps the index buffer in place and returns the old-to-new vertex map.
fs.writeFileSync(path.join(dir, 'castle-simplified-positions.bin'), Buffer.from(compactPositions.buffer));
fs.writeFileSync(path.join(dir, 'castle-simplified-uvs.bin'), Buffer.from(compactUV.buffer));
fs.writeFileSync(path.join(dir, 'castle-simplified-indices.bin'), Buffer.from(simplified.buffer, simplified.byteOffset, simplified.byteLength));
fs.writeFileSync(path.join(dir, 'castle-simplified-info.json'), JSON.stringify({vertices: count, indices: simplified.length, triangles: simplified.length / 3, error}, null, 2));
console.log(JSON.stringify({inputVertices: positions.length / 3, inputTriangles: indices.length / 3, vertices: count, triangles: simplified.length / 3, error}));
