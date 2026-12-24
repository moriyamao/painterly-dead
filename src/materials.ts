import * as THREE from 'three';
import { quality } from './quality';

// Static-camera captures and paused games use simulation time.
export const waterTime = { value: 0 };
/** 1 draws the red outline round enemies. Scenes leave it out: nobody should know yet who is one of them. */
export const enemyMark = { value: 1 };
const weather = { value: 0.65 };
/** Colour of the mist near the ground, and how high it stands and how far off it is thickest, in metres. The city has smoke lit from below. */
const MIST = [new THREE.Vector3(0.048, 0.077, 0.125), new THREE.Vector2(12, 65)] as const, SMOKE = [new THREE.Vector3(0.17, 0.082, 0.04), new THREE.Vector2(58, 190)] as const;
const veilColor = { value: MIST[0].clone() }, veilSize = { value: MIST[1].clone() };
export function smoky(on: boolean) { const [c, s] = on ? SMOKE : MIST; veilColor.value.copy(c); veilSize.value.copy(s); }


// Camera defaults. Perspective reciprocal W gives depth independently of clip planes.
export const GB_NEAR = 0.05;
export const GB_FAR = 320;

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Every scene material is patched so its fragment shader also writes
 * view-space normal + linear depth to colour attachment 1 (the G-buffer the
 * stroke pass reads).
 */
// The stroke shader only needs normal.xy. Reserve blue for enemy silhouettes.
export function markEnemy(m: THREE.MeshLambertMaterial) {
  m.defines = { ...m.defines, ENEMY: 1 };
  m.needsUpdate = true;
  return m;
}

/** Instanced bodies that turn: keep the plain texture coordinates, so the paint does not slide over them. */
export function markFigure(m: THREE.MeshLambertMaterial) {
  m.defines = { ...m.defines, FIGURE: 1 };
  return m;
}

