const fs = require('node:fs');
const path = require('node:path');
const {unzipSync} = require('fflate');
const {createExtractorFromFile} = require('node-unrar-js');

const root = path.resolve(__dirname, '..');
const drive = path.join(root, 'google_drive');
const models = path.join(root, '.arena/models');
const houseTextures = new Set(['door_w.jpg','home_k.jpg','home_s.jpg','roof.jpg','tower.jpg','window.png','wood.jpg']);
const safe = name => {
  const normalized = name.replace(/\\/g, '/').replace(/^\/+/, '');
  if (normalized.split('/').includes('..') || normalized.includes(':')) throw new Error(`Unsafe archive path: ${name}`);
  return normalized;
};
const write = (base, name, data) => {
  const target = path.join(base, safe(name));
  fs.mkdirSync(path.dirname(target), {recursive:true});
  fs.writeFileSync(target, data);
};

async function rar(file, target, filter) {
  const source = path.isAbsolute(file) ? file : path.join(drive, file);
  if (!fs.existsSync(source)) throw new Error(`Drive dosyası bulunamadı: ${source}`);
  const extractor = await createExtractorFromFile({filepath:source,targetPath:target,filenameTransform:safe});
  const extracted = extractor.extract({files:filter});
  let count = 0;
  for (const entry of extracted.files) { if (!entry.fileHeader.flags.directory) count++; }
  console.log(`${path.basename(file)}: ${count} files`);
}

function nestedZip(data, target, filter) {
  const entries = unzipSync(data); let count = 0;
  for (const [name, content] of Object.entries(entries)) if (name && !name.endsWith('/') && filter(name)) { write(target, name, content); count++; }
  return count;
}

async function convert(model, folder, output) {
  const assimp = await require('assimpjs')();
  const list = new assimp.FileList();
  list.AddFile(path.basename(model), fs.readFileSync(model));
  for (const name of fs.readdirSync(folder, {recursive:true})) {
    const file = path.join(folder, name);
    if (file !== model && fs.statSync(file).isFile()) list.AddFile(name.replace(/\\/g, '/'), fs.readFileSync(file));
  }
  const result = assimp.ConvertFileList(list, 'assjson');
  if (!result.IsSuccess() || !result.FileCount()) throw new Error(`Model dönüştürülemedi: ${path.basename(model)}: ${result.GetErrorCode()}`);
  fs.mkdirSync(path.dirname(output), {recursive:true});
  fs.writeFileSync(output, Buffer.from(result.GetFile(0).GetContent()));
}

async function extraAssets() {
  const extra = path.join(models, 'new');
  fs.mkdirSync(extra, {recursive:true});
  const archiveName = fs.readdirSync(drive).find(name => name.includes('WhatsApp'));
  if (!archiveName) return;
  const archive = unzipSync(fs.readFileSync(path.join(drive, archiveName)));
  const rabbit = path.join(extra, 'Realistic_Rabbit_OBJ');
  const standalone = path.join(drive, 'Realistic Rabbit.obj');
  if (fs.existsSync(standalone)) {
    fs.mkdirSync(rabbit, {recursive:true});
    fs.copyFileSync(standalone, path.join(rabbit, 'Realistic Rabbit.obj'));
    const mtl = path.join(drive, 'Realistic Rabbit.mtl'); if (fs.existsSync(mtl)) fs.copyFileSync(mtl, path.join(rabbit, 'Realistic Rabbit.mtl'));
  } else if (archive['Realistic+Rabbit_OBJ.zip']) nestedZip(archive['Realistic+Rabbit_OBJ.zip'], rabbit, name => /\.(obj|mtl)$/i.test(name));
  for (const [name, folder] of [['Fawn+Low+Poly_OBJ.zip','Fawn_Low_Poly_OBJ'], ['Donkey+Low+Poly_OBJ.zip','Donkey_Low_Poly_OBJ']]) {
    const data = archive[name]; if (!data) continue;
    const count = nestedZip(data, path.join(extra, folder), entry => /\.(obj|mtl)$/i.test(entry));
    console.log(`${folder}: ${count} model files`);
  }
  if (archive['dragon.zip']) {
    const count = nestedZip(archive['dragon.zip'], path.join(extra, 'dragon'), entry => /\.(fbx|jpg|png)$/i.test(entry));
    console.log(`dragon: ${count} model and texture files`);
  }
  if (archive['german-shepherd-dog-3d.rar']) {
    const dogArchive = path.join(extra, 'german-shepherd-dog-3d.rar'); fs.writeFileSync(dogArchive, archive['german-shepherd-dog-3d.rar']);
    await rar(dogArchive, path.join(extra, 'dog'), header => header.name === 'German Shepherd Dog.dae' || /^textures\/Diffuse (dog|eye|face)\.jpg$/i.test(header.name));
  }
  if (fs.existsSync(path.join(extra, 'dragon/dragon.fbx'))) await convert(path.join(extra, 'dragon/dragon.fbx'), path.join(extra, 'dragon'), path.join(extra, 'converted/dragon.json'));
  if (fs.existsSync(path.join(extra, 'dog/German Shepherd Dog.dae'))) await convert(path.join(extra, 'dog/German Shepherd Dog.dae'), path.join(extra, 'dog'), path.join(extra, 'converted/dog-dae.json'));
}

async function main() {
  const castle = path.join(drive, 'castel.zip');
  if (!fs.existsSync(castle)) throw new Error(`Drive dosyası bulunamadı: ${castle}`);
  const entries = unzipSync(fs.readFileSync(castle));
  for (const [name, data] of Object.entries(entries)) if (name && !name.endsWith('/')) write(path.join(models,'castle'), name, data);
  console.log(`castel.zip: ${Object.keys(entries).filter(name=>!name.endsWith('/')).length} files`);
  await rar('3dexport_fantasy_houses_obj_1587783730.rar', path.join(models,'houses'), header => header.name === 'fh_obj.obj' || (header.name.startsWith('tex/') && houseTextures.has(path.basename(header.name))));
  await rar('+100+Fantasy+Weapons+Basemesh+Pack+V1.rar', path.join(models,'weapons'), header => header.name.toLowerCase().endsWith('.glb'));
  await extraAssets();
}
main().catch(error => { console.error(error); process.exit(1); });
