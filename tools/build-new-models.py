#!/usr/bin/env python3
"""Convert the additional Drive game assets to compact offline GLBs (optional tooling)."""
from __future__ import annotations

import argparse
import importlib.util
import io
import json
import math
import struct
import zipfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageEnhance, ImageOps
from blender_asset_tracer import blendfile
from fast_simplification import simplify
from pxr import Usd, UsdGeom, UsdShade

ROOT = Path(__file__).resolve().parent.parent
SPEC = importlib.util.spec_from_file_location('base_assets', ROOT / 'tools/build-model-assets.py')
BASE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(BASE)


class AssetGLB(BASE.GLB):
    def texture(self, source, size=512, quality=80, alpha=False, brightness=1):
        if isinstance(source, Path):
            key = (str(source), size, quality, alpha, brightness)
            image = Image.open(source)
        else:
            key = (source[0], size, quality, alpha, brightness)
            image = Image.open(io.BytesIO(source[1]))
        if key in self.texture_cache:
            return self.texture_cache[key]
        image = ImageOps.exif_transpose(image).convert('RGBA' if alpha else 'RGB')
        image.thumbnail((size, size), Image.Resampling.LANCZOS)
        if brightness != 1:
            if alpha:
                bands = image.split(); image = Image.merge('RGBA', (*ImageEnhance.Brightness(Image.merge('RGB', bands[:3])).enhance(brightness).split(), bands[3]))
            else:
                image = ImageEnhance.Brightness(image).enhance(brightness)
        if alpha:
            # Keep foliage cards crisp and avoid a black halo in the transparent margins.
            bands = image.split()
            if bands[3].getextrema() == (255, 255):
                alpha = False
                image = image.convert('RGB')
        buf = io.BytesIO()
        image.save(buf, format='PNG' if alpha else 'JPEG', quality=quality if not alpha else None, optimize=True)
        data = buf.getvalue()
        view = self.view(data)
        index = len(self.doc['images'])
        self.doc['images'].append({'bufferView': view, 'mimeType': 'image/png' if alpha else 'image/jpeg'})
        texture = len(self.doc['textures'])
        self.doc['textures'].append({'sampler': 0, 'source': index})
        self.texture_cache[key] = (texture, key)
        return self.texture_cache[key]

    def material(self, name, texture=None, color=(1, 1, 1, 1), roughness=.85, metallic=0, double_sided=True, vertex_colors=False, alpha=False):
        index = super().material(name, texture, color, roughness, metallic, double_sided, vertex_colors)
        if alpha:
            self.doc['materials'][index].update({'alphaMode': 'MASK', 'alphaCutoff': .35})
        return index

    def primitive(self, positions, indices, material, uvs=None, colors=None, normals=None):
        positions = np.ascontiguousarray(positions, dtype='<f4')
        indices = np.ascontiguousarray(indices, dtype='<u4')
        if normals is None:
            normals = BASE.compute_normals(positions, indices)
        else:
            normals = np.ascontiguousarray(normals, dtype='<f4')
        attrs = {'POSITION': self.accessor(positions, 5126, 'VEC3', 34962, True), 'NORMAL': self.accessor(normals, 5126, 'VEC3', 34962)}
        if uvs is not None:
            attrs['TEXCOORD_0'] = self.accessor(np.ascontiguousarray(uvs, dtype='<f4'), 5126, 'VEC2', 34962)
        if colors is not None:
            attrs['COLOR_0'] = self.accessor(np.ascontiguousarray(colors, dtype='<f4'), 5126, 'VEC3', 34962)
        if indices.max(initial=0) < 65535:
            indices = indices.astype('<u2')
            component = 5123
        else:
            component = 5125
        primitive = {'attributes': attrs, 'indices': self.accessor(indices, component, 'SCALAR', 34963), 'material': material}
        return primitive


def normalized(positions, target, axis='height'):
    positions = np.asarray(positions, dtype=np.float32)
    minimum = positions.min(axis=0)
    maximum = positions.max(axis=0)
    extent = maximum - minimum
    if axis == 'width':
        scale = target / max(extent[0], extent[2])
    else:
        scale = target / extent[1]
    origin = np.array([(minimum[0] + maximum[0]) / 2, minimum[1], (minimum[2] + maximum[2]) / 2], dtype=np.float32)
    return (positions - origin) * scale


