import * as THREE from 'three';
import { HALLS } from './floors';
import { quality } from './quality';
import { paintable, painted, strokes, type BrushName } from './paint';

// Static-camera captures and paused games use simulation time.
export const waterTime = { value: 0 };
/** 1 draws the red outline round enemies. Scenes leave it out: nobody should know yet who is one of them. */
export const enemyMark = { value: 1 };
/** 1 while the harbour is drawn: the moon does not shine through the roof of its halls. */
export const halls = { value: 0 };
const weather = { value: 0.65 };
/** Colour of the mist near the ground, and how high it stands and how far off it is thickest, in metres. The city has smoke lit from below. */
const MIST = [new THREE.Vector3(0.048, 0.077, 0.125), new THREE.Vector2(12, 65)] as const, SMOKE = [new THREE.Vector3(0.17, 0.082, 0.04), new THREE.Vector2(58, 190)] as const;
/** What the air does to things far off: how much of them it takes away, and from how far. The city's is thick. */
const air = { value: new THREE.Vector2(0, 0.006) };
const veilColor = { value: MIST[0].clone() }, veilSize = { value: MIST[1].clone() };
/** 0 is mist, 1 is smoke. */
export function smoky(k: number) { veilColor.value.lerpVectors(MIST[0], SMOKE[0], k); veilSize.value.lerpVectors(MIST[1], SMOKE[1], k); air.value.x = k; }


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

/** What the player holds is seen from a hand away: its strokes are finer. Shared colours get a version of their own. */
const held = new Map<THREE.Material, THREE.MeshLambertMaterial>();
export function handheld(root: THREE.Object3D) {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !(o.material instanceof THREE.MeshLambertMaterial) || o.material.defines?.HELD) return;
    const m = o.material; let h = held.get(m);
    if (!h) { h = patch(m.clone()); h.defines = { ...m.defines, HELD: 1 }; held.set(m, h); }
    o.material = h;
  });
}

