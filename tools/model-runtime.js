(() => {
  'use strict';
  if (globalThis.ORTACAG_MODELS) return;
  const T = globalThis.THREE;
  const loader = new globalThis.ORTACAG_GLTFLoader();
  const cache = new Map();
  const categoryNames = {sword:'Kılıçlar',bow:'Yaylar',axe:'Baltalar',dagger:'Hançerler',polearm:'Mızraklar',shield:'Kalkanlar',hammer:'Çekiçler',scythe:'Tırpanlar',tool:'Aletler',other:'Diğer'};
  let packPromise, activeWorld = null, catalog = null, catalogSlot = 'sword', catalogFilter = '', catalogCategory = 'all', previousFocus = null;
  const selection = {sword:'weapon:knight-s-straight-sword',bow:'weapon:falconer-s-white-bow'};
  const weaponRequests = {sword:0,bow:0};
  try { const saved = JSON.parse(localStorage.getItem('ortacag-model-selection')); if (saved) for (const slot of ['sword','bow']) if (typeof saved[slot] === 'string') selection[slot] = saved[slot]; } catch {}

  const css = `
  .model-catalog-launch{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;margin-top:13px;min-height:36px;border:1px solid rgba(220,186,110,.35);border-radius:5px;background:rgba(220,186,110,.08);color:#ead39a;font:600 11px Inter,system-ui;letter-spacing:.2px;cursor:pointer}.model-catalog-launch:hover{background:rgba(220,186,110,.17);border-color:#d5ad65}.model-catalog-launch span{opacity:.65;font-size:10px}
  .model-catalog-backdrop{position:fixed;inset:0;z-index:60;display:grid;place-items:center;padding:18px;background:rgba(5,13,9,.78);backdrop-filter:blur(8px)}.model-catalog{width:min(720px,100%);max-height:min(82vh,760px);display:flex;flex-direction:column;overflow:hidden;border:1px solid rgba(220,186,110,.38);border-radius:12px;background:#17271d;color:#eee4bc;box-shadow:0 28px 80px #0009;font:13px Inter,system-ui}.model-catalog header{display:flex;justify-content:space-between;gap:14px;padding:20px 22px 15px;border-bottom:1px solid rgba(220,186,110,.17)}.model-catalog header span{font-size:9px;letter-spacing:2px;color:#d8b66e}.model-catalog h2{font-family:Cinzel,serif;font-size:24px;margin:5px 0}.model-catalog header p{margin:0;color:#aab699;font-size:11px}.model-catalog-close{align-self:flex-start;width:34px;height:34px;border:1px solid rgba(220,186,110,.3);border-radius:5px;background:transparent;color:#e8cf8e;font-size:22px;cursor:pointer}.model-slot-tabs{display:flex;gap:8px;padding:13px 22px 0}.model-slot-tabs button,.model-catalog select{border:1px solid rgba(220,186,110,.26);border-radius:5px;background:#132019;color:#c8d1b0;padding:8px 10px;font:600 11px Inter,system-ui;cursor:pointer}.model-slot-tabs button.active{background:#d4ad60;color:#182219;border-color:#d4ad60}.model-filters{display:flex;gap:8px;padding:12px 22px}.model-filters input{flex:1;min-width:0;border:1px solid rgba(220,186,110,.26);border-radius:5px;background:#101e16;color:#f0e4b8;padding:9px 10px;font:12px Inter,system-ui}.model-filters input:focus{outline:1px solid #d4ad60}.model-list{overflow:auto;min-height:150px;padding:0 22px 13px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;align-content:start}.model-option{display:flex;justify-content:space-between;gap:8px;align-items:center;text-align:left;min-height:46px;border:1px solid rgba(220,186,110,.19);border-radius:5px;background:#14231a;color:#e8e3bf;padding:8px 10px;font:500 11px Inter,system-ui;cursor:pointer}.model-option:hover{border-color:#d4ad60;background:#203327}.model-option.selected{border-color:#d4ad60;background:rgba(212,173,96,.13)}.model-option small{display:block;margin-top:3px;color:#94a587;font-size:9px}.model-option b{color:#e3bd73;font-size:15px}.model-empty{grid-column:1/-1;text-align:center;color:#aab699;padding:30px 0}.model-catalog footer{display:flex;justify-content:space-between;align-items:center;padding:12px 22px;border-top:1px solid rgba(220,186,110,.17);color:#aab699;font-size:10px}.model-catalog footer button{border:1px solid rgba(220,186,110,.3);border-radius:5px;background:transparent;color:#e8cf8e;padding:6px 10px;cursor:pointer}@media(max-width:620px){.model-catalog{max-height:88vh}.model-catalog header{padding:15px}.model-slot-tabs,.model-filters{padding-left:15px;padding-right:15px}.model-list{padding-left:15px;padding-right:15px;grid-template-columns:1fr}.model-catalog footer{padding:11px 15px}.model-catalog h2{font-size:21px}}
  @media(max-width:620px){.model-filters input,.model-filters select{font-size:16px}.model-filters select{max-width:140px}}
  `;
  const style = document.createElement('style'); style.id = 'ortacag-model-styles'; style.textContent = css; document.head.appendChild(style);

  function loadPack() {
    if (packPromise) return packPromise;
    packPromise = Promise.resolve().then(() => {
      const element = document.getElementById('ortacag-model-pack');
      if (!element) throw new Error('Model paketi bulunamadı');
      const encoded = element.textContent.trim();
      const binary = atob(encoded);
      const compressed = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) compressed[i] = binary.charCodeAt(i);
      const data = globalThis.ORTACAG_GUNZIP(compressed);
      const header = new DataView(data.buffer, data.byteOffset, data.byteLength);
      const length = header.getUint32(0, true);
      const manifest = JSON.parse(new TextDecoder().decode(data.subarray(4, 4 + length)));
      for (const slot of ['sword', 'bow']) if (!manifest.assets[selection[slot]]) selection[slot] = manifest.defaults[slot];
      document.documentElement.dataset.modelPack = 'ready';
      return {data, manifest, start: 4 + length};
    });
    return packPromise;
  }

  async function getAsset(id) {
    if (cache.has(id)) return cache.get(id);
    const promise = loadPack().then(({data, manifest, start}) => {
      const entry = manifest.assets[id];
      if (!entry) throw new Error(`Model yok: ${id}`);
      const bytes = data.buffer.slice(data.byteOffset + start + entry.offset, data.byteOffset + start + entry.offset + entry.length);
      return loader.parseAsync(bytes, '');
    });
    cache.set(id, promise);
    promise.catch(() => cache.delete(id));
    return promise;
  }

  function clone(asset, name) {
    const source = name ? asset.scene.getObjectByName(name) : asset.scene;
    return source ? source.clone(true) : null;
  }

  function hideProcedural(group) {
    for (const child of group.children) if (!child.userData.importedModel) child.visible = false;
  }

  function mark(group, key) {
    group.name = key;
    group.userData.importedModel = true;
    group.traverse(object => { if (object.isMesh) { object.castShadow = key !== 'imported-grass'; object.receiveShadow = true; } });
  }

  function addHouses(world, asset) {
    const groups = world.scene.children.filter(object => object.name === 'procedural-house');
    const variants = ['house_home1','house_home_cit1','house_home_cit_1','house_home_cit_2','house_ljv2','house_home1','house_home_cit_2','house_home_cit1','house_ljv2','house_home_cit_1','house_tower'];
    groups.forEach((group, i) => {
      const name = variants[i % variants.length];
      const model = clone(asset, name);
      if (!model) return;
      hideProcedural(group); mark(model, `imported-house:${name}`); group.add(model);
    });
    world.scene.userData.importedHouses = groups.filter(group => group.children.some(child => child.userData.importedModel)).length;
  }

  function addCastle(world, asset) {
    const group = world.scene.getObjectByName('procedural-castle');
    if (!group) return;
    const hill = world.scene.getObjectByName('procedural-castle-hill'); if (hill) hill.visible = false;
    group.position.y = world.height(group.position.x, group.position.z) - .05;
    const model = clone(asset, 'castle');
    if (!model) return;
    model.traverse(object => { if (!object.isMesh) return; const materials = (Array.isArray(object.material) ? object.material : [object.material]).map(material => material.clone()); object.material = Array.isArray(object.material) ? materials : materials[0]; materials.forEach(material => { if (material.isMeshStandardMaterial) { material.emissive.set('#d6c8a8'); material.emissiveIntensity = .22; material.emissiveMap = material.map; } }); });
    hideProcedural(group); mark(model, 'imported-castle'); group.add(model);
    world.scene.userData.importedCastle = true;
  }

  function addGrass(world, asset, quality) {
    const procedural = world.scene.getObjectByName('procedural-grass');
    if (procedural) procedural.visible = false;
    const source = asset.scene.getObjectByName('grass_patch');
    const mesh = source?.isMesh ? source : source?.children.find(child => child.isMesh);
    if (!mesh) return;
    const count = quality === 'Düşük' ? 14 : quality === 'Orta' ? 22 : 32;
    const instances = new T.InstancedMesh(mesh.geometry, mesh.material, count);
    instances.name = 'imported-grass'; instances.castShadow = false; instances.receiveShadow = true; instances.userData.importedModel = true;
    const dummy = new T.Object3D(); let seed = 713; const random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    let placed = 0, attempts = 0;
    while (placed < count && attempts++ < 2000) {
      const x = (random() - .5) * 68, z = -12 + (random() - .5) * 74;
      if (Math.abs(x) < 4 || Math.abs(x - world.river(z)) < 7 || (x > 3 && x < 36 && z > -51 && z < -15) || (x > 19 && z < -60)) continue;
      dummy.position.set(x, world.height(x, z) + .04, z);
      dummy.rotation.set(0, random() * Math.PI * 2, 0);
      dummy.scale.setScalar(.68 + random() * .48);
      dummy.updateMatrix(); instances.setMatrixAt(placed++, dummy.matrix);
    }
    instances.count = placed; world.scene.add(instances); world.scene.userData.importedGrass = placed;
  }

  function addAnimals(world, assets) {
    const placements = [
      ['rabbit', -5, 4, .65, 0], ['fawn', -15, -23, .30, 0], ['donkey', 12, -15, -.55, 0],
      ['dog', 7, -18, .65, 0], ['ogre', -39, -53, .25, 0], ['dragon', 58, -50, -.25, 1.1]
    ];
    const animals = {};
    for (const [id, x, z, rotation, lift] of placements) {
      if (!assets[id]) continue;
      const model = clone(assets[id]);
      if (!model) continue;
      mark(model, `imported-${id}`);
      model.traverse(object => { if (!object.isMesh) return; object.castShadow = id === 'ogre' || id === 'dragon'; if (id === 'dragon') { const list = Array.isArray(object.material) ? object.material : [object.material]; const materials = list.map(material => { const copy = material.clone(); copy.emissive.set('#7a8056'); copy.emissiveMap = copy.map; copy.emissiveIntensity = .18; return copy; }); object.material = Array.isArray(object.material) ? materials : materials[0]; } });
      model.rotation.y = rotation;
      model.position.set(x, world.height(x, z) + lift + .04, z);
      if (id === 'fawn') {
        const deer = world.scene.getObjectByName('procedural-deer');
        if (deer) { hideProcedural(deer); model.position.set(0, .04, 0); deer.add(model); }
        else world.scene.add(model);
      } else world.scene.add(model);
      animals[id] = model;
    }
    world.scene.userData.importedAnimals = [...new Set([...(world.scene.userData.importedAnimals || []),...Object.keys(animals)])];
    return animals;
  }

  function addForest(world, asset, quality) {
    const positions = [[-13,7,0,.95],[14,8,1,.85],[-20,-8,2,.84],[16,-8,0,.78],[-28,-25,1,.9],[28,-8,2,.82],[43,-22,0,.88],[-48,-50,1,1.08],[-53,-61,0,1.03],[50,-78,2,.95],[-62,-78,1,1.18],[61,-39,2,.93]];
    const count = quality === 'Düşük' ? 5 : quality === 'Orta' ? 7 : 10;
    const variants = ['pine_01','pine_02','pine_03']; const dummy = new T.Object3D(); let placed = 0;
    for (let variant = 0; variant < variants.length; variant++) {
      const entries = positions.slice(0,count).filter((_, index) => index % 3 === variant);
      for (const part of ['branches','foliage']) {
        const source = asset.scene.getObjectByName(`${variants[variant]}_${part}`);
        const mesh = source?.isMesh ? source : source?.children.find(child => child.isMesh);
        if (!mesh || !entries.length) continue;
        let material = mesh.material;
        if (part === 'foliage') { material = material.clone(); material.emissive.set('#7e9b57'); material.emissiveMap = material.map; material.emissiveIntensity = .32; }
        const instances = new T.InstancedMesh(mesh.geometry, material, entries.length);
        instances.name = `imported-pine:${variants[variant]}:${part}`; instances.castShadow = false; instances.receiveShadow = part === 'branches'; instances.userData.importedModel = true;
        entries.forEach(([x,z,,scale], index) => { dummy.position.set(x, world.height(x,z) + .025, z); dummy.rotation.set(0, (index * 1.7 + variant * .8), 0); dummy.scale.setScalar(scale); dummy.updateMatrix(); instances.setMatrixAt(index,dummy.matrix); });
        instances.instanceMatrix.needsUpdate = true; world.scene.add(instances);
      }
      placed += entries.length;
    }
    const rockSource = asset.scene.getObjectByName('forest_rock'); const rockMesh = rockSource?.isMesh ? rockSource : rockSource?.children.find(child => child.isMesh);
    if (rockMesh) {
      const rocks = [[-9,8,.65],[-30,-27,.75],[-46,-50,.95],[-54,-63,.8],[46,-68,.7]];
      const instances = new T.InstancedMesh(rockMesh.geometry,rockMesh.material,rocks.length); instances.name = 'imported-forest-rock'; instances.castShadow = false; instances.receiveShadow = true; instances.userData.importedModel = true;
      rocks.forEach(([x,z,scale],index)=>{dummy.position.set(x,world.height(x,z)+.05,z);dummy.rotation.set(0,index*1.9,0);dummy.scale.setScalar(scale);dummy.updateMatrix();instances.setMatrixAt(index,dummy.matrix);}); instances.instanceMatrix.needsUpdate=true;world.scene.add(instances);
    }
    const groundSource = asset.scene.getObjectByName('forest_ground'); const groundMesh = groundSource?.isMesh ? groundSource : groundSource?.children.find(child => child.isMesh);
    if (groundMesh) {
      const ground = groundMesh.clone(); ground.name = 'imported-forest-ground'; ground.userData.importedModel = true; ground.castShadow = false; ground.receiveShadow = true; ground.geometry = groundMesh.geometry.clone(); ground.material = groundMesh.material.clone(); ground.material.transparent = true; ground.material.opacity = .35; ground.material.depthWrite = false;
      const x = -46, z = -54; const p = ground.geometry.attributes.position;
      for (let i=0;i<p.count;i++) p.setY(i,world.height(x+p.getX(i),z+p.getZ(i))-world.height(x,z)+.08);
      p.needsUpdate=true; ground.geometry.computeVertexNormals(); ground.geometry.computeBoundingBox(); ground.geometry.computeBoundingSphere(); ground.position.set(x,world.height(x,z),z); world.scene.add(ground);
    }
    world.scene.userData.importedPines = placed;
  }

  function normalizeWeapon(asset, category, slot) {
    const model = asset.scene.clone(true);
    if (model.children.length === 1 && model.children[0].position) model.children[0].position.set(0, 0, 0);
    model.updateMatrixWorld(true);
    let box = new T.Box3().setFromObject(model); let size = box.getSize(new T.Vector3());
    if ((category === 'sword' || category === 'dagger') && box.max.y < .25 && box.min.y < -.2) model.rotation.z = Math.PI;
    model.updateMatrixWorld(true); box = new T.Box3().setFromObject(model); size = box.getSize(new T.Vector3());
    const longest = Math.max(size.x, size.y, size.z) || 1;
    const target = slot === 'bow' ? 1.0 : category === 'shield' ? .95 : 1.25;
    const scale = target / longest;
    model.scale.setScalar(scale); model.updateMatrixWorld(true);
    box = new T.Box3().setFromObject(model); const center = box.getCenter(new T.Vector3());
    model.position.x -= center.x; model.position.z -= center.z;
    if (category === 'sword' || category === 'dagger') model.position.y -= box.min.y - .02;
    else if (category === 'bow') model.position.y -= center.y;
    else model.position.y -= box.min.y + target * .2;
    model.traverse(object => {
      if (!object.isMesh) return;
      object.castShadow = false; object.receiveShadow = false;
      const materials = (Array.isArray(object.material) ? object.material : [object.material]).map(material => material.clone());
      object.material = Array.isArray(object.material) ? materials : materials[0];
      materials.forEach(material => {
        if (material.isMeshStandardMaterial && material.metalness > .5) { material.metalness = .42; material.roughness = Math.max(.34, material.roughness); }
        if (material.name === 'mat_Black Matte' && material.color?.getHex() === 0) { material.color.set('#333b36'); material.metalness = .18; material.roughness = .64; }
      });
    });
    return model;
  }

  async function setWeapon(world, slot, id) {
    const group = world.scene.getObjectByName(slot === 'sword' ? 'procedural-weapon' : 'procedural-bow');
    if (!group) return;
    const request = ++weaponRequests[slot];
    const pack = await loadPack();
    if (!pack.manifest.assets[id]) { id = pack.manifest.defaults[slot]; selection[slot] = id; }
    const asset = await getAsset(id);
    const entry = pack.manifest.assets[id];
    const model = normalizeWeapon(asset, entry.category, slot);
    if (activeWorld !== world || request !== weaponRequests[slot]) return;
    for (const child of [...group.children]) if (child.userData.importedModel) group.remove(child); else child.visible = false;
    mark(model, `imported-weapon:${slot}:${id}`); group.add(model);
    world.scene.userData.weaponModels ||= {}; world.scene.userData.weaponModels[slot] = id;
  }

  function enhance(world, options) {
    activeWorld = world;
    world.scene.userData.importedModels = true;
    const fitWeapons = () => {
      const narrow = world.camera.aspect < .8;
      const sword = world.scene.getObjectByName('procedural-weapon'), bow = world.scene.getObjectByName('procedural-bow');
      if (sword) { sword.position.x = narrow ? .13 : .34; sword.position.y = narrow ? -.27 : -.36; }
      if (bow) { bow.position.x = narrow ? .10 : .36; bow.position.y = narrow ? -.22 : -.27; bow.scale.setScalar(narrow ? .45 : .6); }
    };
    fitWeapons(); window.addEventListener('resize', fitWeapons); window.addEventListener('orientationchange', fitWeapons); window.addEventListener('ortacag-resize', fitWeapons);
    const originalCleanup = world.cleanup;
    world.cleanup = () => { if (activeWorld === world) activeWorld = null; window.removeEventListener('resize', fitWeapons); window.removeEventListener('orientationchange', fitWeapons); window.removeEventListener('ortacag-resize', fitWeapons); originalCleanup(); };
    const animalIds = ['rabbit','fawn','donkey','dog','ogre','dragon'];
    const tasks = [getAsset('houses').then(asset => { if (activeWorld === world) addHouses(world, asset); }), getAsset('castle').then(asset => { if (activeWorld === world) addCastle(world, asset); }), getAsset('grass').then(asset => { if (activeWorld === world) addGrass(world, asset, options.quality); }), getAsset('forest').then(asset => { if (activeWorld === world) addForest(world, asset, options.quality); }), ...animalIds.map(id => getAsset(id).then(asset => { if (activeWorld === world) addAnimals(world, {[id]:asset}); })), setWeapon(world, 'sword', selection.sword), setWeapon(world, 'bow', selection.bow)];
    world.modelsReady = Promise.allSettled(tasks).then(results => { world.scene.userData.modelFailures = results.filter(result => result.status === 'rejected').map(result => String(result.reason)); if (world.scene.userData.modelFailures.length) console.warn('Ortaçağ model yükleme:', world.scene.userData.modelFailures); document.documentElement.dataset.models = 'ready'; return results; });
    return world;
  }

  const originalCreateWorld = globalThis.createWorld;
  if (typeof originalCreateWorld === 'function') globalThis.createWorld = function(host, options) { return enhance(originalCreateWorld(host, options), options || {}); };

  function saveSelection() { try { localStorage.setItem('ortacag-model-selection', JSON.stringify(selection)); } catch {} }
  function toast(message) {
    const root = document.getElementById('toast-root'); if (!root) return;
    root.innerHTML = `<div class="toast success" role="status"><span>✓</span><p>${message}</p><button aria-label="Bildirimi kapat">×</button></div>`;
    root.querySelector('button').onclick = () => { root.innerHTML = ''; };
    setTimeout(() => { if (root.textContent.includes(message)) root.innerHTML = ''; }, 3200);
  }

  function decorateInventory(panel, tab, selectedItem) {
    if (panel !== 'inventory' || tab !== 'equipment') return;
    const parent = document.querySelector('#modal-root .inventory-panel');
    if (!parent) return;
    let button = parent.querySelector('.model-catalog-launch');
    if (!button) {
      button = document.createElement('button'); button.type = 'button'; button.className = 'model-catalog-launch'; button.innerHTML = 'Silah modelleri <span>109 model</span>';
      parent.appendChild(button);
    }
    button.dataset.slot = selectedItem === 'bow' ? 'bow' : 'sword';
    button.onclick = event => { event.stopPropagation(); openCatalog(button.dataset.slot); };
  }

  function renderCatalog() {
    if (!catalog) return;
    const list = catalog.querySelector('.model-list');
    const entries = Object.entries(catalog.manifest.assets).filter(([,entry]) => entry.kind === 'weapon');
    const filtered = entries.filter(([,entry]) => (catalogCategory === 'all' || entry.category === catalogCategory) && `${entry.label} ${entry.name}`.toLocaleLowerCase('tr').includes(catalogFilter.toLocaleLowerCase('tr')));
    list.innerHTML = '';
    if (!filtered.length) { const empty = document.createElement('div'); empty.className = 'model-empty'; empty.textContent = 'Bu aramayla eşleşen model yok.'; list.appendChild(empty); }
    for (const [id, entry] of filtered) {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'model-option'; button.dataset.modelId = id; button.classList.toggle('selected', selection[catalogSlot] === id); button.title = entry.name;
      const text = document.createElement('span'); text.textContent = entry.label; const small = document.createElement('small'); small.textContent = categoryNames[entry.category] || 'Diğer'; text.appendChild(small); button.appendChild(text);
      if (selection[catalogSlot] === id) { const check = document.createElement('b'); check.textContent = '✓'; button.appendChild(check); }
      button.onclick = event => { event.stopPropagation(); selection[catalogSlot] = id; saveSelection(); if (activeWorld) setWeapon(activeWorld, catalogSlot, id).catch(error => console.warn(error)); renderCatalog(); const message = `${entry.label} ${catalogSlot === 'sword' ? 'kılıç' : 'yay'} slotuna eklendi.`; const status = catalog?.querySelector('footer span'); if (status) status.textContent = message; toast(message); };
      list.appendChild(button);
    }
    catalog.querySelectorAll('[data-slot]').forEach(button => button.classList.toggle('active', button.dataset.slot === catalogSlot));
  }

  function closeCatalog() { if (!catalog) return; catalog.remove(); catalog = null; previousFocus?.focus?.(); previousFocus = null; }

  async function openCatalog(slot = 'sword') {
    if (catalog) { catalogSlot = slot; renderCatalog(); return; }
    previousFocus = document.activeElement; catalogSlot = slot; catalogFilter = ''; catalogCategory = 'all';
    const backdrop = document.createElement('div'); backdrop.className = 'model-catalog-backdrop'; backdrop.innerHTML = `<section class="model-catalog" role="dialog" aria-modal="true" aria-label="Silah modelleri"><header><div><span>3D MODEL KOLEKSİYONU</span><h2>Silah modelleri</h2><p>109 model · Görünüm değişir, oyun dengesi aynı kalır.</p></div><button class="model-catalog-close" aria-label="Kapat">×</button></header><div class="model-slot-tabs"><button data-slot="sword">1 • Kılıç slotu</button><button data-slot="bow">2 • Yay slotu</button></div><div class="model-filters"><input aria-label="Model ara" placeholder="Model ara…"><select aria-label="Model kategorisi"><option value="all">Tüm kategoriler</option>${Object.entries(categoryNames).map(([id,name]) => `<option value="${id}">${name}</option>`).join('')}</select></div><div class="model-list" role="list"><div class="model-empty">Modeller hazırlanıyor…</div></div><footer><span>Seçim bu cihazda kaydedilir.</span><button class="model-catalog-done">Kapat</button></footer></section>`;
    document.body.appendChild(backdrop); catalog = backdrop;
    backdrop.querySelector('.model-catalog-close').onclick = closeCatalog; backdrop.querySelector('.model-catalog-done').onclick = closeCatalog;
    backdrop.addEventListener('click', event => { if (event.target === backdrop) closeCatalog(); });
    backdrop.querySelectorAll('[data-slot]').forEach(button => button.onclick = () => { catalogSlot = button.dataset.slot; renderCatalog(); });
    backdrop.querySelector('input').addEventListener('input', event => { catalogFilter = event.target.value; renderCatalog(); });
    backdrop.querySelector('select').addEventListener('change', event => { catalogCategory = event.target.value; renderCatalog(); });
    backdrop.querySelector('input').focus();
    try { backdrop.manifest = (await loadPack()).manifest; if (catalog === backdrop) renderCatalog(); } catch (error) { if (catalog === backdrop) backdrop.querySelector('.model-list').innerHTML = '<div class="model-empty">Model paketi açılamadı.</div>'; console.warn(error); }
  }

  document.addEventListener('keydown', event => { if (catalog && event.code === 'Escape') { event.preventDefault(); event.stopPropagation(); closeCatalog(); } }, true);
  globalThis.ORTACAG_MODELS = {ready:loadPack,getAsset,normalizeWeapon,selection,decorateInventory,openCatalog,closeCatalog,get world(){return activeWorld;}};
  setTimeout(() => { loadPack().catch(error => console.warn('Ortaçağ model paketi:', error)); }, 0);
})();