def reduce_mesh(positions, indices, target):
    positions = np.ascontiguousarray(positions, dtype=np.float64)
    indices = np.ascontiguousarray(indices, dtype=np.int32).reshape(-1, 3)
    if len(indices) <= target:
        return positions, indices.reshape(-1)
    points, faces = simplify(positions, indices, target_count=target, agg=5, preserve_border=False)
    print('simplified', len(indices), '->', len(faces), 'triangles')
    return points, faces.reshape(-1)


def obj(source):
    vertices = [None]
    faces = []
    for line in source.open(errors='replace'):
        fields = line.split()
        if not fields:
            continue
        if fields[0] == 'v':
            vertices.append(tuple(map(float, fields[1:4])))
        elif fields[0] == 'f':
            face = []
            for field in fields[1:]:
                index = int(field.split('/')[0])
                face.append(index - 1 if index > 0 else len(vertices) + index - 1)
            for i in range(1, len(face) - 1):
                faces.append((face[0], face[i], face[i + 1]))
    return np.asarray(vertices[1:], dtype=np.float32), np.asarray(faces, dtype=np.int32).reshape(-1)


def animal_colors(positions, kind):
    p = np.asarray(positions)
    minimum = p.min(axis=0)
    extent = np.maximum(p.max(axis=0) - minimum, .00001)
    q = (p - minimum) / extent
    noise = (np.sin(p[:, 0] * 55 + p[:, 2] * 31) * np.cos(p[:, 1] * 47 - p[:, 2] * 19) + 1) / 2
    if kind == 'rabbit':
        base = np.array([.42, .43, .38])
        colors = base * (.77 + .30 * noise)[:, None]
        belly = (q[:, 1] < .32) | ((q[:, 2] > .80) & (q[:, 1] > .35) & (q[:, 1] < .65))
        colors[belly] = colors[belly] * .45 + np.array([.75, .71, .59]) * .55
        colors[q[:, 1] > .82] *= np.array([.83, .78, .70])
    elif kind == 'fawn':
        base = np.array([.49, .29, .13])
        colors = base * (.90 + .12 * noise)[:, None]
        spots = (np.sin(p[:, 0] * 18 + p[:, 2] * 12) * np.cos(p[:, 1] * 15 - p[:, 2] * 10) > .88) & (q[:, 1] > .45) & (q[:, 1] < .78) & (q[:, 2] > .15) & (q[:, 2] < .70) & (np.abs(q[:, 0] - .5) > .12)
        colors[spots] = np.array([.83, .74, .48]) * (.90 + .10 * noise[spots])[:, None]
        colors[q[:, 1] < .15] = np.array([.21, .15, .10])
        colors[(q[:, 2] > .78) & (q[:, 1] < .65)] = np.array([.70, .62, .43])
    elif kind == 'donkey':
        base = np.array([.39, .37, .31])
        colors = base * (.77 + .30 * noise)[:, None]
        colors[(q[:, 1] > .72) & (np.abs(q[:, 0] - .5) < .13)] *= np.array([.45, .42, .36])
        colors[(q[:, 2] > .72) & (q[:, 1] < .65)] = np.array([.66, .62, .50])
        colors[q[:, 1] < .13] = np.array([.21, .20, .17])
    else:
        base = np.array([.32, .43, .22])
        colors = base * (.76 + .32 * noise)[:, None]
        colors[q[:, 1] < .18] *= np.array([.68, .72, .61])
        colors[(q[:, 1] > .72) & (q[:, 2] > .58)] *= np.array([1.16, 1.13, .93])
    return np.clip(colors, .04, 1).astype('<f4')


def obj_animal(source, output, kind, target):
    positions, indices = obj(source)
    if kind == 'donkey':
        positions = positions[:, [2, 1, 0]] * np.array([-1, 1, 1], dtype=np.float32)
    positions = normalized(positions, target)
    positions, indices = reduce_mesh(positions, indices, 6000 if kind == 'rabbit' else 8500)
    colors = animal_colors(positions, kind)
    glb = AssetGLB()
    material = glb.material(kind, color=(1, 1, 1, 1), roughness=.92, vertex_colors=True)
    glb.mesh(kind, [glb.primitive(positions, indices, material, colors=colors)])
    glb.write(output)