function patch<T extends THREE.Material>(m: T): T {
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = waterTime;
    s.uniforms.uMark = enemyMark;
    s.uniforms.uMist = weather; s.uniforms.uVeil = veilColor; s.uniforms.uVeilSize = veilSize;
    s.uniforms.uDetail = { get value() { return quality.shadow / 1024; } };
    s.vertexShader = 'varying vec3 vWorld;\n' + s.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      vWorld = cameraPosition + mvPosition.xyz * mat3(viewMatrix);
    `);
    // Preserve boxGeo's per-face UV scale on the level's axis-aligned instances.
    s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', `
      #include <uv_vertex>
      #if defined(USE_INSTANCING) && defined(USE_MAP) && !defined(ENEMY) && !defined(FIGURE)
        vec3 size = vec3(instanceMatrix[0].x, instanceMatrix[1].y, instanceMatrix[2].z);
        vMapUv *= abs(normal.x) > 0.5 ? size.zy : abs(normal.y) > 0.5 ? size.xz : size.xy;
      #endif
    `);
    s.fragmentShader =
      'varying vec3 vWorld; uniform float uTime, uMist, uDetail, uMark; uniform vec3 uVeil; uniform vec2 uVeilSize;\nlayout(location = 1) out highp vec4 gND;\n' +
      s.fragmentShader.replace('#include <opaque_fragment>', `
        // Diffuse window fill and floor bounce, with soft furniture footprints.
        if (vWorld.x > 11. && vWorld.x < 20. && vWorld.z > 22. && vWorld.z < 34. && vWorld.y < 3.) {
          float fill = 1.-smoothstep(.4,5.,length((vWorld.xz-vec2(15.5,34.))*vec2(1.25,.8)));
          outgoingLight += diffuseColor.rgb * (vec3(.045,.086,.14)*fill + vec3(.025,.016,.009)*(1.-vWorld.y/3.));
          if (vWorld.y < .03) {
            vec2 seat = abs(vWorld.xz-vec2(14.,33.3))-vec2(1.,.5);
            vec2 chair = abs(vWorld.xz-vec2(12.,23.2))-.4;
            outgoingLight *= .38+.62*smoothstep(-.1,.25,min(max(seat.x,seat.y),max(chair.x,chair.y)));
          }
        }
        #ifdef FABRIC
          float edge = 1.-abs(dot(normal,normalize(vViewPosition)));
          outgoingLight += diffuseColor.rgb * edge*edge*.37;
        #endif
        #ifdef BANK
          vec2 foot = abs(vWorld.xz-vec2(52.,34.18));
          float dist = length(vec2(foot.x-3.,foot.y));
          outgoingLight += vec3(.05,.11,.16)*(1.-smoothstep(.1,1.55,dist));
          outgoingLight *= .3+.7*smoothstep(.11,.47,dist);
          float rim = max(abs(vWorld.x-52.),abs(vWorld.z-30.));
          if (rim < 4.55 && uDetail > 0.) {
            float wash = sin(dot(vWorld.xz,vec2(2.,3.))+uTime+sin(vWorld.z*5.));
            outgoingLight += vec3(.009,.021,.028)*(1.-smoothstep(4.,4.55,rim))*(.68+.32*wash);
          }
        #endif
        #ifdef POND
          vec2 p = vWorld.xz - vec2(52.,30.);
          float t = uDetail > 0. ? uTime : 0.;
          float ripple = sin(p.y*19.+t*2.+sin(p.x*5.+t));
          float lace = ripple + sin(p.x*3.-p.y*4.-t + 2.*sin(p.y*2.+p.x)) + .7*sin(p.x*5.+p.y+t);
          outgoingLight += vec3(.029,.066,.105)*smoothstep(1.05,2.5,lace);
          // Project the mirrored bank lights onto the water, breaking up their trails.
          vec2 image = vWorld.xz + (vWorld.xz-cameraPosition.xz)*(.86/max(.2,cameraPosition.y));
          vec2 d = abs(image-vec2(52.,34.18));
          d.x = abs(d.x-3.+ripple*.17);
          outgoingLight += vec3(.42,.66,.8)*(1.-smoothstep(.08,.57,length(d*vec2(1.,.55))));
        #endif
        #include <opaque_fragment>
      `).replace('#include <fog_fragment>', `
        #include <fog_fragment>
        #ifdef USE_FOG
          float veil = uMist * smoothstep(5.,uVeilSize.y,vFogDepth) * (1.-smoothstep(.2,uVeilSize.x,vWorld.y)) * (1.-.62*smoothstep(12.,55.,cameraPosition.y));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uVeil,veil);
          // Soft shafts around the two bank lamps, clipped by the nearest opaque surface.
          if (uDetail > 0. && distance(cameraPosition.xz,vec2(52.,34.)) < 24.) {
            vec3 ray = vWorld-cameraPosition;
            for(int i=0;i<2;i++){
              vec3 lamp = vec3(49.+6.*float(i),.85,34.18)-cameraPosition;
              vec3 delta = ray*clamp(dot(lamp,ray)/max(.001,dot(ray,ray)),0.,1.)-lamp;
              float plume = 1.-smoothstep(.03,.95,length(delta*vec3(1.,.61,1.)));
              gl_FragColor.rgb += vec3(.07,.15,.21)*plume*plume;
            }
          }
        #endif
      `).replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
        {
          #ifdef ENEMY
            float enemy = uMark;
          #else
            float enemy = 0.;
          #endif
          gND = vec4(normalize(normal).xy * 0.5 + 0.5, enemy, 1.0 / (1.0 + gl_FragCoord.w * 4.0));
        }`,
      );
  };
  return m;
}

function makeTex(seed: number, draw: (ctx: CanvasRenderingContext2D, s: number, r: () => number) => void): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  draw(ctx, 256, mulberry32(seed));
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function blotches(ctx: CanvasRenderingContext2D, s: number, r: () => number, n: number, lo: number, hi: number) {
  for (let i = 0; i < n; i++) {
    const v = Math.floor(lo + r() * (hi - lo));
    ctx.fillStyle = `rgba(${v},${v},${v},${0.05 + r() * 0.12})`;
    const x = r() * s, y = r() * s, w = 8 + r() * 60, h = 8 + r() * 60;
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, r() * 3, 0, 6.3);
    ctx.fill();
  }
}

