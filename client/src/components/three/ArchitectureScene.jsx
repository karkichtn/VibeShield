import { OrbitControls } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useReducedMotion } from '../../hooks/useViewport';
import { SceneCanvas } from './SceneCanvas';

const STATIONS = [
  { id: 'github', x: -4.2, y: 0.2, color: '#38bdf8' },
  { id: 'isolate', x: -2.1, y: 0.85, color: '#0ea5e9' },
  { id: 'semgrep', x: 0, y: 0.15, color: '#00e5ff' },
  { id: 'redact', x: 2.1, y: 0.85, color: '#10b981' },
  { id: 'gemini', x: 4.2, y: 0.2, color: '#38bdf8' },
];

function ArchitectureRig({ activeId, onSelect }) {
  const pulseRef = useRef([]);
  const stationRefs = useRef([]);
  const reducedMotion = useReducedMotion();

  const { curve, tubeGeo } = useMemo(() => {
    const pts = STATIONS.map((s) => new THREE.Vector3(s.x, s.y, 0));
    const c = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.TubeGeometry(c, 64, 0.032, 8, false);
    return { curve: c, tubeGeo: tube };
  }, []);

  useEffect(() => {
    return () => {
      tubeGeo.dispose();
    };
  }, [tubeGeo]);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    if (reducedMotion) return;

    // Move 4 data packets along the security pipeline spline
    pulseRef.current.forEach((mesh, idx) => {
      if (!mesh) return;
      const u = (t * 0.18 + idx * 0.25) % 1;
      const pos = curve.getPointAt(u);
      mesh.position.copy(pos);
    });

    stationRefs.current.forEach((group, idx) => {
      if (!group) return;
      group.rotation.y += delta * 0.45;
      group.position.y = STATIONS[idx].y + Math.sin(t * 1.1 + idx) * 0.08;
    });
  });

  return (
    <>
      <color attach="background" args={['#020509']} />
      <ambientLight intensity={0.45} color="#8ed8f8" />
      <directionalLight position={[4, 6, 5]} intensity={1.3} color="#e0f7ff" />
      <pointLight position={[0, 1.5, 2]} intensity={2.2} distance={10} color="#00e5ff" />

      <gridHelper args={[16, 20, '#0a3347', '#04141f']} position={[0, -1.35, 0]} />

      {/* Connecting pipeline conduit */}
      <mesh geometry={tubeGeo}>
        <meshStandardMaterial color="#0b4f6c" emissive="#00a6cc" emissiveIntensity={0.45} transparent opacity={0.75} />
      </mesh>

      {/* Moving encrypted data packets */}
      {[0, 1, 2, 3].map((idx) => (
        <mesh key={idx} ref={(el) => (pulseRef.current[idx] = el)}>
          <sphereGeometry args={[0.085, 10, 10]} />
          <meshBasicMaterial color="#b3f7ff" />
        </mesh>
      ))}

      {/* 5 Pipeline Stations */}
      {STATIONS.map((s, idx) => {
        const isActive = activeId === s.id;
        return (
          <group key={s.id}>
            <group
              ref={(el) => (stationRefs.current[idx] = el)}
              position={[s.x, s.y, 0]}
              scale={isActive ? 1.24 : 1}
              onPointerOver={(e) => {
                e.stopPropagation();
                document.body.style.cursor = 'pointer';
              }}
              onPointerOut={() => {
                document.body.style.cursor = 'auto';
              }}
              onClick={(e) => {
                e.stopPropagation();
                if (onSelect) onSelect(s.id);
              }}
            >
              <mesh>
                <octahedronGeometry args={[0.42, 0]} />
                <meshStandardMaterial
                  color={s.color}
                  emissive={s.color}
                  emissiveIntensity={isActive ? 1.8 : 0.7}
                  metalness={0.65}
                  roughness={0.25}
                  wireframe
                />
              </mesh>
              <mesh>
                <boxGeometry args={[0.3, 0.3, 0.3]} />
                <meshStandardMaterial
                  color="#051c2c"
                  emissive={s.color}
                  emissiveIntensity={isActive ? 0.9 : 0.3}
                />
              </mesh>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.62, 0.015, 8, 40]} />
                <meshBasicMaterial color={s.color} transparent opacity={isActive ? 0.95 : 0.32} />
              </mesh>
            </group>

            {/* Support pillar line to grid floor */}
            <mesh position={[s.x, (-1.35 + s.y) / 2, 0]}>
              <cylinderGeometry args={[0.012, 0.012, s.y + 1.35, 6]} />
              <meshBasicMaterial color={s.color} transparent opacity={isActive ? 0.7 : 0.22} />
            </mesh>
          </group>
        );
      })}

      <OrbitControls
        enablePan={false}
        enableZoom={false}
        enableDamping
        dampingFactor={0.07}
        minAzimuthAngle={-0.6}
        maxAzimuthAngle={0.6}
        minPolarAngle={Math.PI * 0.28}
        maxPolarAngle={Math.PI * 0.56}
      />
    </>
  );
}

export default function ArchitectureScene({ activeId = 'semgrep', onSelect }) {
  return (
    <SceneCanvas
      camera={{ position: [0, 1.0, 6.1], fov: 44 }}
      fallbackLabel="INTERACTIVE PIPELINE TOPOLOGY"
    >
      <ArchitectureRig activeId={activeId} onSelect={onSelect} />
    </SceneCanvas>
  );
}