def assimp_meshes(j):
    meshes = {}
    def walk(node, parent=np.eye(4)):
        matrix = np.asarray(node.get('transformation', np.eye(4).flatten()), dtype=np.float64).reshape(4, 4)
        matrix = parent @ matrix
        for index in node.get('meshes', []):
            meshes[index] = matrix
        for child in node.get('children', []):
            walk(child, matrix)
    walk(j['rootnode'])
    return meshes


def assimp_data(mesh):
    positions = np.asarray(mesh['vertices'], dtype=np.float32).reshape(-1, 3)
    normals = np.asarray(mesh.get('normals', []), dtype=np.float32).reshape(-1, 3) if mesh.get('normals') else None
    uv = np.asarray(mesh.get('texturecoords', [[]])[0], dtype=np.float32).reshape(-1, 2) if mesh.get('texturecoords') and mesh['texturecoords'][0] else None
    faces = []
    for face in mesh['faces']:
        for i in range(1, len(face) - 1):
            faces.extend((face[0], face[i], face[i + 1]))
    return positions, np.asarray(faces, dtype=np.int32), uv, normals


def dragon(source, textures, output):
    j = json.loads(source.read_text())
    transforms = assimp_meshes(j)
    parts = []
    for index, mesh in enumerate(j['meshes']):
        positions, faces, uv, normals = assimp_data(mesh)
        matrix = transforms[index]
        positions = (matrix @ np.column_stack((positions, np.ones(len(positions)))).T).T[:, :3]
        if normals is not None:
            normals = (np.linalg.inv(matrix[:3, :3]).T @ normals.T).T
            normals /= np.maximum(np.linalg.norm(normals, axis=1, keepdims=True), 1e-8)
        parts.append((positions, faces, uv, normals, mesh['materialindex']))
    all_positions = np.vstack([part[0] for part in parts])
    minimum = all_positions.min(axis=0); maximum = all_positions.max(axis=0); scale = 14 / (maximum[0] - minimum[0]); origin = np.array([(minimum[0] + maximum[0]) / 2, minimum[1], (minimum[2] + maximum[2]) / 2])
    glb = AssetGLB()
    names = ['dragon body_Base_Color.jpg', 'dragon head_Base_Color.jpg', 'DRAGON-wings_wings, teeth, eye_BaseColor.jpg']
    materials = [glb.material(name, glb.texture(textures / name, 512, 82, brightness=1.25), roughness=.78) for name in names]
    for i, (positions, faces, uv, normals, material) in enumerate(parts):
        positions = (positions - origin) * scale
        glb.mesh(f'dragon_{i}', [glb.primitive(positions, faces, materials[material], uv, normals=normals)])
    glb.write(output)


def dog(source, textures, output):
    j = json.loads(source.read_text())
    parts = []
    for mesh in j['meshes']:
        positions, faces, uv, normals = assimp_data(mesh)
        positions = positions[:, [0, 2, 1]] * np.array([1, 1, -1])
        if normals is not None:
            normals = normals[:, [0, 2, 1]] * np.array([1, 1, -1])
        parts.append((positions, faces, uv, normals, mesh['materialindex']))
    all_positions = np.vstack([part[0] for part in parts]); minimum = all_positions.min(axis=0); maximum = all_positions.max(axis=0); scale = 1.4 / (maximum[1] - minimum[1]); origin = np.array([(minimum[0] + maximum[0]) / 2, minimum[1], (minimum[2] + maximum[2]) / 2])
    glb = AssetGLB()
    materials = {1: glb.material('dog_body', glb.texture(textures / 'Diffuse dog.jpg', 512, 82), roughness=.86), 2: glb.material('dog_eye', glb.texture(textures / 'Diffuse eye.jpg', 256, 82), roughness=.35), 3: glb.material('dog_mouth', color=(.20, .10, .08, 1), roughness=.72), 4: glb.material('dog_face', glb.texture(textures / 'Diffuse face.jpg', 512, 82), roughness=.83)}
    for i, (positions, faces, uv, normals, material) in enumerate(parts):
        positions = (positions - origin) * scale
        glb.mesh(f'dog_{i}', [glb.primitive(positions, faces, materials[material], uv, normals=normals)])
    glb.write(output)