let _tex: Record<Exclude<TexName, 'none'>, THREE.Texture> | null = null;
export function textures() {
  if (_tex) return _tex;
  const grunge = makeTex(11, (ctx, s, r) => {
    ctx.fillStyle = '#cfcfcf';
    ctx.fillRect(0, 0, s, s);
    blotches(ctx, s, r, 90, 90, 255);
    ctx.strokeStyle = 'rgba(40,40,40,0.35)';
    for (let i = 0; i < 7; i++) {
      ctx.lineWidth = 0.6 + r() * 1.2;
      ctx.beginPath();
      let x = r() * s, y = r() * s;
      ctx.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 50; y += r() * 30; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    // water stains running down
    for (let i = 0; i < 10; i++) {
      const x = r() * s, w = 4 + r() * 14, h = 40 + r() * 140;
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, 'rgba(60,50,40,0.28)');
      g.addColorStop(1, 'rgba(60,50,40,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, w, h);
    }
  });
  const planks = makeTex(23, (ctx, s, r) => {
    for (let i = 0; i < 8; i++) {
      const v = 150 + Math.floor(r() * 90);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(i * 32, 0, 32, s);
      ctx.fillStyle = 'rgba(20,20,20,0.6)';
      ctx.fillRect(i * 32, 0, 2, s);
      const off = r() * s;
      ctx.fillRect(i * 32, off, 32, 2);
      ctx.strokeStyle = 'rgba(40,40,40,0.18)';
      for (let k = 0; k < 5; k++) {
        const x = i * 32 + 4 + r() * 24;
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + (r() - 0.5) * 6, s); ctx.stroke();
      }
    }
    for (let i = 0; i < 8; i++) {
      const x = i * 32 + 16, y = 50 + r() * 156;
      ctx.strokeStyle = '#40261599'; ctx.lineWidth = 2;
      for (const radius of [3, 7, 11]) {
        ctx.beginPath(); ctx.ellipse(x, y, radius, radius * 2.7, 0.08, 0, 6.29); ctx.stroke();
      }
    }
    blotches(ctx, s, r, 30, 40, 200);
  });
  const peeling = makeTex(24, (ctx, s, r) => {
    ctx.drawImage(planks.image as HTMLCanvasElement, 0, 0);
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = '#ae7040'; ctx.fillRect(0, 0, s, s);
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 ? '#72918a' : '#587977';
      for (let j = 0; j < 12; j++) {
        const top = r() * 65 - 45, bottom = 170 + r() * 110;
        ctx.fillRect(i * 32 + 2 + j * 2.5, top, 2.6, bottom - top);
      }
    }
    blotches(ctx, s, r, 22, 20, 150);
  });
  const shingles = makeTex(25, (ctx, s, r) => {
    ctx.fillStyle = '#322933'; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 6; i++) for (let j = -1; j < 4; j++) {
      ctx.fillStyle = 'hsl(14,32%,' + (31 + r() * 27) + '%)';
      ctx.fillRect(j * 64 + i % 2 * 32, i * s / 6, 61, 38);
    }
  });
  const tiles = makeTex(37, (ctx, s, r) => {
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const v = 150 + Math.floor(r() * 80);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x * 64, y * 64, 64, 64);
    }
    ctx.fillStyle = 'rgba(25,25,25,0.7)';
    for (let i = 0; i < 4; i++) { ctx.fillRect(i * 64, 0, 3, s); ctx.fillRect(0, i * 64, s, 3); }
    blotches(ctx, s, r, 40, 30, 220);
  });
  // one condo bay per 2 m tile: plaster, a dark window and a balcony ledge
  const facade = makeTex(41, (ctx, s, r) => {
    ctx.fillStyle = '#c9c9c9'; ctx.fillRect(0, 0, s, s);
    // Pale limestone courses, broken joints and ochre mineral wash.
    for (let row = 0; row < 4; row++) for (let col = -1; col < 2; col++) {
      ctx.fillStyle = 'hsl(39, 18%, ' + (70 + r() * 23) + '%)';
      ctx.fillRect(col * 128 + row % 2 * 64, row * 64, 125, 60);
    }
    blotches(ctx, s, r, 50, 110, 240);
    ctx.fillStyle = '#2b3a55'; ctx.fillRect(56, 50, 144, 130);
    ctx.fillStyle = '#3d5278'; ctx.fillRect(62, 56, 60, 118);
    ctx.fillStyle = '#8d8d8d'; ctx.fillRect(124, 50, 8, 130); ctx.fillRect(56, 110, 144, 6);
    ctx.fillStyle = '#6f6f6f'; ctx.fillRect(30, 196, 196, 16);
    ctx.fillStyle = 'rgba(30,30,30,0.5)'; ctx.fillRect(0, 0, s, 5); ctx.fillRect(0, 0, 4, s);
  });
  // Worn loops and travertine bands are deliberately larger than the brush footprint.
  const boucle = makeTex(61, (ctx, s, r) => {
    ctx.fillStyle = '#ccb69a'; ctx.fillRect(0, 0, s, s);
    ctx.lineWidth = 4;
    for (let i = 0; i < 550; i++) {
      ctx.strokeStyle = r() < 0.5 ? '#fff0ca' : '#876b55';
      ctx.beginPath(); ctx.ellipse(r() * s, r() * s, 6, 9, r() * 3, 0, 5.6); ctx.stroke();
    }
  });
  const stone = makeTex(62, (ctx, s, r) => {
    ctx.fillStyle = '#dcc39e'; ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 4) {
      ctx.strokeStyle = r() < 0.5 ? '#8e624555' : '#fff3cb88';
      ctx.lineWidth = 1 + r() * 6;
      ctx.beginPath();
      for (let x = 0; x <= s; x += 8) ctx.lineTo(x, y + 4 * Math.sin(0.0491 * x + y * 0.01) + r() * 2);
      ctx.stroke();
    }
    blotches(ctx, s, r, 22, 50, 220);
  });
  // One opaque rug with a second woven border and soft baked occlusion under the table.
  const kilim = makeTex(63, (ctx, s, r) => {
    ctx.fillStyle = '#73382e'; ctx.fillRect(0, 0, s, s);
    for (const inset of [4, 12, 25]) {
      ctx.lineWidth = inset === 12 ? 8 : 3;
      ctx.strokeStyle = inset === 12 ? '#233b3a' : '#d29b61';
      ctx.strokeRect(inset, inset, s - inset * 2, s - inset * 2);
    }
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      ctx.save(); ctx.translate(64 + i * 64, 64 + j * 64); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#264140'; ctx.fillRect(-21, -21, 42, 42);
      ctx.strokeRect(-14, -14, 28, 28); ctx.restore();
    }
    blotches(ctx, s, r, 45, 60, 135);
    ctx.translate(128, 128); ctx.scale(1, 0.72);
    const shade = ctx.createRadialGradient(0, 0, 22, 0, 0, 74);
    shade.addColorStop(0, '#120d13cf'); shade.addColorStop(1, '#120d1300');
    ctx.fillStyle = shade; ctx.fillRect(-76, -76, 152, 152);
  });

  // Paint the recess, ceiling and furnishings into opaque glass. No extra scene pass.
  const bay = makeTex(145, (ctx, s) => {
    ctx.fillStyle = '#182736'; ctx.fillRect(0, 0, s, s);
    const tint = ctx.createLinearGradient(0, 0, 0, s);
    tint.addColorStop(0, '#93b7c4'); tint.addColorStop(1, '#2d4055');
    ctx.fillStyle = tint; ctx.fillRect(6, 7, 244, 225);
    ctx.fillStyle = '#314051'; ctx.fillRect(36, 39, 184, 152);
    ctx.fillStyle = '#b19777'; ctx.fillRect(151, 55, 43, 115);
    ctx.fillStyle = '#182737'; ctx.fillRect(54, 118, 92, 60); ctx.fillRect(128, 155, 58, 23);
    ctx.fillStyle = '#adcde850';
    ctx.beginPath(); ctx.moveTo(60, 7); ctx.lineTo(142, 7); ctx.lineTo(85, 232); ctx.lineTo(6, 232); ctx.fill();
    ctx.fillStyle = '#14202a'; ctx.fillRect(119, 0, 15, s); ctx.fillRect(0, 188, s, 9);
    ctx.fillStyle = '#739598'; ctx.fillRect(0, 235, s, 7);
  });
  const curtainWall = makeTex(146, (ctx, s, r) => {
    const w = s / 4;
    for (let i = 0; i < 16; i++) {
      ctx.save();
      ctx.translate(i % 4 * w, Math.floor(i / 4) * w);
      if (r() < .5) { ctx.translate(w, 0); ctx.scale(-1, 1); }
      ctx.drawImage(bay.image as HTMLCanvasElement, 0, 0, w, w);
      ctx.fillStyle = '#182537';
      ctx.globalAlpha = .1 + .75 * r(); ctx.fillRect(0, 0, w, w);
      ctx.fillStyle = r() < .3 ? '#af976f' : '#354458';
      ctx.fillRect(2, 2, w - 4, r() * 38);
      ctx.restore();
    }
  });
  curtainWall.repeat.set(.25, .25);
  // Broad overlapping leaf sprays. Empty texels are discarded before either MRT write.
  const canopy = makeTex(133, (ctx, s, r) => {
    for (let i = 0; i < 24; i++) {
      const x = r() * s, y = r() * s, bend = r() * 2 - 1;
      for (let j = -2; j <= 2; j++) {
        ctx.fillStyle = ['#8b9861', '#597363', '#b6be71', '#748955'][Math.floor(r() * 4)];
        ctx.beginPath();
        ctx.ellipse(x + j * 14, y + Math.abs(j) * 9, 13, 28, bend + j * 0.43, 0, 6.29);
        ctx.fill();
      }
    }
  });
  const grass = makeTex(53, (ctx, s, r) => {
    ctx.fillStyle = '#b9b9b9'; ctx.fillRect(0, 0, s, s);
    blotches(ctx, s, r, 120, 60, 255);
    for (let i = 0; i < 900; i++) { const v = 90 + Math.floor(r() * 160); ctx.fillStyle = `rgba(${v},${v},${v},0.5)`; ctx.fillRect(r() * s, r() * s, 2, 5 + r() * 6); }
  });
  _tex = { canopy, curtainWall, grunge, boucle, stone, kilim, planks, peeling, shingles, tiles, facade, grass };
  return _tex;
}

