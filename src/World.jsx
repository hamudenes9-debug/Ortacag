import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

const objects = [
  { id: 'herb1', type: 'herb', x: -3, z: 3, label: 'Şifalı ot topla' },
  { id: 'herb2', type: 'herb', x: -6, z: -5, label: 'Şifalı ot topla' },
  { id: 'herb3', type: 'herb', x: 3, z: -10, label: 'Şifalı ot topla' },
  { id: 'herb4', type: 'herb', x: -10, z: -16, label: 'Şifalı ot topla' },
  { id: 'herb5', type: 'herb', x: -13, z: -24, label: 'Şifalı ot topla' },
  { id: 'elder', type: 'npc', x: 8, z: -23, label: 'Muhtar ile konuş' },
  { id: 'smith', type: 'smith', x: 14, z: -27, label: 'Demirciyi ziyaret et' },
  { id: 'deer', type: 'animal', x: -15, z: -23, label: 'Geyiği avla' },
  { id: 'wolf', type: 'animal', x: -20, z: -38, label: 'Kurdu uzaklaştır' },
  { id: 'iron', type: 'iron', x: -22, z: -36, label: 'Demir cevheri topla' },
  { id: 'cave', type: 'cave', x: -37, z: -63, label: 'Mağarayı keşfet' },
];