def blender_layer(bf, mesh, data, name):
    layers = mesh.get_pointer((data, b'layers'))
    count = mesh.get((data, b'totlayer'))
    for i in range(count):
        if layers.get(b'name', array_index=i) == name:
            return bf.dereference_pointer(layers.get(b'data', array_index=i)).raw_data()
    raise KeyError(name)


def ogre(source, output):
    with blendfile.BlendFile(source) as bf:
        mesh = next(m for m in bf.find_blocks_from_code(b'ME') if m.id_name == b'MEPlane.001')
        positions = np.frombuffer(blender_layer(bf, mesh, b'vdata', b'position'), dtype='<f4').reshape(-1, 3).copy()
        corners = np.frombuffer(blender_layer(bf, mesh, b'ldata', b'.corner_vert'), dtype='<i4').copy()
        offsets = np.frombuffer(bf.dereference_pointer(mesh.get(b'poly_offset_indices')).raw_data(), dtype='<i4').copy()
        indices = []
        for start, end in zip(offsets[:-1], offsets[1:]):
            for i in range(start + 1, end - 1):
                indices.extend((corners[start], corners[i], corners[i + 1]))
        positions = positions[:, [0, 2, 1]] * np.array([1, 1, -1], dtype=np.float32)
        positions = normalized(positions, 3.5)
        positions, indices = reduce_mesh(positions, indices, 9500)
        colors = animal_colors(positions, 'ogre')
        glb = AssetGLB()
        material = glb.material('ogre_skin', roughness=.86, vertex_colors=True)
        glb.mesh('ogre', [glb.primitive(positions, indices, material, colors=colors)])
        glb.write(output)


def usd_array(value):
    return np.asarray(value, dtype=np.float32)