export type TexName = 'canopy' | 'curtainWall' | 'boucle' | 'stone' | 'kilim' | 'peeling' | 'shingles' | 'grunge' | 'planks' | 'tiles' | 'facade' | 'grass' | 'none';
const cache = new Map<string, THREE.MeshLambertMaterial>();

/** Shared (cached) Lambert material. */
export function mat(color: number, tex: TexName = 'none', emissive = 0x000000, emissiveIntensity = 1): THREE.MeshLambertMaterial {
  const key = `${color}|${tex}|${emissive}|${emissiveIntensity}`;
  let m = cache.get(key);
  if (!m) {
    m = uniqueMat(color, tex, emissive, emissiveIntensity);
    cache.set(key, m);
  }
  return m;
}

/** Un-cached material for things whose colour/emissive animates. */
export function uniqueMat(color: number, tex: TexName = 'none', emissive = 0x000000, emissiveIntensity = 1): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ color, emissive, emissiveIntensity });
  if (tex !== 'none') m.map = textures()[tex];
  if (tex === 'canopy') m.alphaTest = 0.42;
  return patch(m);
}

/** Cutout paint, with alpha reserved for detail tiers. No blending into the depth attachment. */
export function stationPaint(kind: 'queue' | 'ledger') {
  const m = uniqueMat(0xffffff);
  m.map = makeTex(213, (ctx, size, rand) => {
    if (kind === 'queue') {
      // Plane local left points west, through the pumps to the kiosk. Tyres have eaten the middle.
      ctx.strokeStyle = '#8b8168';
      ctx.lineWidth = 34;
      ctx.beginPath();
      ctx.moveTo(150, 24); ctx.lineTo(70, 128); ctx.lineTo(150, 232);
      ctx.stroke();
    } else {
      // Shift card caught under three broad strips of curling paper.
      ctx.fillStyle = '#c56332'; ctx.fillRect(124, 44, 108, 135);
      for (const [x, y, angle] of [[23, 40, -.07], [79, 19, .08], [143, 91, -.05]]) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
        ctx.fillStyle = '#e5d7b7'; ctx.fillRect(0, 0, 36, 141);
        ctx.fillStyle = '#675e4c'; ctx.fillRect(4, 16, 25, 12);
        for (let k = 46; k < 113; k += 19) ctx.fillRect(5, k, 11 + rand() * 18, 5);
        ctx.fillStyle = '#a59474'; ctx.fillRect(0, 128, 36, 13);
        ctx.restore();
      }
    }
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < (kind === 'queue' ? 320 : 60); i++) {
      ctx.fillRect(rand() * size, rand() * size, 2 + rand() * 24, 1 + rand() * 3);
    }
  });
  m.alphaTest = .4;
  const queue = kind === 'queue';
  if (queue) m.map.repeat.x = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(queue ? 7 : 1.8, queue ? .95 : .55), m);
  mesh.receiveShadow = true;
  mesh.onBeforeRender = () => { m.alphaTest = quality.shadow ? .35 : .54; };
  return mesh;
}

