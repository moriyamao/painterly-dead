import * as THREE from 'three';
import { boxGeo, mat } from './materials';

/** The ochre stripe reads through the paint both in the hand and in flight. */
export function grenadeMesh() {
  const group = new THREE.Group(), shell = mat(0x55603a), steel = mat(0x303336);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 7), shell);
  body.scale.y = 1.12; body.position.y = 0.067;
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.061, 0.061, 0.015, 10), mat(0xf2b638, 'none', 0xa8560e, 0.5));
  stripe.position.y = 0.07;
  const cap = new THREE.Mesh(boxGeo(0.067, 0.028, 0.039), steel);
  cap.position.set(0.01, 0.138, 0);
  const lever = new THREE.Mesh(boxGeo(0.014, 0.094, 0.027), steel);
  lever.position.set(0.055, 0.104, 0); lever.rotation.z = 0.37;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.004, 4, 10), mat(0xb7b49e));
  ring.position.set(-0.04, 0.14, 0.01);
  group.add(body, stripe, cap, lever, ring);
  return group;
}