function patch<T extends THREE.Material>(m: T): T {
  m.onBeforeCompile = (s) => {
    s.uniforms.uPainted = painted; s.uniforms.tStrokes = strokes;
    s.uniforms.uTime = waterTime;
    s.uniforms.uMark = enemyMark; s.uniforms.uHalls = halls;
    s.uniforms.uMist = weather; s.uniforms.uVeil = veilColor; s.uniforms.uVeilSize = veilSize; s.uniforms.uAir = air;
    s.uniforms.uDetail = { get value() { return quality.shadow / 1024; } };
    s.vertexShader = 'varying vec3 vWorld;\n#ifndef USE_MAP\nvarying vec3 vPaintAt, vPaintUp;\n#else\nvarying float vLevel;\n#endif\n' + s.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      #ifndef USE_MAP
        // Metres on the thing itself, so the strokes move with it. Parts of different sizes start at different places in the paint.
        vec3 span = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));
        #ifdef USE_INSTANCING
          span *= vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        #endif
        vPaintAt = position * span + span.yzx * 5.3; vPaintUp = abs(normal);
      #else
        vLevel = normal.y;
      #endif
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
      '#ifndef USE_MAP\nvarying vec3 vPaintAt, vPaintUp;\nuniform sampler2D tStrokes;\n#else\nvarying float vLevel;\n#endif\nuniform float uPainted;\nvarying vec3 vWorld; uniform float uTime, uMist, uDetail, uMark, uHalls; uniform vec3 uVeil; uniform vec2 uVeilSize, uAir;\nlayout(location = 1) out highp vec4 gND;\n' +
      s.fragmentShader.replace('#include <lights_pars_begin>', THREE.ShaderChunk.lights_pars_begin.replace('light.color = directionalLight.color;', `
        light.color = directionalLight.color;
        if (uHalls > 0.5 && vWorld.y < ${HALLS.high.toFixed(2)} && vWorld.x > ${(200 + HALLS.x0).toFixed(2)} && vWorld.x < ${(200 + HALLS.x1).toFixed(2)} && vWorld.z > ${HALLS.z0.toFixed(2)} && vWorld.z < ${HALLS.z1.toFixed(2)}) light.color = vec3(0.);`)).replace('#include <map_fragment>', `
        #include <map_fragment>
        #ifndef USE_MAP
        if (uPainted > .5) {
          #ifdef HELD
            const float close = 3.4;
          #elif defined(ENEMY) || defined(FIGURE)
            const float close = 1.5;
          #else
            const float close = .8;
          #endif
          vec3 q = vPaintAt * close, qx = dFdx(q), qy = dFdy(q);
          vec4 stroke = vPaintUp.x > max(vPaintUp.y, vPaintUp.z) ? textureGrad(tStrokes, q.zy, qx.zy, qy.zy) : vPaintUp.y > vPaintUp.z ? textureGrad(tStrokes, q.xz, qx.xz, qy.xz) : textureGrad(tStrokes, q.xy, qx.xy, qy.xy);
          diffuseColor.rgb *= pow(stroke.rgb * 1.9922, vec3(1.7));
          // On dark steel and black cloth a share of the colour is next to nothing, so the paint is laid on as well.
          #ifdef HELD
            diffuseColor.rgb = max(vec3(0.), diffuseColor.rgb + (stroke.rgb * 1.9922 - 1.) * .03);
          #else
            diffuseColor.rgb = max(vec3(0.), diffuseColor.rgb + (stroke.rgb * 1.9922 - 1.) * .012);
          #endif
        }
        #elif defined(BARE) && !defined(ENEMY) && !defined(FIGURE)
        // Bare concrete and asphalt underfoot are painted like the walls, with the strokes held back.
        if (uPainted > .5 && vLevel > .5) diffuseColor.rgb *= mix(vec3(1.), texture2D(map, vMapUv, 4.).rgb / max(sampledDiffuseColor.rgb, vec3(.02)), .55);
        #endif
      `).replace('#include <opaque_fragment>', `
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
          // Dark water: what stands round it is seen in it, broken by slow ripples, and the mud shows at the edge.
          vec2 p = vWorld.xz - vec2(52.,30.);
          float t = uDetail > 0. ? uTime : 0.;
          vec2 slope = .05*vec2(cos(p.x*2.3+p.y*1.1+t*.9), cos(p.y*2.7-p.x*.8+t*.7)) + .035*vec2(cos(p.x*6.1-p.y*3.7-t*1.6), cos(p.y*7.3+p.x*2.9+t*1.3)) + .018*vec2(cos(p.x*15.+p.y*9.+t*2.6), cos(p.y*17.-p.x*7.-t*2.2));
          vec3 eye = normalize(cameraPosition-vWorld), up3 = normalize(vec3(slope.x,1.,slope.y)), R = reflect(-eye,up3);
          float glance = .06+.94*pow(1.-clamp(dot(eye,up3),0.,1.),3.2), rise = clamp(R.y,0.,1.);
          vec3 seen = mix(vec3(.115,.06,.042),vec3(.026,.032,.052),smoothstep(.02,.55,rise));
          // The blocks across the park, and their lit windows drawn out into streaks.
          float turn = atan(R.z,R.x)*9.55, skyline = .2+.16*fract(sin(floor(turn*.8)*91.7)*437.5);
          float wall = 1.-smoothstep(skyline-.02,skyline+.02,rise); seen = mix(seen,vec3(.02,.019,.024),wall*.85);
          // Each lit window is one long broken streak, brightest far off.
          vec3 level = reflect(-eye,vec3(0.,1.,0.)); float across = atan(level.z,level.x)*7.+slope.x*1.6, column = floor(across), side = fract(across), on = fract(sin(column*91.17)*4373.7);
          float lit = step(.62,on)*smoothstep(.1,.42,side)*smoothstep(.9,.58,side)*smoothstep(-.035,.05,slope.y+.03*sin(p.y*1.9+column));
          seen += mix(vec3(.5,.27,.09),vec3(.2,.27,.36),step(.9,on))*lit*smoothstep(.5,.1,level.y)*.75;
          vec3 deep = vec3(.007,.014,.013)+outgoingLight*.12;
          outgoingLight = mix(deep,seen,glance);
          outgoingLight += vec3(.05,.06,.065)*smoothstep(.085,.13,length(slope))*glance;
          vec2 image = vWorld.xz + (vWorld.xz-cameraPosition.xz)*(.86/max(.2,cameraPosition.y));
          vec2 d = abs(image-vec2(52.,34.18));
          d.x = abs(d.x-3.+slope.x*2.2);
          outgoingLight += vec3(.34,.52,.62)*(1.-smoothstep(.05,.5,length(d*vec2(1.,.4))));
          // No pond is square.
          vec2 q = abs(p)/3.95; float shore = pow(q.x,3.2)+pow(q.y,3.2)+.13*sin(p.x*2.1+p.y*1.3)+.09*sin(p.y*3.7-p.x*2.6);
          outgoingLight = mix(outgoingLight,vec3(.016,.015,.009)+slope.x*.03,smoothstep(.8,.93,shore));
          outgoingLight += vec3(.03,.034,.03)*smoothstep(.74,.8,shore)*(1.-smoothstep(.8,.86,shore));
        #endif
        #include <opaque_fragment>
      `).replace('#include <fog_fragment>', `
        #include <fog_fragment>
        #ifdef USE_FOG
          float veil = uMist * smoothstep(5.,uVeilSize.y,vFogDepth) * (1.-smoothstep(.2,uVeilSize.x,vWorld.y)) * (1.-.62*smoothstep(12.,55.,cameraPosition.y));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uVeil,veil);
          // Air between here and there: warm near the street, blue and pale higher up. Each block back is a step lighter and flatter.
          float haze = uAir.x * (1.-exp(-max(0.,vFogDepth-34.)*uAir.y));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(vec3(.15,.074,.042),vec3(.05,.058,.088),smoothstep(4.,105.,vWorld.y)), haze*.86);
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

function makeTex(seed: number, draw: (ctx: CanvasRenderingContext2D, s: number, r: () => number) => void, brush: BrushName | null = 'wall'): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  draw(ctx, 256, mulberry32(seed));
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  if (brush) paintable([t], seed, brush);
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

/**
 * A wall of rooms, `cols` bays by `rows` floors, painted twice: as it looks by moonlight, and the light inside alone, on black.
 * Behind each lit pane there is a ceiling, a back wall and something that belongs to somebody. Whole floors are lit or dark together, as they are.
 */
function makeRooms(seed: number, cols: number, rows: number, glass: boolean): [THREE.Texture, THREE.Texture] {
  const S = 1024, w = S / cols, h = S / rows, r = mulberry32(seed), day = document.createElement('canvas'), lit = document.createElement('canvas');
  day.width = day.height = lit.width = lit.height = S;
  const a = day.getContext('2d')!, b = lit.getContext('2d')!; b.fillStyle = '#000'; b.fillRect(0, 0, S, S);
  if (!glass) {
    a.fillStyle = '#8d8778'; a.fillRect(0, 0, S, S);
    for (let y = 0; y < 48; y++) for (let x = -1; x < 16; x++) { a.fillStyle = `hsl(${36 + r() * 9}, ${10 + r() * 10}%, ${60 + r() * 22}%)`; a.fillRect(x * 64 + (y % 2) * 32 + 1, y * S / 48 + 1, 62, S / 48 - 2); }
  }
  for (let row = 0; row < rows; row++) {
    const busy = r() < 0.24 ? 0.6 : r() < 0.5 ? 0.12 : 0.03, hue = r() < 0.7 ? 30 + r() * 10 : 190 + r() * 20;   // tungsten, or the tubes of an office
    for (let col = 0; col < cols; col++) {
      const x = col * w, y = row * h, m = glass ? 3 : w * 0.24, px = x + m, py = y + (glass ? h * 0.13 : h * 0.2), pw = w - m * 2, ph = glass ? h * 0.85 : h * 0.62, on = r() < busy;
      if (glass) { a.fillStyle = `hsl(208, 16%, ${17 + r() * 7}%)`; a.fillRect(x, y, w, h); a.fillStyle = `hsl(205, 14%, ${38 + r() * 8}%)`; a.fillRect(x, y, w, h * 0.12); }
      else { a.fillStyle = '#57523f'; a.fillRect(px - 5, py - 6, pw + 10, ph + 12); a.fillStyle = '#d9d1bc'; a.fillRect(px - 9, py + ph + 3, pw + 18, 8); a.fillRect(px - 7, py - 12, pw + 14, 7); }
      // The pane by night: a piece of sky at the top, dark further down, and a streak across it.
      const sky = a.createLinearGradient(0, py, 0, py + ph), t = r() * 12; sky.addColorStop(0, `hsl(206, 34%, ${36 + t}%)`); sky.addColorStop(0.55, `hsl(212, 32%, ${20 + t * 0.5}%)`); sky.addColorStop(1, `hsl(216, 30%, ${13 + t * 0.4}%)`);
      a.fillStyle = sky; a.fillRect(px, py, pw, ph);
      if (r() < 0.4) { a.fillStyle = 'rgba(190,214,226,0.16)'; a.beginPath(); a.moveTo(px + pw * 0.3, py); a.lineTo(px + pw * 0.75, py); a.lineTo(px + pw * 0.35, py + ph); a.lineTo(px, py + ph); a.fill(); }
      if (!on && r() < 0.05) { a.fillStyle = '#07080a'; a.beginPath(); a.moveTo(px + pw * 0.2, py + ph * 0.2); a.lineTo(px + pw * 0.7, py + ph * 0.1); a.lineTo(px + pw * 0.85, py + ph * 0.6); a.lineTo(px + pw * 0.4, py + ph * 0.85); a.fill(); }   // broken
      if (on) {
        const k = 0.6 + r() * 0.4, g = b.createLinearGradient(0, py, 0, py + ph), c = (l: number) => `hsl(${hue}, ${hue > 100 ? 24 : 58}%, ${l * k}%)`;
        g.addColorStop(0, c(80)); g.addColorStop(0.14, c(64)); g.addColorStop(0.7, c(40)); g.addColorStop(1, c(20)); b.fillStyle = g; b.fillRect(px, py, pw, ph);
        b.fillStyle = c(96); b.fillRect(px + pw * 0.2, py + 3, pw * 0.6, 4);                                       // the lamp itself
        b.fillStyle = 'rgba(14,9,5,0.8)'; const what = Math.floor(r() * 6);
        if (what === 0) { b.fillRect(px + pw * 0.12, py + ph * 0.7, pw * 0.76, ph * 0.06); b.fillRect(px + pw * 0.2, py + ph * 0.5, pw * 0.28, ph * 0.18); b.fillRect(px + pw * 0.62, py + ph * 0.6, pw * 0.2, ph * 0.38); }        // desk, screen, chair
        else if (what === 1) for (let i = 0; i < 4; i++) b.fillRect(px + pw * 0.55, py + ph * (0.25 + i * 0.18), pw * 0.4, ph * 0.035 + (i % 2) * 6);   // shelves
        else if (what === 2) { b.beginPath(); b.ellipse(px + pw * 0.5, py + ph * 0.45, pw * 0.13, ph * 0.075, 0, 0, 6.3); b.fill(); b.fillRect(px + pw * 0.32, py + ph * 0.52, pw * 0.36, ph * 0.48); }                // somebody, looking out
        else if (what === 3) { b.fillRect(px, py, pw * 0.26, ph); b.fillRect(px + pw * 0.78, py, pw * 0.22, ph); }                                  // curtains
        else if (what === 4) for (let i = 0; i < 9; i++) b.fillRect(px, py + i * ph * 0.06, pw, ph * 0.028);                                       // blinds
        b.fillStyle = '#000'; b.fillRect(px + pw / 2 - 1.5, py, 3, ph); if (!glass) b.fillRect(px, py + ph * 0.42, pw, 3);
        if (glass) { b.globalAlpha = 0.22; b.fillStyle = c(60); b.fillRect(x, y, w, h * 0.1); b.globalAlpha = 1; }
      }
      a.fillStyle = glass ? '#59666c' : '#4d483a'; if (glass) { a.fillRect(x, y, 3, h); a.fillRect(x + w / 2 - 1, py, 2, ph); a.fillRect(x, y + h * 0.12, w, 3); a.fillStyle = '#9fb0b5'; a.fillRect(x, y, 1.5, h); } else { a.fillRect(px + pw / 2 - 2, py, 4, ph); a.fillRect(px, py + ph * 0.42, pw, 4); }
    }
  }
  // A breath of the wall itself, or the dark side of a building is only windows.
  b.globalCompositeOperation = 'lighter'; b.globalAlpha = glass ? 0.16 : 0.2; b.drawImage(day, 0, 0);
  const both = [day, lit].map((c) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t as THREE.Texture; }) as [THREE.Texture, THREE.Texture];
  paintable(both, seed, 'front');
  return both;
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
  }, 'boards');
  const peeling = makeTex(24, (ctx, s, r) => {
    ctx.drawImage(planks.image as HTMLCanvasElement, 0, 0, s, s);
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
  }, 'boards');
  const shingles = makeTex(25, (ctx, s, r) => {
    ctx.fillStyle = '#322933'; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 6; i++) for (let j = -1; j < 4; j++) {
      ctx.fillStyle = 'hsl(14,32%,' + (31 + r() * 27) + '%)';
      ctx.fillRect(j * 64 + i % 2 * 32, i * s / 6, 61, 38);
    }
  }, 'tiles');
  const tiles = makeTex(37, (ctx, s, r) => {
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const v = 150 + Math.floor(r() * 80);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x * 64, y * 64, 64, 64);
    }
    ctx.fillStyle = 'rgba(25,25,25,0.7)';
    for (let i = 0; i < 4; i++) { ctx.fillRect(i * 64, 0, 3, s); ctx.fillRect(0, i * 64, s, 3); }
    blotches(ctx, s, r, 40, 30, 220);
  }, 'tiles');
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
  }, 'tiles');
  // Worn loops and travertine bands are deliberately larger than the brush footprint.
  const boucle = makeTex(61, (ctx, s, r) => {
    ctx.fillStyle = '#ccb69a'; ctx.fillRect(0, 0, s, s);
    ctx.lineWidth = 4;
    for (let i = 0; i < 550; i++) {
      ctx.strokeStyle = r() < 0.5 ? '#fff0ca' : '#876b55';
      ctx.beginPath(); ctx.ellipse(r() * s, r() * s, 6, 9, r() * 3, 0, 5.6); ctx.stroke();
    }
  }, 'cloth');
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
  }, 'cloth');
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
  }, 'cloth');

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
  }, null);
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
  }, 'tiles');
  curtainWall.repeat.set(.25, .25);
  // ---- the city ------------------------------------------------------------------------
  // Curtain wall: 16 bays by 8 floors, some of them with somebody's light still on. `glassLit` is the light alone.
  const panes = makeRooms(301, 16, 8, true), stones = makeRooms(302, 8, 8, false);
  // Limestone in courses, each block its own shade.
  const ashlar = makeTex(303, (ctx, s, r) => {
    ctx.fillStyle = '#6f6a60'; ctx.fillRect(0, 0, s, s);
    for (let row = 0; row < 8; row++) for (let col = -1; col < 4; col++) {
      const x = col * 64 + (row % 2) * 32, l = 68 + r() * 22;
      ctx.fillStyle = `hsl(${36 + r() * 10}, ${10 + r() * 12}%, ${l}%)`; ctx.fillRect(x + 1.5, row * 32 + 1.5, 61, 29);
      ctx.fillStyle = 'rgba(255,250,235,0.22)'; ctx.fillRect(x + 1.5, row * 32 + 1.5, 61, 3); ctx.fillStyle = 'rgba(40,32,22,0.25)'; ctx.fillRect(x + 1.5, row * 32 + 27, 61, 3.5);
    }
    blotches(ctx, s, r, 60, 60, 230);
    for (let i = 0; i < 9; i++) { const x = r() * s, h = 60 + r() * 150, g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(48,40,30,0.3)'); g.addColorStop(1, 'rgba(48,40,30,0)'); ctx.fillStyle = g; ctx.fillRect(x, 0, 5 + r() * 12, h); }
  }, 'tiles');
  // Roof pavers: no two of the same grey, a few replaced, water standing in the joints.
  const roofing = makeTex(304, (ctx, s, r) => {
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const odd = r(); ctx.fillStyle = `hsl(${odd < 0.12 ? 14 : odd < 0.3 ? 205 : 38}, ${6 + r() * 14}%, ${odd < 0.12 ? 38 + r() * 14 : 46 + r() * 34}%)`; ctx.fillRect(x * 32, y * 32, 32, 32);
      ctx.fillStyle = `rgba(255,255,255,${r() * 0.12})`; ctx.fillRect(x * 32 + 2, y * 32 + 2, 28, 5);
    }
    ctx.fillStyle = 'rgba(18,18,20,0.75)'; for (let i = 0; i < 8; i++) { ctx.fillRect(i * 32, 0, 2, s); ctx.fillRect(0, i * 32, s, 2); }
    blotches(ctx, s, r, 26, 20, 90);
  }, 'tiles');
  // Boards with real grain: long wandering lines, and knots that the lines run round.
  const wood = makeTex(305, (ctx, s, r) => {
    for (let b = 0; b < 6; b++) {
      const w = s / 6, x0 = b * w, l = 44 + r() * 20, knots = [0, 1].map(() => [x0 + w * (0.25 + r() * 0.5), r() * s, 5 + r() * 7]);
      ctx.save(); ctx.beginPath(); ctx.rect(x0, 0, w, s); ctx.clip(); ctx.fillStyle = `hsl(28, 34%, ${l}%)`; ctx.fillRect(x0, 0, w, s);
      for (let i = 0; i < 15; i++) {
        ctx.strokeStyle = `hsla(22, 42%, ${r() < 0.7 ? l - 20 : l + 14}%, ${0.3 + r() * 0.45})`; ctx.lineWidth = 0.8 + r() * 2.2; ctx.beginPath();
        const at = x0 + (i + r()) / 15 * w, phase = r() * 6;
        for (let y = -4; y <= s + 4; y += 6) { let x = at + Math.sin(y * 0.0245 + phase) * 2.6; for (const [kx, ky, kr] of knots) { const d = Math.hypot(x - kx, (y - ky) * 0.45); if (d < kr * 2.6) x += Math.sign(x - kx || 1) * (kr * 2.6 - d) * 0.55; } ctx.lineTo(x, y); }
        ctx.stroke();
      }
      for (const [kx, ky, kr] of knots) for (let k = 3; k > 0; k--) { ctx.fillStyle = `hsl(20, 45%, ${l - 30 + k * 6}%)`; ctx.beginPath(); ctx.ellipse(kx, ky, kr * k / 3, kr * k / 3 * 1.7, 0, 0, 6.3); ctx.fill(); }
      ctx.restore(); ctx.fillStyle = 'rgba(16,10,6,0.85)'; ctx.fillRect(x0, 0, 2.5, s); const cut = r() * s; ctx.fillRect(x0, cut, w, 2.5); ctx.fillStyle = 'rgba(10,8,6,0.9)'; for (const u of [0.25, 0.75]) ctx.fillRect(x0 + w * u - 1.5, cut + 7, 3, 3);
    }
  }, 'boards');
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
  }, null);
  const grass = makeTex(53, (ctx, s, r) => {
    ctx.fillStyle = '#b9b9b9'; ctx.fillRect(0, 0, s, s);
    blotches(ctx, s, r, 120, 60, 255);
    for (let i = 0; i < 900; i++) { const v = 90 + Math.floor(r() * 160); ctx.fillStyle = `rgba(${v},${v},${v},0.5)`; ctx.fillRect(r() * s, r() * s, 2, 5 + r() * 6); }
  }, 'grass');
  _tex = { glass: panes[0], glassLit: panes[1], limestone: stones[0], limestoneLit: stones[1], ashlar, roofing, wood, canopy, curtainWall, grunge, boucle, stone, kilim, planks, peeling, shingles, tiles, facade, grass };
  return _tex;
}

export type TexName = 'glass' | 'glassLit' | 'limestone' | 'limestoneLit' | 'ashlar' | 'roofing' | 'wood' | 'canopy' | 'curtainWall' | 'boucle' | 'stone' | 'kilim' | 'peeling' | 'shingles' | 'grunge' | 'planks' | 'tiles' | 'facade' | 'grass' | 'none';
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
  if (tex === 'grunge') m.defines = { BARE: 1 };
  if (tex === 'canopy') m.alphaTest = 0.42;
  // Whatever light is left on inside.
  if (tex === 'glass' || tex === 'limestone') { m.emissiveMap = textures()[tex === 'glass' ? 'glassLit' : 'limestoneLit']; m.emissive.setHex(0xffffff); m.emissiveIntensity = 0.62; }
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
  }, null);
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

/** Painted sign: text drawn on a canvas, used as colour + glow. `wide` is how many times wider than high it hangs, and the letters are as big as fit. */
export function signMaterial(text: string, glow = 0.55, wide = 8): THREE.MeshLambertMaterial {
  const c = document.createElement('canvas');
  const H = 128, W = c.width = Math.round(H * wide); c.height = H;
  const ctx = c.getContext('2d')!, font = (px: number) => { ctx.font = `bold ${px}px Georgia, serif`; };
  ctx.fillStyle = '#141c25'; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#c9b46a'; ctx.lineWidth = 5; ctx.strokeRect(5, 5, W - 10, H - 10);
  ctx.fillStyle = '#f4ead0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  let px = 92; font(px); const room = W - 40, need = ctx.measureText(text).width; if (need > room) font(px = Math.max(50, Math.floor(px * room / need)));
  ctx.fillText(text, W / 2, H / 2 + px * 0.05, room);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return patch(new THREE.MeshLambertMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: glow }));
}

/** Night sky dome: gradient, moon and stars, unlit and unfogged. Every run looks up at the same one. */
let _sky: THREE.Texture | null = null;
export function skyMaterial(): THREE.MeshLambertMaterial {
  return patch(new THREE.MeshLambertMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: _sky ??= skyTexture(), emissiveIntensity: 0.55, side: THREE.BackSide, fog: false }));
}
function skyTexture(): THREE.Texture {
  const W = 1024, H = 512, low = 280, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d')!, r = mulberry32(5);
  ctx.fillStyle = '#0a0d14'; ctx.fillRect(0, 0, W, H);
  // Smooth noise from a table that repeats every 256 steps.
  const table = new Float32Array(65536); for (let i = 0; i < 65536; i++) table[i] = r();
  const noise = (x: number, y: number) => {
    const ix = Math.floor(x), iy = Math.floor(y); let u = x - ix, v = y - iy; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v);
    const x0 = ix & 255, x1 = (ix + 1) & 255, y0 = (iy & 255) << 8, y1 = ((iy + 1) & 255) << 8;
    const p = table[y0 + x0], q = table[y1 + x0]; return p + (table[y0 + x1] - p) * u + (q + (table[y1 + x1] - q) * u - p - (table[y0 + x1] - p) * u) * v;
  };
  const ease = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const dir = (px: number, py: number) => { const a = px / W * Math.PI * 2, b = py / H * Math.PI, k = Math.sin(b); return [-Math.cos(a) * k, Math.cos(b), Math.sin(a) * k]; };
  const moon = dir(300, 110), stars = new Uint8Array(W * low);
  for (let i = 0; i < 420; i++) stars[Math.floor(r() * 220) * W + Math.floor(r() * W)] = 60 + Math.floor(r() * 90);
  const img = ctx.getImageData(0, 0, W, low), out = img.data;
  const across = Float32Array.from({ length: W * 2 }, (_, i) => i < W ? -Math.cos(i / W * Math.PI * 2) : Math.sin((i - W) / W * Math.PI * 2));
  for (let py = 0; py < low; py++) {
   const y = Math.cos(py / H * Math.PI), flat = Math.sin(py / H * Math.PI), up = Math.max(0, y), lie = 1 / (up + 0.16), rise = ease(0, 0.75, up), glow = Math.exp(-up * 5.5);
   for (let px = 0; px < W; px++) {
    const x = across[px] * flat, z = across[W + px] * flat;
    // The clouds lie on a flat sheet overhead, so they crowd together towards the horizon.
    const u = x * lie * 1.5 + 40, v = z * lie * 1.5 + 90, bend = noise(u * 0.8 + 7, v * 0.8) - 0.5, su = u + bend * 1.3, sv = v * 1.35 - bend * 0.9;
    let d = noise(su, sv) * 0.5 + noise(su * 2.1 + 31, sv * 2.1) * 0.26 + noise(su * 4.3, sv * 4.3 + 17) * 0.14 + noise(su * 8.9 + 5, sv * 8.9) * 0.07 + noise(su * 18, sv * 18 + 3) * 0.03;
    d += (Math.round(d * 13) / 13 - d) * 0.5;                                  // laid on in tones, like paint
    const cover = ease(0.4, 0.62, d), thick = ease(0.52, 0.76, d);
    const near = x * moon[0] + y * moon[1] + z * moon[2], away = near > 0.5 ? Math.acos(Math.min(1, near)) : 2, halo = away < 2 ? Math.exp(-away * 5) : 0, disc = away < 0.07 ? 1 - ease(0.058, 0.064, away) : 0;
    // Thin edges catch the light. Thick middles are dark, and the lowest ones hold the glow of the town.
    const lit = (1 - thick) * (0.75 + 1.5 * halo) + glow * 0.5, open = 1 - cover, star = stars[py * W + px] * open * rise, face = disc && disc * (1 - cover * 0.75) * (0.86 + 0.14 * noise(px * 0.18, py * 0.18));
    const at = (py * W + px) * 4;
    out[at] = Math.min(255, (24 - 18 * rise) * open + (13 + 36 * lit) * cover + halo * 26 + star + face * 205);
    out[at + 1] = Math.min(255, (34 - 25 * rise) * open + (18 + 42 * lit) * cover + halo * 31 + star + face * 212);
    out[at + 2] = Math.min(255, (56 - 37 * rise) * open + (29 + 55 * lit) * cover + halo * 42 + star * 1.1 + face * 232);
   }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  paintable([t], 5, 'sky', ([sheet]) => {
    // The brush goes over the stars, so they are touched in afterwards, where they were.
    const pen = sheet.getContext('2d')!, k = sheet.width / W;
    for (let i = 0; i < stars.length; i++) if (stars[i]) {
      const x = i % W, y = Math.floor(i / W), j = i * 4, n = (y * W + (x + 3) % W) * 4, over = (out[j] - out[n]) / 150; if (over < 0.12) continue;
      pen.fillStyle = `rgba(214,220,232,${Math.min(0.9, over * 1.6)})`; pen.beginPath(); pen.ellipse(x * k, y * k, k * 0.9, k * 0.5, (i % 7) * 0.45, 0, 6.3); pen.fill();
    }
  });
  return t;
}

/** Soft shade where a thing meets the ground. It darkens what is already drawn, and leaves its depth and normal alone. Vertex colour: white is no shade. */
export function shadeMaterial(): THREE.RawShaderMaterial {
  return new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: 'precision highp float; uniform mat4 modelViewMatrix, projectionMatrix; in vec3 position, color; out vec3 vC; void main() { vC = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'precision highp float; in vec3 vC; layout(location = 0) out vec4 c0; layout(location = 1) out vec4 c1; void main() { c0 = vec4(vC * vC * (3. - 2. * vC), 1.); c1 = vec4(1.); }',
  });
}
