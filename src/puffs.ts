import * as THREE from 'three';

/** Smoke, steam and dust: soft ragged puffs that always face the camera and let what is behind them through. One draw call for all of them. */
export class Puffs {
  readonly mesh: THREE.InstancedMesh; private soft: THREE.InstancedBufferAttribute; private m = new THREE.Matrix4(); private c = new THREE.Color();
  constructor(readonly max: number) {
    const g = new THREE.PlaneGeometry(2, 2), m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false });
    this.soft = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2); this.soft.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aSoft', this.soft);
    m.onBeforeCompile = (s) => {
      s.vertexShader = 'attribute vec2 aSoft;\nvarying vec2 vPuff;\nvarying vec3 vSoft;\n' + s.vertexShader.replace('#include <project_vertex>', `
        vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(0., 0., 0., 1.);
        float turn = aSoft.y; vec2 flat2 = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * position.xy;
        mvPosition.xy += flat2 * length(instanceMatrix[0].xyz);
        // It thins out right in front of the eyes.
        vPuff = position.xy; vSoft = vec3(aSoft.x * smoothstep(.5, 3.5, -mvPosition.z), turn, flat2.y);
        gl_Position = projectionMatrix * mvPosition;`);
      s.fragmentShader = 'layout(location = 1) out highp vec4 gND;\nvarying vec2 vPuff;\nvarying vec3 vSoft;\n' + `
        float puffHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float puffNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(puffHash(i), puffHash(i + vec2(1., 0.)), f.x), mix(puffHash(i + vec2(0., 1.)), puffHash(i + 1.), f.x), f.y); }
      ` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        vec2 lump = vPuff * 2.1 + floor(vSoft.y * 7.) * 3.7;
        float cloudy = puffNoise(lump) * .65 + puffNoise(lump * 2.3) * .35;
        diffuseColor.a *= vSoft.x * smoothstep(1., .3, length(vPuff) + (cloudy - .5) * .75) * smoothstep(1., .82, length(vPuff));
        diffuseColor.rgb *= .78 + .34 * cloudy + .16 * vSoft.z;`)
        // Nothing of it goes into the normals and depth: the strokes stay with what is solid.
        .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gND = vec4(0.);');
    };
    this.mesh = new THREE.InstancedMesh(g, m, max); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; for (let i = 0; i < max; i++) this.mesh.setMatrixAt(i, this.m.makeScale(0, 0, 0));
  }
  put(i: number, x: number, y: number, z: number, size: number, r: number, g: number, b: number, alpha: number, turn: number) {
    this.mesh.setMatrixAt(i, this.m.makeScale(size, size, size).setPosition(x, y, z)); this.mesh.setColorAt(i, this.c.setRGB(r, g, b)); this.soft.setXY(i, alpha, turn);
  }
  send() { this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor!.needsUpdate = this.soft.needsUpdate = true; }
}
