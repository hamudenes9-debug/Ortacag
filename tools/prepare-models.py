#!/usr/bin/env python3
"""Prepare the user-provided Drive assets for the standalone game (optional tooling)."""
from __future__ import annotations

import argparse
import json
import math
import struct
from collections import defaultdict
from pathlib import Path

import numpy as np
from blender_asset_tracer import blendfile

ROOT = Path(__file__).resolve().parent.parent


def pointer(bf, block, field):
    address = block.get(field)
    return bf.dereference_pointer(address) if address else None


def attribute(bf, mesh, name):
    attrs = mesh.get_pointer((b"attribute_storage", b"dna_attributes"))
    for i in range(attrs.count):
        address = attrs.get(b"name", array_index=i)
        if not address:
            continue
        key = bf.dereference_pointer(address).as_string()
        if key != name:
            continue
        storage = bf.dereference_pointer(attrs.get(b"data", array_index=i))
        raw = bf.dereference_pointer(storage.get(b"data"))
        return raw.raw_data()
    raise KeyError(name)


def castle_raw(source: Path, output: Path):
    with blendfile.BlendFile(source) as bf:
        mesh = bf.find_blocks_from_code(b"ME")[0]
        positions = np.frombuffer(attribute(bf, mesh, "position"), dtype="<f4").reshape(-1, 3).copy()
        uv = np.frombuffer(attribute(bf, mesh, "UVMap"), dtype="<f4").reshape(-1, 2).copy()
        corners = np.frombuffer(attribute(bf, mesh, ".corner_vert"), dtype="<i4").copy()
        offsets = np.frombuffer(mesh.get_pointer(b"poly_offset_indices").raw_data(), dtype="<i4").copy()
        assert len(positions) == mesh.get(b"totvert")
        assert len(corners) == mesh.get(b"totloop")
        assert offsets[-1] == len(corners)
        face_sizes = np.diff(offsets)
        assert face_sizes.min() >= 3
        # Blender is Z-up; glTF/Three.js is Y-up.
        positions = positions[:, [0, 2, 1]] * np.array([1, 1, -1], dtype=np.float32)
        # Quantize only for matching identical UVs; preserve the original float values.
        uv_key = np.rint(uv * 100000).astype(np.int32)
        keys = np.column_stack((corners, uv_key)).astype(np.int32)
        unique, first_indices, inverse = np.unique(keys, axis=0, return_index=True, return_inverse=True)
        vertex_positions = np.ascontiguousarray(positions[unique[:, 0]], dtype="<f4")
        vertex_uv = np.ascontiguousarray(uv[first_indices], dtype="<f4")
        indices = []
        starts = offsets[:-1]
        tri = np.flatnonzero(face_sizes == 3)
        indices.append(np.column_stack((inverse[starts[tri]], inverse[starts[tri] + 1], inverse[starts[tri] + 2])).reshape(-1))
        for face in np.flatnonzero(face_sizes > 3):
            start = int(starts[face]); count = int(face_sizes[face])
            for j in range(1, count - 1):
                indices.append(np.array([inverse[start], inverse[start + j], inverse[start + j + 1]], dtype=np.uint32))
        index_array = np.concatenate(indices).astype("<u4")
        output.mkdir(parents=True, exist_ok=True)
        vertex_positions.tofile(output / "castle-positions.bin")
        vertex_uv.tofile(output / "castle-uvs.bin")
        index_array.tofile(output / "castle-indices.bin")
        info = {"vertices": len(vertex_positions), "indices": len(index_array), "faces": len(face_sizes), "face_sizes": {str(int(k)): int(v) for k, v in zip(*np.unique(face_sizes, return_counts=True))}, "bounds": [vertex_positions.min(axis=0).tolist(), vertex_positions.max(axis=0).tolist()], "uv_bounds": [vertex_uv.min(axis=0).tolist(), vertex_uv.max(axis=0).tolist()]}
        (output / "castle-info.json").write_text(json.dumps(info, indent=2))
        print("castle", json.dumps(info))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--castle", type=Path, default=ROOT / ".arena/models/castle/castel/Sans titre.blend")
    parser.add_argument("--out", type=Path, default=ROOT / ".arena/models/processed")
    args = parser.parse_args()
    castle_raw(args.castle, args.out)


if __name__ == "__main__":
    main()
