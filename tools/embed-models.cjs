const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');

const root = path.resolve(__dirname, '..');
const htmlPath = path.join(root, 'index.html');
const packPath = path.join(root, '.arena/models/model-pack.gz');
let html = fs.readFileSync(htmlPath, 'utf8');
const replaceOnce = (before, after) => {
  if (html.includes(after)) return;
  const candidates = Array.isArray(before) ? before : [before];
  const found = candidates.find(candidate => html.includes(candidate));
  if (!found) throw new Error(`Missing HTML marker: ${candidates[0].slice(0, 100)}`);
  html = html.replace(found, () => after);
};
const escaped = text => text.replace(/<\/script/gi, '<\\/script');

const three = esbuild.buildSync({stdin:{contents:"import * as THREE from 'three'; import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'; import { gunzipSync } from 'fflate'; globalThis.THREE=THREE; globalThis.ORTACAG_GLTFLoader=GLTFLoader; globalThis.ORTACAG_GUNZIP=gunzipSync;",resolveDir:root,sourcefile:'three-models.js',loader:'js'},bundle:true,minify:true,format:'iife',platform:'browser',write:false,legalComments:'inline'}).outputFiles[0].text.replace(/[ \t]+$/gm, '');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
if (scripts.length < 2) throw new Error('Standalone script blocks not found');
html = html.replace(scripts[0][0], () => `<script>${escaped(three)}</script>`);

replaceOnce(['v1.1.0', 'v1.2.0'], 'v1.3.0');
replaceOnce('const scene = new THREE.Scene();', "const scene = new THREE.Scene();scene.name='ortacag-world';");
replaceOnce('function house(x,z,rot=0,scale=1) {const g=new THREE.Group();', "function house(x,z,rot=0,scale=1) {const g=new THREE.Group();g.name='procedural-house';");
replaceOnce('const hill=mesh(new THREE.DodecahedronGeometry(16,1),materials.stone,37,0,-75);hill.scale.set(1.1,.4,.8);const castle=new THREE.Group();castle.position.set(37,3,-75);', "const hill=mesh(new THREE.DodecahedronGeometry(16,1),materials.stone,37,0,-75);hill.name='procedural-castle-hill';hill.scale.set(1.1,.4,.8);const castle=new THREE.Group();castle.name='procedural-castle';castle.position.set(37,3,-75);");
replaceOnce(['x>12&&x<32&&z>-45&&z<-10)continue;tree', 'x>12&&x<36&&z>-55&&z<-10||x>19&&x<55&&z<-50&&z>-100)continue;tree'], 'x>12&&x<36&&z>-55&&z<-10||x>15&&x<55&&z<-45&&z>-100)continue;tree');
replaceOnce('if(Math.abs(x-river(z))<6||Math.abs(x)<3)continue;const s=.2+rand()*.7;', 'if(Math.abs(x-river(z))<6||Math.abs(x)<3||x>20&&x<55&&z<-48&&z>-95)continue;const s=.2+rand()*.7;');
replaceOnce('const grassInst=new THREE.InstancedMesh(grassGeo,materials.grass2,420);', "const grassInst=new THREE.InstancedMesh(grassGeo,materials.grass2,420);grassInst.name='procedural-grass';");
replaceOnce('const weapon=new THREE.Group();weapon.position', "const weapon=new THREE.Group();weapon.name='procedural-weapon';weapon.position");
replaceOnce('const bow=new THREE.Group();bow.position', "const bow=new THREE.Group();bow.name='procedural-bow';bow.position");
replaceOnce('const arm=mesh(new THREE.CylinderGeometry(.105,.14,.48,8),mat(\'#65775a\'),0,-.26,.08,weapon);arm.rotation.x=.35;mesh(new THREE.SphereGeometry(.11,8,7),materials.skin,0,-.03,.02,weapon);', "const arm=mesh(new THREE.CylinderGeometry(.105,.14,.48,8),mat('#65775a'),0,-.26,.08,weapon);arm.name='procedural-arm';arm.rotation.x=.35;const hand=mesh(new THREE.SphereGeometry(.11,8,7),materials.skin,0,-.03,.02,weapon);hand.name='procedural-hand';");
replaceOnce(['return {cleanup,travelTo,interact,update(next)', 'return {cleanup,travelTo,interact,setMovement,update(next)'], 'return {cleanup,travelTo,interact,setMovement,scene,camera,renderer,height,river,update(next)');
replaceOnce('castle:[34,-62]', 'castle:[34,-49]');
replaceOnce("distance:'760 m',x:34,z:-62", "distance:'760 m',x:34,z:-49");
replaceOnce('function renderPanel(){const key=templateKey();modalRoot.innerHTML=PANEL_TEMPLATES[key]||PANEL_TEMPLATES[panel]||\'\';app.classList.add(\'has-panel\');patchPanel();updateHUD();}', 'function renderPanel(){const key=templateKey();modalRoot.innerHTML=PANEL_TEMPLATES[key]||PANEL_TEMPLATES[panel]||\'\';app.classList.add(\'has-panel\');patchPanel();updateHUD();window.ORTACAG_MODELS?.decorateInventory(panel,inventoryTab,selectedItem);}');

const mobileCSS = fs.readFileSync(path.join(root, 'tools/mobile-controls.css'), 'utf8');
const mobileTag = `<style id="ortacag-mobile-styles">${mobileCSS}</style>`;
html = html.replace(/<style id="ortacag-mobile-styles">[\s\S]*?<\/style>/, () => mobileTag);
if (!html.includes('id="ortacag-mobile-styles"')) html = html.replace('</head>', () => `${mobileTag}</head>`);

const runtime = escaped(fs.readFileSync(path.join(root, 'tools/model-runtime.js'), 'utf8'));
const pack = fs.readFileSync(packPath).toString('base64');
const packTag = `<script type="application/octet-stream" id="ortacag-model-pack">${pack}</script>`;
const runtimeTag = `<script id="ortacag-model-runtime">${runtime}</script>`;
html = html.replace(/<script type="application\/octet-stream" id="ortacag-model-pack">[\s\S]*?<\/script>/, () => packTag);
if (!html.includes('id="ortacag-model-pack"')) html = html.replace('</body>', () => `${packTag}</body>`);
html = html.replace(/<script id="ortacag-model-runtime">[\s\S]*?<\/script>/, () => runtimeTag);
if (!html.includes('id="ortacag-model-runtime"')) html = html.replace('</body>', () => `${runtimeTag}</body>`);

const licensePath = path.join(root, 'node_modules/fflate/LICENSE');
if (fs.existsSync(licensePath) && !html.includes('fflate\n')) {
  const license = fs.readFileSync(licensePath, 'utf8');
  html = html.replace('<script type="text/plain" id="third-party-licenses">', () => `<script type="text/plain" id="third-party-licenses">fflate\n${escaped(license)}\n\n`);
}
fs.writeFileSync(htmlPath, html);
console.log(`Embedded ${pack.length} base64 characters; standalone HTML ${Buffer.byteLength(html)} bytes.`);