/** Box geometry whose UVs tile once every 2 m regardless of box size. */
export function boxGeo(w: number, h: number, d: number): THREE.BoxGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const sc: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    for (let i = 0; i < 4; i++) {
      const k = f * 4 + i;
      uv.setXY(k, uv.getX(k) * sc[f][0] * 0.5, uv.getY(k) * sc[f][1] * 0.5);
    }
  }
  return g;
}

/** Painted sign: text drawn on a canvas, used as colour + glow. */
export function signMaterial(text: string, glow = 0.55): THREE.MeshLambertMaterial {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1b2530'; ctx.fillRect(0, 0, 1024, 128);
  ctx.strokeStyle = '#c9b46a'; ctx.lineWidth = 6; ctx.strokeRect(8, 8, 1008, 112);
  ctx.fillStyle = '#e8dcc0'; ctx.font = 'italic bold 70px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 512, 68, 960);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return patch(new THREE.MeshLambertMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: glow }));
}

/** Night sky dome: gradient, moon and stars, unlit and unfogged. */
export function skyMaterial(): THREE.MeshLambertMaterial {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#05070f'); g.addColorStop(0.45, '#0d1526'); g.addColorStop(0.5, '#1b2740'); g.addColorStop(1, '#0a0d14');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1024, 512);
  const r = mulberry32(5);
  for (let i = 0; i < 260; i++) { const v = 120 + Math.floor(r() * 135); ctx.fillStyle = `rgb(${v},${v},${Math.min(255, v + 30)})`; ctx.fillRect(r() * 1024, r() * 240, 2, 2); }
  for (let i = 0; i < 14; i++) { ctx.fillStyle = 'rgba(60,75,105,0.16)'; ctx.beginPath(); ctx.ellipse(r() * 1024, 120 + r() * 120, 90 + r() * 120, 14 + r() * 16, 0, 0, 6.3); ctx.fill(); }
  const mg = ctx.createRadialGradient(300, 110, 4, 300, 110, 70);
  mg.addColorStop(0, 'rgba(230,236,255,1)'); mg.addColorStop(0.3, 'rgba(210,220,250,0.95)'); mg.addColorStop(0.36, 'rgba(120,140,190,0.35)'); mg.addColorStop(1, 'rgba(60,80,130,0)');
  ctx.fillStyle = mg; ctx.fillRect(220, 30, 160, 160);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshLambertMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.55, side: THREE.BackSide, fog: false });
  return patch(m);
}
