#!/usr/bin/env python3
"""Build small GLB assets from the Drive models. Optional; the game embeds the result."""
from __future__ import annotations

import argparse
import hashlib
import io
import json
import math
import struct
from collections import defaultdict
from pathlib import Path

import numpy as np
from PIL import Image, ImageEnhance, ImageOps

ROOT = Path(__file__).resolve().parent.parent


class GLB:
    def __init__(self):
        self.binary = bytearray()
        self.doc = {"asset": {"version": "2.0", "generator": "Ortacag model preparation"}, "scene": 0, "scenes": [{"nodes": []}], "nodes": [], "meshes": [], "materials": [], "textures": [], "images": [], "samplers": [{"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 10497}], "bufferViews": [], "accessors": []}
        self.texture_cache = {}

    def view(self, data, target=None):
        while len(self.binary) % 4:
            self.binary.append(0)
        offset = len(self.binary)
        self.binary.extend(data)
        view = {"buffer": 0, "byteOffset": offset, "byteLength": len(data)}
        if target is not None:
            view["target"] = target
        self.doc["bufferViews"].append(view)
        return len(self.doc["bufferViews"]) - 1

    def accessor(self, data, component, kind, target, bounds=False):
        data = np.ascontiguousarray(data)
        view = self.view(data.tobytes(), target)
        item = {"bufferView": view, "componentType": component, "count": len(data), "type": kind}
        if bounds:
            item["min"] = data.min(axis=0).tolist()
            item["max"] = data.max(axis=0).tolist()
        self.doc["accessors"].append(item)
        return len(self.doc["accessors"]) - 1

    def texture(self, path: Path, size: int = 512, quality: int = 82, brightness: float = 1, gamma: float = 1):
        key = (path.resolve(), size, quality, brightness, gamma)
        if key in self.texture_cache:
            return self.texture_cache[key]
        with Image.open(path) as source:
            image = ImageOps.exif_transpose(source).convert("RGB")
            if brightness != 1:
                image = ImageEnhance.Brightness(image).enhance(brightness)
            if gamma != 1:
                lookup = [round(255 * (i / 255) ** gamma) for i in range(256)]
                image = image.point(lookup * 3)
            image.thumbnail((size, size), Image.Resampling.LANCZOS)
            buf = io.BytesIO()
            image.save(buf, format="JPEG", quality=quality, optimize=True, progressive=True)
        data = buf.getvalue()
        digest = hashlib.sha256(data).hexdigest()
        for existing in self.texture_cache.values():
            if existing[1] == digest:
                self.texture_cache[key] = existing
                return existing
        view = self.view(data)
        image_index = len(self.doc["images"])
        self.doc["images"].append({"bufferView": view, "mimeType": "image/jpeg"})
        texture_index = len(self.doc["textures"])
        self.doc["textures"].append({"sampler": 0, "source": image_index})
        result = (texture_index, digest)
        self.texture_cache[key] = result
        return result

    def material(self, name, texture=None, color=(1, 1, 1, 1), roughness=.85, metallic=0, double_sided=True, vertex_colors=False):
        material = {"name": name, "doubleSided": double_sided, "pbrMetallicRoughness": {"baseColorFactor": list(color), "metallicFactor": metallic, "roughnessFactor": roughness}}
        if texture is not None:
            material["pbrMetallicRoughness"]["baseColorTexture"] = {"index": texture[0]}
        self.doc["materials"].append(material)
        return len(self.doc["materials"]) - 1

    def primitive(self, positions, indices, material, uvs=None, colors=None):
        positions = np.ascontiguousarray(positions, dtype="<f4")
        indices = np.ascontiguousarray(indices, dtype="<u4")
        normals = compute_normals(positions, indices)
        attrs = {"POSITION": self.accessor(positions, 5126, "VEC3", 34962, True), "NORMAL": self.accessor(normals, 5126, "VEC3", 34962)}
        if uvs is not None:
            attrs["TEXCOORD_0"] = self.accessor(np.ascontiguousarray(uvs, dtype="<f4"), 5126, "VEC2", 34962)
        if colors is not None:
            attrs["COLOR_0"] = self.accessor(np.ascontiguousarray(colors, dtype="<f4"), 5126, "VEC3", 34962)
        if indices.max(initial=0) < 65535:
            indices = indices.astype("<u2")
            component = 5123
        else:
            component = 5125
        primitive = {"attributes": attrs, "indices": self.accessor(indices, component, "SCALAR", 34963), "material": material}
        return primitive

    def mesh(self, name, primitives):
        mesh_index = len(self.doc["meshes"])
        self.doc["meshes"].append({"name": name, "primitives": primitives})
        node_index = len(self.doc["nodes"])
        self.doc["nodes"].append({"name": name, "mesh": mesh_index})
        self.doc["scenes"][0]["nodes"].append(node_index)

    def write(self, path: Path):
        self.doc["buffers"] = [{"byteLength": len(self.binary)}]
        json_data = json.dumps(self.doc, ensure_ascii=False, separators=(",", ":")).encode()
        json_data += b" " * (-len(json_data) % 4)
        binary = bytes(self.binary) + b"\0" * (-len(self.binary) % 4)
        total = 12 + 8 + len(json_data) + 8 + len(binary)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(struct.pack("<III", 0x46546C67, 2, total) + struct.pack("<II", len(json_data), 0x4E4F534A) + json_data + struct.pack("<II", len(binary), 0x004E4942) + binary)
        print(path.name, path.stat().st_size, "bytes", len(self.doc["meshes"]), "meshes")


def compute_normals(positions, indices):
    normals = np.zeros_like(positions)
    triangles = indices.reshape(-1, 3)
    a = positions[triangles[:, 0]]
    b = positions[triangles[:, 1]]
    c = positions[triangles[:, 2]]
    cross = np.cross(b - a, c - a)
    np.add.at(normals, triangles[:, 0], cross)
    np.add.at(normals, triangles[:, 1], cross)
    np.add.at(normals, triangles[:, 2], cross)
    lengths = np.linalg.norm(normals, axis=1)
    normals[lengths > 1e-12] /= lengths[lengths > 1e-12, None]
    normals[lengths <= 1e-12] = [0, 1, 0]
    return normals.astype("<f4")


def normalize(positions, target, axis="height", center=True):
    minimum = positions.min(axis=0)
    maximum = positions.max(axis=0)
    size = maximum - minimum
    if axis == "width":
        scale = target / max(size[0], size[2])
    else:
        scale = target / size[1]
    origin = np.array([(minimum[0] + maximum[0]) / 2, minimum[1], (minimum[2] + maximum[2]) / 2], dtype=np.float32)
    return (positions - origin) * scale


def castle(processed: Path, texture: Path, output: Path):
    positions = np.fromfile(processed / "castle-simplified-positions.bin", dtype="<f4").reshape(-1, 3)
    uv = np.fromfile(processed / "castle-simplified-uvs.bin", dtype="<f4").reshape(-1, 2)
    indices = np.fromfile(processed / "castle-simplified-indices.bin", dtype="<u4")
    positions = normalize(positions, 28, "width")
    glb = GLB()
    material = glb.material("castle-stone", glb.texture(texture, 1024, 84, 1.6, .75), roughness=.92)
    glb.mesh("castle", [glb.primitive(positions, indices, material, uv)])
    glb.write(output / "castle.glb")


def houses(source: Path, textures: Path, output: Path):
    vertices = [None]
    uvs = [None]
    groups = defaultdict(lambda: defaultdict(list))
    group = ""
    material = ""
    for line in source.read_text(errors="replace").splitlines():
        parts = line.split()
        if not parts:
            continue
        if parts[0] == "v":
            vertices.append(tuple(map(float, parts[1:4])))
        elif parts[0] == "vt":
            uvs.append(tuple(map(float, parts[1:3])))
        elif parts[0] == "g":
            group = parts[1] if len(parts) > 1 else "default"
        elif parts[0] == "usemtl":
            material = parts[1]
        elif parts[0] == "f":
            face = []
            for entry in parts[1:]:
                values = entry.split("/")
                vi = int(values[0]); vi = vi if vi > 0 else len(vertices) + vi
                ti = int(values[1]) if len(values) > 1 and values[1] else 0
                if ti < 0:
                    ti = len(uvs) + ti
                face.append((vi, ti))
            for i in range(1, len(face) - 1):
                groups[group][material].extend((face[0], face[i], face[i + 1]))
    names = {"home1": "house_home1", "home_cit1": "house_home_cit1", "home_cit_1": "house_home_cit_1", "home_cit_2": "house_home_cit_2", "ljv2": "house_ljv2", "_______": "house_tower"}
    targets = {"home1": 6.8, "home_cit1": 6.2, "home_cit_1": 6.5, "home_cit_2": 7.3, "ljv2": 6.0, "_______": 10.0}
    texture_files = {"door_w": "door_w.jpg", "home_k": "home_k.jpg", "home_s": "home_s.jpg", "roof": "roof.jpg", "tower": "tower.jpg", "window": "window.png", "wood": "wood.jpg"}
    glb = GLB()
    materials = {}
    for material in sorted(set(m for g in groups.values() for m in g)):
        if material == "door_m":
            materials[material] = glb.material("door-metal", color=(.14, .10, .07, 1), roughness=.62, metallic=.25)
        else:
            texture = glb.texture(textures / texture_files[material], 512, 80) if material in texture_files else None
            materials[material] = glb.material(material, texture, roughness=.9)
    for group, material_faces in groups.items():
        if group not in names:
            continue
        used = {vi for faces in material_faces.values() for vi, _ in faces}
        all_positions = np.array([vertices[vi] for vi in used], dtype=np.float32)
        minimum = all_positions.min(axis=0); maximum = all_positions.max(axis=0)
        scale = targets[group] / (maximum[1] - minimum[1])
        origin = np.array([(minimum[0] + maximum[0]) / 2, minimum[1], (minimum[2] + maximum[2]) / 2], dtype=np.float32)
        primitives = []
        for material, faces in sorted(material_faces.items()):
            pairs = {}; positions = []; texture_coords = []; indices = []
            for vi, ti in faces:
                key = (vi, ti)
                if key not in pairs:
                    pairs[key] = len(pairs)
                    positions.append((np.array(vertices[vi], dtype=np.float32) - origin) * scale)
                    texture_coords.append(uvs[ti] if ti else (0, 0))
                indices.append(pairs[key])
            primitives.append(glb.primitive(positions, indices, materials[material], texture_coords if material in texture_files else None))
        glb.mesh(names[group], primitives)
    glb.write(output / "houses.glb")


def grass(source: Path, output: Path):
    vertices = [None]
    curves = []
    current = []
    previous = None
    for line in source.read_text(errors="replace").splitlines():
        parts = line.split()
        if not parts:
            continue
        if parts[0] == "v":
            vertices.append(tuple(map(float, parts[1:4])))
        elif parts[0] == "l":
            a, b = map(int, parts[1:3])
            if a != previous:
                if len(current) > 1:
                    curves.append(current)
                current = [a]
            current.append(b)
            previous = b
    if len(current) > 1:
        curves.append(current)
    buckets = defaultdict(list)
    for i, curve in enumerate(curves):
        points = np.array([vertices[j] for j in curve], dtype=np.float32)
        base = points[0]
        if np.max(points[:, 1]) - np.min(points[:, 1]) < .08:
            continue
        key = (int((base[0] + 3) / 1.1), int((base[2] + 3) / 1.1))
        buckets[key].append((i, points))
    selected = []
    for key in sorted(buckets):
        items = buckets[key]
        step = max(1, len(items) // 9)
        selected.extend(items[::step][:9])
    positions = []; colors = []; indices = []
    for index, points in selected:
        angle = ((index * 2654435761) % 360) * math.pi / 180
        direction = np.array([math.cos(angle), 0, math.sin(angle)], dtype=np.float32)
        for j, point in enumerate(points):
            t = j / (len(points) - 1)
            width = .038 * (1 - t) ** .75 + .004
            base = np.array([.23, .35, .13], dtype=np.float32)
            tip = np.array([.53, .67, .28], dtype=np.float32)
            color = base * (1 - t) + tip * t
            if index % 7 == 0:
                color *= [1.03, .92, .86]
            p = point.copy(); p[1] = max(p[1], -.04)
            start = len(positions)
            positions.extend((p - direction * width, p + direction * width))
            colors.extend((color, color))
            if j:
                indices.extend((start - 2, start - 1, start, start - 1, start + 1, start))
    glb = GLB()
    material = glb.material("wild-grass", roughness=1, double_sided=True, vertex_colors=True)
    glb.mesh("grass_patch", [glb.primitive(positions, indices, material, colors=colors)])
    glb.write(output / "grass.glb")
    print("grass blades", len(selected), "source", len(curves))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--processed", type=Path, default=ROOT / ".arena/models/processed")
    parser.add_argument("--houses", type=Path, default=ROOT / ".arena/models/houses/fh_obj.obj")
    parser.add_argument("--house-textures", type=Path, default=ROOT / ".arena/models/houses/tex")
    parser.add_argument("--castle-texture", type=Path, default=ROOT / ".arena/models/castle/castel/texture_chateau_plus_claire_uv_conserve.png")
    parser.add_argument("--grass", type=Path, default=ROOT / "google_drive/Wild+Grass+Lawn+.obj")
    parser.add_argument("--out", type=Path, default=ROOT / ".arena/models/optimized")
    args = parser.parse_args()
    castle(args.processed, args.castle_texture, args.out)
    houses(args.houses, args.house_textures, args.out)
    grass(args.grass, args.out)


if __name__ == "__main__":
    main()