def thin_foliage(positions, indices, uv, normals):
    # USD leaf cards are paired triangles; remove every fourth card without breaking UVs.
    faces = np.asarray(indices).reshape(-1, 3)
    if len(faces) % 2 == 0:
        keep = np.arange(len(faces) // 2) % 4 != 3
        faces = faces.reshape(-1, 2, 3)[keep].reshape(-1, 3)
    used, inverse = np.unique(faces, return_inverse=True)
    return positions[used], inverse.reshape(-1).astype(np.int32), uv[used], normals[used]


def forest(source, output):
    stage = Usd.Stage.Open(str(source.resolve()))
    root = stage.GetPrimAtPath('/scene/Meshes/Sketchfab_model/root/GLTF_SceneRootNode')
    glb = AssetGLB()
    with zipfile.ZipFile(source) as archive:
        def texture(name, size=512, alpha=False, brightness=1):
            return glb.texture((name, archive.read(name)), size, 82, alpha, brightness)
        branch = glb.material('pine_bark', texture('0/FS_branches_ponderosa-bark-old_maple-bark-old_954a00_export_baseColor_scale0.jpg', brightness=1.3), roughness=.92)
        leaves = glb.material('pine_leaves', texture('0/FS_leaves_ponderosa-foliage_maple-bark-old_954a00_export_baseColor_scale1_cutoff78.png', 512, True, 1.65), roughness=.9, alpha=True)
        rock = glb.material('forest_rock', texture('0/rock_baseColor_scale3.jpg', 384), roughness=.88)
        ground = glb.material('forest_ground', texture('0/ground_baseColor_scale4.jpg', 512), roughness=.98)
    variants = [('pine_01', 'FlorasynthTree_001_branches_2', 'FlorasynthTree_001_foliage_3', 9), ('pine_02', 'FlorasynthTree_002_branches_5', 'FlorasynthTree_002_foliage_6', 8.5), ('pine_03', 'Ponderosa_Pine_seedling_001_branches_19', 'Ponderosa_Pine_seedling_001_foliage_20', 6)]
    for variant, branch_name, foliage_name, target in variants:
        parts = []
        for label, node_name in [('branches', branch_name), ('foliage', foliage_name)]:
            node = root.GetChild(node_name)
            for prim in Usd.PrimRange(node):
                if prim.GetTypeName() != 'Mesh':
                    continue
                mesh = UsdGeom.Mesh(prim)
                positions = usd_array(mesh.GetPointsAttr().Get())
                faces = np.asarray(mesh.GetFaceVertexIndicesAttr().Get(), dtype=np.int32)
                counts = np.asarray(mesh.GetFaceVertexCountsAttr().Get(), dtype=np.int32)
                triangles = []
                start = 0
                for count in counts:
                    for i in range(1, count - 1):
                        triangles.extend((faces[start], faces[start + i], faces[start + i + 1]))
                    start += count
                indices = np.asarray(triangles, dtype=np.int32)
                uv = usd_array(UsdGeom.PrimvarsAPI(prim).GetPrimvar('st0').Get())
                normals = usd_array(mesh.GetNormalsAttr().Get())
                parts.append((label, positions, indices, uv, normals))
        all_positions = np.vstack([part[1] for part in parts]); minimum = all_positions.min(axis=0); maximum = all_positions.max(axis=0); scale = target / (maximum[1] - minimum[1]); origin = np.array([(minimum[0] + maximum[0]) / 2, minimum[1], (minimum[2] + maximum[2]) / 2], dtype=np.float32)
        for label, positions, indices, uv, normals in parts:
            positions = (positions - origin) * scale
            if label == 'branches':
                positions, indices = reduce_mesh(positions, indices, 4500)
                normals = None
                uv = np.column_stack((np.arctan2(positions[:, 2], positions[:, 0]) / (2 * math.pi) + .5, positions[:, 1] / target * 2))
            else:
                positions, indices, uv, normals = thin_foliage(positions, indices, uv, normals)
            glb.mesh(f'{variant}_{label}', [glb.primitive(positions, indices, branch if label == 'branches' else leaves, uv, normals=normals)])
    for prim in Usd.PrimRange(root.GetChild('rock_001_211')):
        if prim.GetTypeName() != 'Mesh':
            continue
        mesh = UsdGeom.Mesh(prim)
        positions = normalized(usd_array(mesh.GetPointsAttr().Get()), 2, 'width')
        indices = np.asarray(mesh.GetFaceVertexIndicesAttr().Get(), dtype=np.int32)
        uv = usd_array(UsdGeom.PrimvarsAPI(prim).GetPrimvar('st0').Get())
        normals = usd_array(mesh.GetNormalsAttr().Get())
        glb.mesh('forest_rock', [glb.primitive(positions, indices, rock, uv, normals=normals)])
    positions = []; uv = []; indices = []
    for z in range(9):
        for x in range(9):
            positions.append(((x - 4) * 1.5, 0, (z - 4) * 1.5)); uv.append((x / 8 * 2, z / 8 * 2))
            if x < 8 and z < 8:
                a = z * 9 + x; indices.extend((a, a + 9, a + 1, a + 1, a + 9, a + 10))
    glb.mesh('forest_ground', [glb.primitive(positions, indices, ground, uv)])
    glb.write(output)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--source', type=Path, default=ROOT / '.arena/models/new')
    parser.add_argument('--drive', type=Path, default=ROOT / 'google_drive')
    parser.add_argument('--output', type=Path, default=ROOT / '.arena/models/optimized')
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    obj_animal(args.source / 'Realistic_Rabbit_OBJ/Realistic Rabbit.obj', args.output / 'rabbit.glb', 'rabbit', .70)
    obj_animal(args.source / 'Fawn_Low_Poly_OBJ/Fawn Low Poly.obj', args.output / 'fawn.glb', 'fawn', 1.65)
    obj_animal(args.source / 'Donkey_Low_Poly_OBJ/Donkey Low Poly.obj', args.output / 'donkey.glb', 'donkey', 1.7)
    dragon(args.source / 'converted/dragon.json', args.source / 'dragon', args.output / 'dragon.glb')
    dog(args.source / 'converted/dog-dae.json', args.source / 'dog/textures', args.output / 'dog.glb')
    ogre(args.drive / 'orge.blend', args.output / 'ogre.glb')
    forest(args.drive / 'Pine_Forest_at_Sunset.usdz', args.output / 'forest.glb')


if __name__ == '__main__':
    main()