export default function World({ active, paused, quality, onInteract, onProximity, onMove, destination, travelToken, collected, selectedItem, startPosition, stamina }) {
  const host = useRef(null);
  const runtime = useRef(null);
  const startRef = useRef(startPosition); startRef.current = startPosition;
  const callbacks = useRef({ onInteract, onProximity, onMove, collected, selectedItem, paused, stamina });
  callbacks.current = { onInteract, onProximity, onMove, collected, selectedItem, paused, stamina };

  useEffect(() => {
    if (!active || !host.current) return;
    const el = host.current;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#a6b9ae');
    scene.fog = new THREE.FogExp2('#a6b9ae', 0.009);
    const camera = new THREE.PerspectiveCamera(65, el.clientWidth / el.clientHeight, 0.1, 450);
    camera.position.set(startRef.current?.x||0, 2, startRef.current?.z??12);
    camera.rotation.order = 'YXZ';
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, quality==='Düşük'?1:quality==='Orta'?1.25:1.7));
    renderer.setSize(el.clientWidth, el.clientHeight);
    renderer.shadowMap.enabled = quality!=='Düşük';
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    el.appendChild(renderer.domElement);
    const ambient = new THREE.HemisphereLight('#e6e4b8', '#344f39', 2.15);
    scene.add(ambient);
    const sun = new THREE.DirectionalLight('#ffdc9e', 3.2);
    sun.position.set(-55, 75, -45); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.camera.left = -75; sun.shadow.camera.right = 75; sun.shadow.camera.top = 75; sun.shadow.camera.bottom = -75; sun.shadow.normalBias = .08;
    scene.add(sun);
    const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: .95, ...extra });
    const materials = { grass: mat('#59764a'), grass2: mat('#6d8650'), trunk: mat('#624633'), leaf: mat('#345a3d'), leaf2: mat('#47754b'), stone: mat('#777c6a'), stone2: mat('#9b9679'), roof: mat('#8b4f35'), wall: mat('#d0b687'), wood: mat('#5b3e2c'), water: mat('#538d88', { metalness: .35, roughness: .2 }), gold: mat('#d8ad5a'), dark: mat('#283b33'), skin: mat('#b88d65'), cloth: mat('#76563e') };
    const mesh = (geometry, material, x=0,y=0,z=0, parent=scene) => { const m = new THREE.Mesh(geometry, material); m.position.set(x,y,z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
    const box = (w,h,d, material,x,y,z,parent) => mesh(new THREE.BoxGeometry(w,h,d), material,x,y,z,parent);
    const cylinder = (r1,r2,h,material,x,y,z,parent,segments=8) => mesh(new THREE.CylinderGeometry(r1,r2,h,segments),material,x,y,z,parent);
    const terrain = new THREE.PlaneGeometry(260, 260, 100, 100); terrain.rotateX(-Math.PI/2);
    const pos = terrain.attributes.position;
    const river = (z) => -18 + Math.sin(z*.045)*7;
    const height = (x,z) => {const base=Math.sin(x*.055)*1.3 + Math.cos(z*.075)*.75 + Math.sin(x*.12+z*.08)*.35;const d=Math.abs(x-river(z));return d<5?-.45:d<8?-.45+(d-5)/3*(base+.45):base;};
    for (let i=0;i<pos.count;i++) { const x=pos.getX(i), z=pos.getZ(i); pos.setY(i,height(x,z)); }
    terrain.computeVertexNormals(); const grassCanvas=document.createElement('canvas');grassCanvas.width=128;grassCanvas.height=128;const grassCtx=grassCanvas.getContext('2d');const grassData=grassCtx.createImageData(128,128);for(let i=0;i<grassData.data.length;i+=4){const v=190+Math.random()*65;grassData.data[i]=v;grassData.data[i+1]=v;grassData.data[i+2]=v;grassData.data[i+3]=255;}grassCtx.putImageData(grassData,0,0);const grassTexture=new THREE.CanvasTexture(grassCanvas);grassTexture.wrapS=grassTexture.wrapT=THREE.RepeatWrapping;grassTexture.repeat.set(45,45);grassTexture.colorSpace=THREE.SRGBColorSpace;mesh(terrain,mat('#71894f',{map:grassTexture}));
    const riverGeo = new THREE.BufferGeometry(); const rv=[],ri=[];
    for(let i=0;i<=120;i++){const z=-130+i*2.2;const x=river(z);rv.push(x-4,.03,z,x+4,.03,z);if(i<120){const n=i*2;ri.push(n,n+1,n+2,n+1,n+3,n+2);}}
    riverGeo.setAttribute('position',new THREE.Float32BufferAttribute(rv,3));riverGeo.setIndex(ri);riverGeo.computeVertexNormals();const riverMesh=mesh(riverGeo,materials.water);riverMesh.material.side=THREE.DoubleSide;
    const pathGeo = new THREE.PlaneGeometry(4,100,1,30);pathGeo.rotateX(-Math.PI/2);const pp=pathGeo.attributes.position;for(let i=0;i<pp.count;i++){const z=pp.getZ(i);const x=pp.getX(i);pp.setX(i,x+Math.sin(z*.065)*2);pp.setY(i,height(x+Math.sin(z*.065)*2,z)+.08);}pathGeo.computeVertexNormals();mesh(pathGeo,mat('#a18b5d'));
    function tree(x,z,scale=1) { const g=new THREE.Group();g.position.set(x,height(x,z),z);g.scale.setScalar(scale);scene.add(g);cylinder(.25,.42,3,materials.trunk,0,1.5,0,g);for(let j=0;j<3;j++){const cone=mesh(new THREE.ConeGeometry(1.65-j*.3,3.4-j*.45,7),j%2?materials.leaf2:materials.leaf,0,3+j*1.1,0,g);cone.rotation.y=j*.6;} }
    let seed=93;const rand=()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646;};
    for(let i=0;i<210;i++){const x=(rand()-.5)*200,z=(rand()-.5)*200;if(Math.abs(x-river(z))<8||Math.abs(x)<12&&z>-45&&z<15||x>12&&x<32&&z>-45&&z<-10)continue;tree(x,z,.65+rand()*1.1);}
    for(let i=0;i<25;i++){const x=-125+i*10;const z=-110-rand()*25;const h=18+rand()*25;const mountain=mesh(new THREE.ConeGeometry(20+rand()*12,h,7),mat(i%2?'#657d70':'#738778'),x,h/2-3,z);mountain.rotation.y=rand()*6;const cap=mesh(new THREE.ConeGeometry(8,h*.3,7),mat('#d4d8c4'),x,h*.83-3,z);cap.rotation.y=mountain.rotation.y;}
    function house(x,z,rot=0,scale=1) {const g=new THREE.Group();g.position.set(x,height(x,z),z);g.rotation.y=rot;g.scale.setScalar(scale);scene.add(g);box(5,3.3,4,materials.wall,0,1.65,0,g);for(const xx of [-2.4,2.4])for(const zz of [-1.95,1.95])box(.2,3.5,.2,materials.wood,xx,1.75,zz,g);box(5.1,.18,4.2,materials.wood,0,3.3,0,g);box(5,.18,.18,materials.wood,0,1.1,2.05,g);const roofGeo=new THREE.BufferGeometry();roofGeo.setAttribute('position',new THREE.Float32BufferAttribute([-3,3.1,-2.5,3,3.1,-2.5,0,5.5,-2.5,-3,3.1,2.5,0,5.5,2.5,3,3.1,2.5,-3,3.1,-2.5,0,5.5,-2.5,0,5.5,2.5,-3,3.1,-2.5,0,5.5,2.5,-3,3.1,2.5,3,3.1,-2.5,3,3.1,2.5,0,5.5,2.5,3,3.1,-2.5,0,5.5,2.5,0,5.5,-2.5],3));roofGeo.computeVertexNormals();const roof=mesh(roofGeo,materials.roof,0,0,0,g);roof.material.side=THREE.DoubleSide;box(.8,1.8,.15,materials.wood,0,.9,2.08,g);for(const xx of [-1.4,1.4]){box(.65,.8,.12,materials.wood,xx,1.9,2.08,g);box(.45,.57,.14,mat('#e6be73',{emissive:'#a9762e',emissiveIntensity:.35}),xx,1.9,2.15,g);box(.07,.6,.16,materials.wood,xx,1.9,2.23,g);}box(.7,2,.7,materials.stone,1.6,4.5,-1,g);}
    [[10,-35,0,1],[18,-36,0,1.1],[25,-30,-.3,.9],[18,-18,-.3,.8],[28,-20,-.3,1],[6,-44,.2,1.1],[17,-48,.2,1.2],[28,-46,.2,.9],[-3,-35,.3,.85],[-5,-47,.3,.8],[34,-36,-.4,1]].forEach(v=>house(...v));
    function tower(x,z,r=2,h=9){const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);cylinder(r,r*1.12,h,materials.stone,0,h/2,0,g,12);cylinder(r*1.22,r*1.22,.8,materials.stone2,0,h-.3,0,g,12);for(let j=0;j<8;j++){const a=j*Math.PI/4;box(.7,1,.7,materials.stone2,Math.cos(a)*r*1.1,h+.3,Math.sin(a)*r*1.1,g);}for(let j=1;j<4;j++){box(.45,1.1,.1,materials.dark,0,j*2,r+.05,g);}return g;}
    const hill=mesh(new THREE.DodecahedronGeometry(16,1),materials.stone,37,0,-75);hill.scale.set(1.1,.4,.8);const castle=new THREE.Group();castle.position.set(37,3,-75);scene.add(castle);box(15,10,12,materials.stone,0,5,0,castle);box(15.3,.7,12.3,materials.stone2,0,10,0,castle);for(let i=-6;i<=6;i+=2)box(1,1.3,1,materials.stone2,i,10.8,6,castle);for(const x of [-8,8])for(const z of [-6,6]){cylinder(2,2.3,13,materials.stone,x,6.5,z,castle,10);const roof=mesh(new THREE.ConeGeometry(2.7,4,10),materials.roof,x,15,z,castle);roof.rotation.y=.3;}for(const x of [-4,0,4]){box(1,2,.2,materials.dark,x,6,6.1,castle);box(1,2,.2,materials.dark,x,3,6.1,castle);}box(2.5,4,.3,materials.dark,0,2,6.2,castle);cylinder(.08,.08,8,materials.wood,0,13,0,castle);box(2,1,.1,materials.roof,1,16,0,castle);
    const bridgeZ=-22,bridgeX=river(bridgeZ);for(let i=-6;i<=6;i++){const h=.8+Math.sin((i+6)/12*Math.PI)*.65;box(1.05,.4,3,materials.stone2,bridgeX+i,h,bridgeZ);for(const side of [-1,1]){box(.35,1,1,materials.stone,bridgeX+i,h+.5,bridgeZ+side*1.5);}}
    for(let i=0;i<110;i++){const x=(rand()-.5)*95,z=(rand()-.5)*95;if(Math.abs(x-river(z))<6||Math.abs(x)<3)continue;const s=.2+rand()*.7;const rock=mesh(new THREE.DodecahedronGeometry(s,0),i%3?materials.stone:materials.stone2,x,height(x,z)+s*.3,z);rock.scale.set(1.3,.7,1);rock.rotation.y=rand()*6;}
    const herbMeshes=[];for(const o of objects.filter(o=>o.type==='herb')){const g=new THREE.Group();g.position.set(o.x,height(o.x,o.z),o.z);scene.add(g);for(let i=0;i<5;i++){const a=i*1.25;const stem=cylinder(.035,.045,.65,materials.leaf2,Math.cos(a)*.15,.3,Math.sin(a)*.15,g,5);stem.rotation.z=Math.cos(a)*.3;const leaf=mesh(new THREE.SphereGeometry(.22,5,4),mat(i%2?'#a8bc72':'#71a35d'),Math.cos(a)*.25,.55,Math.sin(a)*.25,g);leaf.scale.set(.45,1,.6);leaf.rotation.z=Math.cos(a)*.5;}const glow=mesh(new THREE.RingGeometry(.45,.52,24),new THREE.MeshBasicMaterial({color:'#e8d589',transparent:true,opacity:.7,side:THREE.DoubleSide}),0,.08,0,g);glow.rotation.x=-Math.PI/2;herbMeshes.push({id:o.id,g,glow});}
    function person(x,z,color){const g=new THREE.Group();g.position.set(x,height(x,z),z);scene.add(g);cylinder(.32,.45,1.15,mat(color),0,.9,0,g);mesh(new THREE.SphereGeometry(.24,8,8),materials.skin,0,1.75,0,g);for(const xx of [-.17,.17])box(.17,.65,.2,materials.wood,xx,.32,0,g);for(const xx of [-.43,.43])box(.17,.75,.18,mat(color),xx,1,0,g);return g;}
    person(8,-23,'#806d43');person(14,-27,'#4d6656');person(19,-32,'#8b654d');person(4,-31,'#7e6653');
    const deer=new THREE.Group();deer.position.set(-15,height(-15,-23),-23);scene.add(deer);const body=mesh(new THREE.SphereGeometry(.7,10,8),mat('#8e7250'),0,.8,0,deer);body.scale.set(.6,.7,1.3);for(const x of [-.28,.28])for(const z of [-.55,.55])box(.12,.75,.12,materials.wood,x,.35,z,deer);const head=mesh(new THREE.SphereGeometry(.3,8,7),materials.cloth,0,1.25,.8,deer);head.scale.set(.75,1,1.2);for(const x of [-.15,.15]){const ant=cylinder(.025,.045,.55,materials.wall,x,1.6,.8,deer,5);ant.rotation.z=x;}
    const wolf=new THREE.Group();wolf.position.set(-20,height(-20,-38),-38);scene.add(wolf);const wolfBody=mesh(new THREE.SphereGeometry(.6,8,6),mat('#657064'),0,.65,0,wolf);wolfBody.scale.set(.65,.7,1.3);for(const x of [-.24,.24])for(const z of [-.4,.4])box(.12,.6,.12,materials.dark,x,.25,z,wolf);const wolfHead=mesh(new THREE.SphereGeometry(.25,8,6),materials.dark,0,.9,.65,wolf);wolfHead.scale.set(.8,.9,1.3);for(const x of [-.13,.13])mesh(new THREE.ConeGeometry(.1,.3,4),materials.dark,x,1.15,.65,wolf);
    const cave=mesh(new THREE.DodecahedronGeometry(7,1),materials.stone,-37,3,-63);cave.scale.set(1.1,.8,.8);mesh(new THREE.SphereGeometry(2.6,12,10),materials.dark,-37,1.8,-57).scale.set(1,1.15,.3);
    const skyGeo=new THREE.SphereGeometry(220,32,16);const skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,uniforms:{top:{value:new THREE.Color('#4e8eae')},bottom:{value:new THREE.Color('#e8d5a2')}},vertexShader:'varying vec3 vPos; void main(){vPos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:'uniform vec3 top; uniform vec3 bottom; varying vec3 vPos; void main(){float h=normalize(vPos).y;gl_FragColor=vec4(mix(bottom,top,max(pow(max(h,0.0),.35),0.0)),1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'});mesh(skyGeo,skyMat);
    const sunBall=mesh(new THREE.SphereGeometry(4,24,16),new THREE.MeshBasicMaterial({color:'#ffe5a3'}),-90,75,-140);const cloudCanvas=document.createElement('canvas');cloudCanvas.width=128;cloudCanvas.height=64;const cloudCtx=cloudCanvas.getContext('2d');for(let i=0;i<8;i++){const x=25+Math.random()*78,y=25+Math.random()*15,r=14+Math.random()*15;const grad=cloudCtx.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,'rgba(255,249,219,.6)');grad.addColorStop(1,'rgba(255,249,219,0)');cloudCtx.fillStyle=grad;cloudCtx.fillRect(x-r,y-r,r*2,r*2);}const cloudTexture=new THREE.CanvasTexture(cloudCanvas);for(let i=0;i<10;i++){const cloud=new THREE.Sprite(new THREE.SpriteMaterial({map:cloudTexture,transparent:true,opacity:.4,depthWrite:false}));cloud.position.set(-110+i*25,35+Math.sin(i)*8,-110);cloud.scale.set(35,13,1);scene.add(cloud);}
    const grassGeo=new THREE.ConeGeometry(.08,.35,3);const grassInst=new THREE.InstancedMesh(grassGeo,materials.grass2,420);const dummy=new THREE.Object3D();for(let i=0;i<420;i++){const x=(rand()-.5)*90,z=(rand()-.5)*85;if(Math.abs(x-river(z))<6||Math.abs(x)<3){dummy.scale.setScalar(0);}else{dummy.position.set(x,height(x,z)+.12,z);dummy.rotation.set(0,rand()*6,rand()*.4);dummy.scale.setScalar(.6+rand()*.8);}dummy.updateMatrix();grassInst.setMatrixAt(i,dummy.matrix);}scene.add(grassInst);
    const weapon=new THREE.Group();weapon.position.set(.34,-.36,-.9);weapon.scale.setScalar(.28);weapon.rotation.set(.08,-.12,-.27);camera.add(weapon);scene.add(camera);const arm=mesh(new THREE.CylinderGeometry(.105,.14,.48,8),mat('#65775a'),0,-.26,.08,weapon);arm.rotation.x=.35;mesh(new THREE.SphereGeometry(.11,8,7),materials.skin,0,-.03,.02,weapon);box(.085,.32,.08,materials.wood,0,.1,0,weapon);box(.31,.065,.09,materials.gold,0,.27,0,weapon);const blade=mesh(new THREE.BoxGeometry(.1,.7,.035),mat('#b8c6b5',{metalness:.7,roughness:.25}),0,.64,0,weapon);blade.rotation.z=-.06;mesh(new THREE.ConeGeometry(.055,.14,4),mat('#d8dfc1',{metalness:.6,roughness:.25}),0,1.04,0,weapon);weapon.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false;}});const bow=new THREE.Group();bow.position.set(.36,-.27,-.82);bow.scale.setScalar(.6);camera.add(bow);const bowCurve=new THREE.CatmullRomCurve3([new THREE.Vector3(.1,-.43,0),new THREE.Vector3(.3,-.2,0),new THREE.Vector3(.34,0,0),new THREE.Vector3(.3,.2,0),new THREE.Vector3(.1,.43,0)]);mesh(new THREE.TubeGeometry(bowCurve,18,.025,6,false),materials.wood,0,0,0,bow);const stringGeo=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(.1,-.43,0),new THREE.Vector3(.1,.43,0)]);bow.add(new THREE.Line(stringGeo,new THREE.LineBasicMaterial({color:'#e6d6a0'})));bow.visible=false;
    const keys={};let yaw=0,pitch=0,drag=false,lastX=0,lastY=0,near=null,lastNear='',frame=0,lastMove=0,alive=true,swing=0;
    const interact=()=>{if(callbacks.current.paused)return;if(near)callbacks.current.onInteract(near);else callbacks.current.onProximity({hint:'Yakında etkileşime geçebileceğin bir şey yok.'});};
    const keydown=e=>{if(callbacks.current.paused||e.repeat)return;if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();keys[e.code]=true;if(e.code==='KeyE')interact();if(e.code==='KeyF'&&near?.type==='animal')interact();};
    const keyup=e=>{keys[e.code]=false;};
    const mousemove=e=>{if(callbacks.current.paused)return;if(document.pointerLockElement===renderer.domElement||drag){yaw-=e.movementX*.0025;pitch-=e.movementY*.0025;pitch=Math.max(-1.1,Math.min(1.1,pitch));}};
    const mousedown=e=>{if(callbacks.current.paused)return;if(e.button===0){drag=true;lastX=e.clientX;lastY=e.clientY;swing=.5;const lock=renderer.domElement.requestPointerLock?.();if(lock?.catch)lock.catch(()=>{});if(near?.type==='animal')interact();}};
    const mouseup=()=>{drag=false;};
    let touchX=0,touchY=0;const touchstart=e=>{if(e.touches[0]){touchX=e.touches[0].clientX;touchY=e.touches[0].clientY;}};const touchmove=e=>{if(callbacks.current.paused||!e.touches[0])return;e.preventDefault();const x=e.touches[0].clientX,y=e.touches[0].clientY;yaw-=(x-touchX)*.005;pitch-=(y-touchY)*.005;pitch=Math.max(-1.1,Math.min(1.1,pitch));touchX=x;touchY=y;};renderer.domElement.addEventListener('touchstart',touchstart,{passive:true});renderer.domElement.addEventListener('touchmove',touchmove,{passive:false});
    window.addEventListener('keydown',keydown);window.addEventListener('keyup',keyup);window.addEventListener('mousemove',mousemove);renderer.domElement.addEventListener('mousedown',mousedown);window.addEventListener('mouseup',mouseup);
    const resize=()=>{camera.aspect=el.clientWidth/el.clientHeight;camera.updateProjectionMatrix();renderer.setSize(el.clientWidth,el.clientHeight);};window.addEventListener('resize',resize);
    const clock=new THREE.Clock();
    const animate=()=>{if(!alive)return;frame=requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.05);const t=clock.elapsedTime;let dx=0,dz=0;if(keys.KeyW||keys.ArrowUp)dz-=1;if(keys.KeyS||keys.ArrowDown)dz+=1;if(keys.KeyA||keys.ArrowLeft)dx-=1;if(keys.KeyD||keys.ArrowRight)dx+=1;const moving=!callbacks.current.paused&&(dx!==0||dz!==0);if(moving){const speed=keys.ShiftLeft&&callbacks.current.stamina>0?8:4.5;const norm=Math.hypot(dx,dz);dx/=norm;dz/=norm;camera.position.x+=(dx*Math.cos(yaw)+dz*Math.sin(yaw))*speed*dt;camera.position.z+=(dz*Math.cos(yaw)-dx*Math.sin(yaw))*speed*dt;camera.position.x=Math.max(-95,Math.min(95,camera.position.x));camera.position.z=Math.max(-95,Math.min(95,camera.position.z));camera.position.y=height(camera.position.x,camera.position.z)+2+Math.sin(t*9)*.045;if(t-lastMove>.5){callbacks.current.onMove({x:camera.position.x,z:camera.position.z,sprint:!!keys.ShiftLeft});lastMove=t;}}camera.rotation.set(pitch,yaw,0);
      near=null;let nearest=5.5;for(const o of objects){if(callbacks.current.collected.includes(o.id))continue;const d=Math.hypot(camera.position.x-o.x,camera.position.z-o.z);if(d<nearest){near=o;nearest=d;}}
      const nextNear=near?.id||'';if(nextNear!==lastNear){lastNear=nextNear;callbacks.current.onProximity(near);}
      herbMeshes.forEach(({id,g,glow})=>{g.visible=!callbacks.current.collected.includes(id);glow.material.opacity=.45+Math.sin(t*2)*.2;});
      riverMesh.position.y=Math.sin(t*.6)*.035;deer.visible=!callbacks.current.collected.includes('deer');wolf.visible=!callbacks.current.collected.includes('wolf');if(swing>0){swing-=dt;weapon.rotation.z=-.27-Math.sin(swing*9)*.7;weapon.rotation.x=.08-Math.sin(swing*9)*.35;}else{weapon.rotation.z=-.27;weapon.rotation.x=.08;}weapon.visible=callbacks.current.selectedItem===0;bow.visible=callbacks.current.selectedItem===1;renderer.render(scene,camera);};animate();
    runtime.current={camera,scene,renderer,interact};
    return()=>{alive=false;cancelAnimationFrame(frame);window.removeEventListener('keydown',keydown);window.removeEventListener('keyup',keyup);window.removeEventListener('mousemove',mousemove);window.removeEventListener('mouseup',mouseup);window.removeEventListener('resize',resize);renderer.domElement.removeEventListener('touchstart',touchstart);renderer.domElement.removeEventListener('touchmove',touchmove);if(document.pointerLockElement===renderer.domElement)document.exitPointerLock?.();scene.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material.dispose();}});renderer.dispose();el.removeChild(renderer.domElement);runtime.current=null;};
  },[active,quality]);

  useEffect(()=>{if(!destination||!runtime.current)return;const targets={village:[7, -20],blacksmith:[14,-23],river:[-12,-13],cave:[-35,-59],castle:[34,-62]};const p=targets[destination];if(p){runtime.current.camera.position.set(p[0],2,p[1]);runtime.current.camera.rotation.set(0,0,0);}},[destination,travelToken,active,quality]);
  useEffect(()=>{if(paused&&runtime.current&&document.pointerLockElement===runtime.current.renderer.domElement)document.exitPointerLock?.();},[paused]);

  return <div ref={host} className="world-canvas" aria-label="Birinci şahıs oyun dünyası" />;
}
