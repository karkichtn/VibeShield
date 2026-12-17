import { Line } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useIsMobileViewport, useReducedMotion } from '../../hooks/useViewport';
import { SceneCanvas } from './SceneCanvas';

const ANCHOR_CUBES = [
  { id: 'secrets', label: 'Secrets scan', sub: 'Credentials', pos: [-2.15, 0.95, -0.4], target: [-0.75, 0.14, -0.25], size: 0.56 },
  { id: 'shell', label: 'Shell guard', sub: 'Command exec', pos: [1.95, 1.05, -0.75], target: [0.65, 0.14, -0.45], size: 0.56 },
  { id: 'tls', label: 'TLS verify', sub: 'Transport', pos: [-1.55, 0.45, 2.05], target: [-0.45, 0.14, 0.8], size: 0.54 },
  { id: 'ai', label: 'AI review', sub: 'Remediation', pos: [2.05, 0.35, 1.55], target: [0.7, 0.14, 0.65], size: 0.54 },
];

const SCATTER_CUBES = [
  [-2.9, 1.85, -1.9, 0.34],
  [-1.9, 2.05, -2.5, 0.28],
  [0.2, 2.1, -2.6, 0.3],
  [1.4, 2.15, -2.1, 0.34],
  [2.75, 1.8, -1.5, 0.36],
  [3.05, 1.05, -0.1, 0.3],
  [3.1, -0.25, 0.9, 0.36],
  [2.3, -0.9, 2.25, 0.32],
  [1.1, -1.0, 2.9, 0.3],
  [-0.9, -0.85, 2.95, 0.32],
  [-2.85, -0.25, 2.1, 0.34],
  [-3.25, 0.85, 0.85, 0.28],
  [-3.1, 1.3, -0.6, 0.24],
  [0.65, 1.85, -1.6, 0.22],
  [-1.1, 1.6, -1.75, 0.22],
  [2.9, 0.5, 2.1, 0.25],
];

function WireCube({ size = 0.5, color = '#e06d44', opacity = 0.55, fillOpacity = 0.04 }) {
  const edges = useMemo(() => {
    const box = new THREE.BoxGeometry(size, size, size);
    const e = new THREE.EdgesGeometry(box);
    box.dispose();
    return e;
  }, [size]);

  useEffect(() => () => edges.dispose(), [edges]);

  return (
    <group>
      <mesh>
        <boxGeometry args={[size, size, size]} />
        <meshBasicMaterial color={color} transparent opacity={fillOpacity} depthWrite={false} />
      </mesh>
      <lineSegments geometry={edges}>
        <lineBasicMaterial color={color} transparent opacity={opacity} />
      </lineSegments>
    </group>
  );
}

