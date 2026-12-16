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
  const source = path.join(drive, file);
  if (!fs.existsSync(source)) throw new Error(`Drive dosyası bulunamadı: ${source}`);
  const extractor = await createExtractorFromFile({filepath:source,targetPath:target,filenameTransform:safe});
  const extracted = extractor.extract({files:filter});
  let count = 0;
  for (const entry of extracted.files) { if (!entry.fileHeader.flags.directory) count++; }
  console.log(`${file}: ${count} files`);
}

async function main() {
  const castle = path.join(drive, 'castel.zip');
  if (!fs.existsSync(castle)) throw new Error(`Drive dosyası bulunamadı: ${castle}`);
  const entries = unzipSync(fs.readFileSync(castle));
  for (const [name, data] of Object.entries(entries)) if (name && !name.endsWith('/')) write(path.join(models,'castle'), name, data);
  console.log(`castel.zip: ${Object.keys(entries).filter(name=>!name.endsWith('/')).length} files`);
  await rar('3dexport_fantasy_houses_obj_1587783730.rar', path.join(models,'houses'), header => header.name === 'fh_obj.obj' || (header.name.startsWith('tex/') && houseTextures.has(path.basename(header.name))));
  await rar('+100+Fantasy+Weapons+Basemesh+Pack+V1.rar', path.join(models,'weapons'), header => header.name.toLowerCase().endsWith('.glb'));
}
main().catch(error => { console.error(error); process.exit(1); });
