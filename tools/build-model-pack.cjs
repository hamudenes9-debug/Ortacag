const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const root = path.resolve(__dirname, '..');
const optimized = path.join(root, '.arena/models/optimized');
const weapons = path.join(root, '.arena/models/weapons/+100 Fantasy Weapons Basemesh Pack V1/GLB');
const output = path.join(root, '.arena/models/model-pack.gz');
const slug = name => name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const category = name => {
  if (/bow/i.test(name)) return 'bow';
  if (/shield/i.test(name)) return 'shield';
  if (/hammer/i.test(name)) return 'hammer';
  if (/spear|halberd|harpoon/i.test(name)) return 'polearm';
  if (/axe|\bax\b|hacha/i.test(name)) return 'axe';
  if (/dagger|knife|\bsai(?:_|\b)|fang|thorn/i.test(name) && !/scythe|spear|sword/i.test(name)) return 'dagger';
  if (/dagger|knife|\bsai(?:_|\b)/i.test(name)) return 'dagger';
  if (/sword|katana|blade|claymore|greatsword|saber|slasher|rapier|machete|espada|lonsword|crystal edge/i.test(name)) return 'sword';
  if (/scythe|sickle/i.test(name)) return 'scythe';
  if (/pick|miner/i.test(name)) return 'tool';
  return 'other';
};
const display = {
  "Knight's Straight Sword": 'Şövalye Kılıcı',
  "Falconer's White Bow": 'Şahin Avcısı Yayı',
  'Rough Axe': 'Kaba Balta',
  'Dagger': 'Hançer',
  'Simple Sword': 'Basit Kılıç',
  'Shield_1': 'Kalkan I',
  'Shield_2': 'Kalkan II',
  'Shield_3': 'Kalkan III',
  'Shield_4': 'Kalkan IV',
  'WarHammer': 'Savaş Çekici',
  'Axe': 'Balta', 'Knife': 'Bıçak', 'Knife Sheath': 'Bıçak Kını', 'Claymore': 'Büyük Kılıç', 'Wand': 'Asa', 'Razor Saw': 'Jiletli Testere',
  'Adventurer Sword': 'Maceracı Kılıcı', "Adventurer's Spear": 'Maceracı Mızrağı', "Adventurer's Halberd": 'Maceracı Baltası', 'Ash Spear': 'Kül Mızrağı', 'Bone Fang': 'Kemik Diş', 'Crystal Sword': 'Kristal Kılıç', 'Crystal Rapier': 'Kristal Rapier', 'Crystalized Greatsword': 'Kristalleşmiş Büyük Kılıç', 'Crystallized Greatsword': 'Kristalleşmiş Büyük Kılıç', 'Death Scythe': 'Ölüm Tırpanı', 'Double Ax': 'Çift Balta', 'Great Crystal Bow': 'Büyük Kristal Yay', 'Iron Dagger': 'Demir Hançer', 'Knight Axe': 'Şövalye Baltası', "Knight's Sword": 'Şövalye Kılıcı II', 'Mechanical Bow': 'Mekanik Yay', "Miner's Pick": 'Madenci Kazması', 'Obsidian Dragon Bow X': 'Obsidyen Ejderha Yayı', 'Pointed  Dagger': 'Sivri Hançer', 'Rare Dagger': 'Nadir Hançer', 'Runic Halberd': 'Runik Balta', 'Shadow Assassin Dagger': 'Gölge Suikastçı Hançeri', 'Short Sword': 'Kısa Kılıç', 'ShortDagger': 'Kısa Hançer', 'ShortKatana': 'Kısa Katana', 'Silver Greatsword': 'Gümüş Büyük Kılıç', 'Silver Straight Sword': 'Gümüş Düz Kılıç', 'Spear of the Fang': 'Diş Mızrağı', 'Standard Dagger': 'Standart Hançer', 'Steel Ax': 'Çelik Balta', 'Steel Harpoon': 'Çelik Zıpkın', 'Straight Sword': 'Düz Kılıç', 'Throwing Knife': 'Fırlatma Bıçağı', 'Wide Short Sword': 'Geniş Kısa Kılıç', 'Wide sword': 'Geniş Kılıç', "Wyvern's Thorn": 'Ejderha Dikeni', 'Hacha de Guerra': 'Savaş Baltası', 'Espada Recta de Damasco': 'Şam Çeliği Kılıcı', 'Facón': 'Facón Bıçağı', 'Guard Sword': 'Muhafız Kılıcı', 'Heavy Steel Greatsword': 'Ağır Çelik Büyük Kılıç', 'LongKatana': 'Uzun Katana', 'Lonsword': 'Uzun Kılıç', 'Medieval Dagger': 'Ortaçağ Hançeri', 'Pick Ax': 'Kazma', 'Scythe Hook': 'Tırpan Kancası', 'Scythe of the Ruin King': 'Harabe Kralının Tırpanı', 'Short Bronze Scythe': 'Kısa Bronz Tırpan', 'Sword of the Eternal Saint': 'Ebedi Azizin Kılıcı', 'Sword of the Serpent God': 'Yılan Tanrının Kılıcı', 'The Heavy Slasher': 'Ağır Kesici', 'Ultra Greatsword of the Perpetual Knight': 'Ebedi Şövalyenin Büyük Kılıcı', 'Fang of the Worldeater': 'Dünya Yiyenin Dişi', 'Fang Scythe': 'Diş Tırpanı', 'Fractured Demon Sword': 'Kırık İblis Kılıcı', 'Frost Bow. Ignavus': 'Buz Yayı', 'Greatsword of Scales': 'Pulların Büyük Kılıcı', 'Greatsword of the Conqueror': 'Fatihin Büyük Kılıcı', 'Jagged Spear': 'Dişli Mızrak', 'Mist King Sword': 'Sis Kralının Kılıcı', 'Ripper\'s Harpoon': 'Yırtıcının Zıpkını', 'Ripper\'s Scythe': 'Yırtıcının Tırpanı', 'Demon Slayer Sword': 'İblis Avcısı Kılıcı', 'Demonic Halberd': 'İblis Baltası', 'Black Bone Sword': 'Kara Kemik Kılıcı', 'Beastslayer Sword': 'Canavar Avcısı Kılıcı', 'Ash Crusade Scythe': 'Kül Haçlısı Tırpanı', 'Crossed Spear': 'Çapraz Mızrak', 'Curv Dagger': 'Eğri Hançer', 'Curve Knife': 'Eğri Bıçak', 'Curve Sword': 'Eğri Kılıç', 'Curved Sword': 'Kavisli Kılıç', 'CurvKatana': 'Eğri Katana', 'Double-Bladed Hand Dagger': 'Çift Ağızlı El Hançeri', 'Droad Dagger': 'Droad Hançeri', 'Executioner\'s Great Machete': 'Celladın Büyük Palası', 'Giant Great Ax of the Fallen': 'Düşenlerin Dev Baltası', 'Great Cinder Scythe': 'Büyük Köz Tırpanı', 'Imperial GreatSword': 'İmparatorluk Büyük Kılıcı', 'Leiden Grand Sword1': 'Leiden Büyük Kılıcı', 'LightSaber': 'Işın Kılıcı', '4-Blade Sword': 'Dört Ağızlı Kılıç', 'AnotherNormalSword': 'Sıradan Kılıç', 'Blunt Blade': 'Kör Kılıç', 'Cyber Blade': 'Siber Kılıç', 'Double Crystal Edge': 'Çift Kristal Kılıç', 'General Krieg Greatsword': 'General Krieg Büyük Kılıcı', 'Gun Sword': 'Silahlı Kılıç', 'Hunter Gun': 'Avcı Silahı', 'Hunter Gun_2': 'Avcı Silahı II', 'Sai': 'Sai', 'Sai_2': 'Sai II', 'Slicer Blade': 'Dilimleyici Kılıç', 'Sandard-Length Sword': 'Standart Kılıç',
};
const entries = [];
for (const [id, file] of [['castle', 'castle.glb'], ['houses', 'houses.glb'], ['grass', 'grass.glb']]) {
  entries.push({id, name: id, kind: id, file: path.join(optimized, file)});
}
for (const [id, file, label] of [['rabbit','rabbit.glb','Tavşan'],['dragon','dragon.glb','Ejderha'],['ogre','ogre.glb','Ogre'],['forest','forest.glb','Çam ormanı'],['fawn','fawn.glb','Geyik yavrusu'],['donkey','donkey.glb','Eşek'],['dog','dog.glb','Çoban köpeği']]) {
  entries.push({id, name: id, label, kind: id === 'forest' ? 'forest' : 'animal', file: path.join(optimized, file)});
}
const weaponFiles = fs.readdirSync(weapons).filter(file => file.toLowerCase().endsWith('.glb')).sort((a, b) => a.localeCompare(b, 'en'));
for (const file of weaponFiles) {
  const name = file.replace(/\.glb$/i, '').trim();
  entries.push({id: `weapon:${slug(name)}`, name, label: display[name] || name, category: category(name), kind: 'weapon', file: path.join(weapons, file)});
}
const manifest = {version: 2, defaults: {sword: 'weapon:knight-s-straight-sword', bow: 'weapon:falconer-s-white-bow'}, houses: ['house_home1', 'house_home_cit1', 'house_home_cit_1', 'house_home_cit_2', 'house_ljv2', 'house_tower'], forest: ['pine_01','pine_02','pine_03'], animals: ['rabbit','dragon','ogre','fawn','donkey','dog'], assets: {}};
const chunks = [];
let offset = 0;
for (const entry of entries) {
  const data = fs.readFileSync(entry.file);
  if (data.readUInt32LE(0) !== 0x46546C67) throw new Error(`Invalid GLB: ${entry.file}`);
  const padding = (4 - offset % 4) % 4;
  if (padding) chunks.push(Buffer.alloc(padding));
  offset += padding;
  manifest.assets[entry.id] = {name: entry.name, label: entry.label || entry.name, kind: entry.kind, category: entry.category || null, offset, length: data.length};
  chunks.push(data);
  offset += data.length;
}
const json = Buffer.from(JSON.stringify(manifest));
const header = Buffer.alloc(4); header.writeUInt32LE(json.length, 0);
const packed = Buffer.concat([header, json, ...chunks]);
const compressed = zlib.gzipSync(packed, {level: 9});
fs.mkdirSync(path.dirname(output), {recursive: true});
fs.writeFileSync(output, compressed);
fs.writeFileSync(path.join(path.dirname(output), 'model-manifest.json'), JSON.stringify(manifest, null, 2));
console.log(JSON.stringify({weapons: weaponFiles.length, assets: entries.length, raw: packed.length, gzip: compressed.length, output}));