function IsoPerimeterRig({ scanning = false }) {
  const rigRef = useRef();
  const anchorRefs = useRef([]);
  const scatterRefs = useRef([]);
  const reducedMotion = useReducedMotion();
  const isMobile = useIsMobileViewport();
  const { pointer } = useThree();

  const slabEdges = useMemo(() => {
    const box = new THREE.BoxGeometry(2.75, 0.42, 2.75);
    const e = new THREE.EdgesGeometry(box);
    box.dispose();
    return e;
  }, []);

  const gridLines = useMemo(() => {
    const lines = [];
    const half = 1.36;
    const step = half / 3;
    for (let i = -2; i <= 2; i += 1) {
      const p = i * step;
      lines.push([
        [p, 0.215, -half],
        [p, 0.215, half],
      ]);
      lines.push([
        [-half, 0.215, p],
        [half, 0.215, p],
      ]);
    }
    return lines;
  }, []);

  useEffect(() => () => slabEdges.dispose(), [slabEdges]);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;

    if (rigRef.current) {
      const targetY = -0.18 + (reducedMotion ? 0 : pointer.x * 0.12 + Math.sin(t * 0.25) * 0.03);
      const targetX = reducedMotion ? 0 : -pointer.y * 0.06;
      rigRef.current.rotation.y = THREE.MathUtils.lerp(rigRef.current.rotation.y, targetY, delta * 2.5);
      rigRef.current.rotation.x = THREE.MathUtils.lerp(rigRef.current.rotation.x, targetX, delta * 2.5);
    }

    anchorRefs.current.forEach((group, idx) => {
      if (!group || reducedMotion) return;
      const base = ANCHOR_CUBES[idx].pos;
      const tgt = ANCHOR_CUBES[idx].target;
      const pull = scanning ? 0.22 : 0;
      group.position.x = THREE.MathUtils.lerp(group.position.x, THREE.MathUtils.lerp(base[0], tgt[0], pull), delta * 3);
      group.position.z = THREE.MathUtils.lerp(group.position.z, THREE.MathUtils.lerp(base[2], tgt[2], pull), delta * 3);
      group.position.y = base[1] + Math.sin(t * (scanning ? 3 : 0.9) + idx * 1.4) * (scanning ? 0.08 : 0.06);
      group.rotation.y += delta * (scanning ? 0.8 : 0.14);
    });

    scatterRefs.current.forEach((group, idx) => {
      if (!group || reducedMotion) return;
      const [, baseY] = SCATTER_CUBES[idx];
      group.position.y = baseY + Math.sin(t * 0.65 + idx * 0.8) * 0.06;
      group.rotation.y += delta * 0.08 * (idx % 2 === 0 ? 1 : -1);
    });
  });

  const activeColor = scanning ? '#22c57e' : '#e06d44';

  return (
    <>
      <ambientLight intensity={0.6} />

      <group ref={rigRef} position={[0, -0.25, 0]} scale={isMobile ? 0.72 : 1}>
        {/* Central Emerald Containment Slab */}
        <group position={[0, 0, 0]}>
          <mesh>
            <boxGeometry args={[2.75, 0.42, 2.75]} />
            <meshBasicMaterial
              color="#22c57e"
              transparent
              opacity={scanning ? 0.14 : 0.05}
              depthWrite={false}
            />
          </mesh>
          <lineSegments geometry={slabEdges}>
            <lineBasicMaterial color="#22c57e" transparent opacity={scanning ? 0.95 : 0.58} />
          </lineSegments>

          {/* Top internal lattice lines */}
          {gridLines.map((pts, i) => (
            <Line
              key={i}
              points={pts}
              color="#22c57e"
              lineWidth={0.75}
              transparent
              opacity={scanning ? 0.34 : 0.16}
            />
          ))}

          {/* Target footprints on the emerald platform */}
          {ANCHOR_CUBES.map((c) => (
            <mesh key={c.id} position={[c.target[0], 0.22, c.target[2]]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.16, 0.19, 4]} />
              <meshBasicMaterial color="#22c57e" transparent opacity={scanning ? 0.85 : 0.35} side={THREE.DoubleSide} />
            </mesh>
          ))}
        </group>

        {/* 4 Highlighted Key Governance Cubes + Hairline Connectors + Labels */}
        {ANCHOR_CUBES.map((cube, idx) => (
          <group key={cube.id}>
            <Line
              points={[cube.pos, [cube.target[0], 0.22, cube.target[2]]]}
              color={scanning ? '#22c57e' : '#8c968e'}
              dashed
              dashSize={0.1}
              gapSize={0.08}
              lineWidth={1}
              transparent
              opacity={scanning ? 0.72 : 0.32}
            />
            <group
              ref={(el) => (anchorRefs.current[idx] = el)}
              position={cube.pos}
            >
              <WireCube
                size={cube.size}
                color={activeColor}
                opacity={scanning ? 0.92 : 0.78}
                fillOpacity={scanning ? 0.1 : 0.05}
              />
            </group>
          </group>
        ))}

        {/* Scattered ambient terracotta un-audited cubes */}
        {SCATTER_CUBES.map(([x, y, z, s], idx) => (
          <group
            key={idx}
            ref={(el) => (scatterRefs.current[idx] = el)}
            position={[x, y, z]}
          >
            <WireCube size={s} color="#c95f3c" opacity={0.34} fillOpacity={0.02} />
          </group>
        ))}
      </group>
    </>
  );
}

export default function IsoCubeHero({ scanning = false }) {
  return (
    <SceneCanvas
      camera={{ position: [6.4, 5.4, 7.2], fov: 33 }}
      fallbackLabel="VIBESHIELD // SECURED PERIMETER"
    >
      <IsoPerimeterRig scanning={scanning} />
    </SceneCanvas>
  );
}
