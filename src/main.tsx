import { useRef } from "react";
import { createRoot } from "react-dom/client";
import { Canvas, useFrame } from "@react-three/fiber";
import { PresentationControls, Float, RoundedBox } from "@react-three/drei";
import * as THREE from "three";

// A floating profile card built from drei primitives. The whole card lives in
// one group; PresentationControls tilts that group toward the cursor with
// spring physics, so it feels like the card is following your mouse in 3D.
function Card() {
  const icon = useRef<THREE.Mesh>(null);

  // useFrame runs once every rendered frame. We turn the little floating icon a
  // touch each frame, scaled by delta, so it spins at the same speed anywhere.
  useFrame((_, delta) => {
    if (icon.current) icon.current.rotation.y += delta * 0.8;
  });

  return (
    <group>
      {/* the card body - rounded corners come free from drei RoundedBox */}
      <RoundedBox args={[3.2, 4.2, 0.25]} radius={0.16} smoothness={6} castShadow>
        <meshStandardMaterial color="#f4f6fb" roughness={0.45} metalness={0.1} />
      </RoundedBox>

      {/* a cyan header band sitting just in front of the surface */}
      <RoundedBox args={[3.2, 1.2, 0.26]} radius={0.16} smoothness={6} position={[0, 1.5, 0.01]}>
        <meshStandardMaterial color="#61dafb" roughness={0.4} />
      </RoundedBox>

      {/* a sphere raised off the card face as the avatar */}
      <mesh position={[0, 1.1, 0.25]} castShadow>
        <sphereGeometry args={[0.55, 48, 48]} />
        <meshStandardMaterial color="#1b2540" roughness={0.3} metalness={0.4} />
      </mesh>

      {/* two thin rounded bars standing in for lines of text */}
      {[-0.3, -0.8].map((y, i) => (
        <RoundedBox key={i} args={[i === 0 ? 2.2 : 1.6, 0.2, 0.22]} radius={0.09} smoothness={4} position={[0, y, 0.02]}>
          <meshStandardMaterial color="#cdd7e6" roughness={0.6} />
        </RoundedBox>
      ))}

      {/* a torus knot that floats below the card as a small 3D icon */}
      <mesh ref={icon} position={[0, -1.55, 0.5]} castShadow>
        <torusKnotGeometry args={[0.32, 0.12, 128, 24]} />
        <meshStandardMaterial color="#e5484d" roughness={0.25} metalness={0.5} />
      </mesh>
    </group>
  );
}

// The Canvas builds the renderer, scene, and camera. PresentationControls wraps
// the card and turns pointer movement into a smooth, spring-damped tilt.
function App() {
  return (
    <Canvas shadows camera={{ position: [0, 0, 7], fov: 40 }}>
      <color attach="background" args={["#0b1020"]} />

      {/* lights: a soft fill, a key light that casts the shadow, a cool rim */}
      <ambientLight intensity={0.6} color="#bcd3ff" />
      <directionalLight position={[4, 6, 5]} intensity={1.6} castShadow />
      <directionalLight position={[-5, 2, -4]} intensity={0.6} color="#61dafb" />

      <PresentationControls
        global
        polar={[-0.4, 0.4]}
        azimuth={[-0.6, 0.6]}
        config={{ mass: 1, tension: 220, friction: 18 }}
        snap
      >
        <Float speed={2} rotationIntensity={0.4} floatIntensity={0.6}>
          <Card />
        </Float>
      </PresentationControls>

      {/* ground plane to catch the shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.4, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color="#141b30" />
      </mesh>
    </Canvas>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
