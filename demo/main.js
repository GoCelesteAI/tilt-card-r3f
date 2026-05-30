import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

// The B-roll twin of the React scene. The taught episode builds this exact card
// with React Three Fiber (drei RoundedBox + Float + PresentationControls); here
// we build it in plain three so the headless recorder can drive a deterministic
// tilt by frame. window.__demo.renderAt(progress) sweeps the card toward each
// corner and back over 0 -> 1, so the captured clip is a seamless loop.

const canvas = document.getElementById("view");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(0x0b1020, 1);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
camera.position.set(0, 0, 7);

// Lights — a soft ambient fill, a key directional that casts the shadow, and a
// cool cyan rim so the card edge reads against the dark background.
scene.add(new THREE.AmbientLight(0xbcd3ff, 0.6));
const key = new THREE.DirectionalLight(0xffffff, 1.6);
key.position.set(4, 6, 5);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.left = -6; key.shadow.camera.right = 6;
key.shadow.camera.top = 6; key.shadow.camera.bottom = -6;
key.shadow.bias = -0.0005;
scene.add(key);
const rim = new THREE.DirectionalLight(0x61dafb, 0.6);
rim.position.set(-5, 2, -4);
scene.add(rim);

// Ground plane to catch the shadow.
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(60, 60),
  new THREE.MeshStandardMaterial({ color: 0x141b30, roughness: 1, metalness: 0 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -2.4;
ground.receiveShadow = true;
scene.add(ground);

// Materials.
const paper = new THREE.MeshStandardMaterial({ color: 0xf4f6fb, roughness: 0.45, metalness: 0.1 });
const cyan = new THREE.MeshStandardMaterial({ color: 0x61dafb, roughness: 0.4, metalness: 0 });
const navy = new THREE.MeshStandardMaterial({ color: 0x1b2540, roughness: 0.3, metalness: 0.4 });
const slate = new THREE.MeshStandardMaterial({ color: 0xcdd7e6, roughness: 0.6, metalness: 0 });
const red = new THREE.MeshStandardMaterial({ color: 0xe5484d, roughness: 0.25, metalness: 0.5 });

// The model: a floating profile card built from rounded boxes in a group.
let iconMesh;
function buildCard() {
  const g = new THREE.Group();

  const body = new THREE.Mesh(new RoundedBoxGeometry(3.2, 4.2, 0.25, 6, 0.16), paper);
  body.castShadow = true;
  g.add(body);

  const header = new THREE.Mesh(new RoundedBoxGeometry(3.2, 1.2, 0.26, 6, 0.16), cyan);
  header.position.set(0, 1.5, 0.01);
  g.add(header);

  const avatar = new THREE.Mesh(new THREE.SphereGeometry(0.55, 48, 48), navy);
  avatar.position.set(0, 1.1, 0.25);
  avatar.castShadow = true;
  g.add(avatar);

  [[-0.3, 2.2], [-0.8, 1.6]].forEach(([y, w]) => {
    const bar = new THREE.Mesh(new RoundedBoxGeometry(w, 0.2, 0.22, 4, 0.09), slate);
    bar.position.set(0, y, 0.02);
    g.add(bar);
  });

  iconMesh = new THREE.Mesh(new THREE.TorusKnotGeometry(0.32, 0.12, 128, 24), red);
  iconMesh.position.set(0, -1.55, 0.5);
  iconMesh.castShadow = true;
  g.add(iconMesh);

  return g;
}

const card = buildCard();
scene.add(card);

// Controls for the live page (drag to tilt, scroll to zoom).
const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 0, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 4.5;
controls.maxDistance = 12;

function resize(w, h) {
  const W = w || window.innerWidth, H = h || window.innerHeight;
  renderer.setSize(W, H, false);
  camera.aspect = W / H;
  camera.updateProjectionMatrix();
}

// --- live: gentle idle float + auto tilt, with OrbitControls layered on top ---
let live = true;
let clock = 0;
function tick() {
  if (!live) return;
  clock += 0.012;
  card.rotation.y = Math.sin(clock) * 0.35;
  card.rotation.x = Math.sin(clock * 1.7) * 0.16;
  card.position.y = Math.sin(clock * 1.3) * 0.08;
  iconMesh.rotation.y += 0.03;
  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}
window.addEventListener("resize", () => resize());
resize();
tick();

// --- capture hook: deterministic tilt sweep over progress 0 -> 1 ---
window.__demo = {
  renderAt(progress, w, h) {
    live = false;
    if (w && h) resize(w, h);
    const a = progress * Math.PI * 4;
    // Two gentle sweeps toward each corner and back; centered at 0 and 1 (loop).
    card.rotation.y = Math.sin(a) * 0.5;
    card.rotation.x = Math.sin(a * 2) * 0.22;
    card.position.y = Math.sin(a) * 0.1;
    iconMesh.rotation.y = progress * Math.PI * 8;
    renderer.render(scene, camera);
  },
  ready: true,
};
