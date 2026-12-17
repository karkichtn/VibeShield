import { Line } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useIsMobileViewport, useReducedMotion } from '../../hooks/useViewport';
import { SceneCanvas } from './SceneCanvas';

// 4 primary cubes descend from floating terracotta wireframes into solid emerald cubes inside the slab
const ANCHOR_CUBES = [
  { id: 'secrets', start: [-2.15, 1.3, -0.5], target: [-0.62, 0.42, -0.58], size: 0.48, delay: 0.04 },
  { id: 'shell', start: [2.05, 1.35, -0.75], target: [0.58, 0.42, -0.58], size: 0.48, delay: 0.16 },
  { id: 'tls', start: [-1.75, 0.65, 2.0], target: [-0.58, 0.42, 0.56], size: 0.48, delay: 0.28 },
  { id: 'ai', start: [1.95, 0.55, 1.75], target: [0.56, 0.42, 0.56], size: 0.48, delay: 0.4 },
];

// Secondary accent cubes settle quietly inside the perimeter as scroll progresses
const INNER_CUBES = [
  { start: [-2.65, 1.65, -1.6], target: [-0.95, 0.34, 0.02], size: 0.28, delay: 0.18 },
  { start: [0.3, 1.9, -2.0], target: [0.05, 0.34, -0.15], size: 0.28, delay: 0.32 },
  { start: [2.5, 0.85, 0.3], target: [0.98, 0.34, 0.08], size: 0.28, delay: 0.46 },
  { start: [-0.45, 0.2, 2.5], target: [-0.08, 0.34, 0.92], size: 0.28, delay: 0.54 },
];

// Ambient distant terracotta wireframe cubes (stay outside as shadow ecosystem)
const SCATTER_CUBES = [
  [-3.1, 1.9, -2.1, 0.32],
  [-1.9, 2.1, -2.6, 0.26],
  [0.2, 2.2, -2.7, 0.3],
  [1.5, 2.1, -2.1, 0.34],
  [2.9, 1.75, -1.5, 0.34],
  [3.2, 1.0, 0.0, 0.28],
  [3.2, -0.3, 1.0, 0.34],
  [2.4, -0.9, 2.3, 0.3],
  [1.0, -1.0, 2.95, 0.28],
  [-1.0, -0.9, 2.9, 0.3],
  [-2.95, -0.25, 2.1, 0.32],
  [-3.35, 0.9, 0.8, 0.26],
];

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Crisp tiny canvas texture showing a dark padlock icon stamped on top of secured emerald cubes
function createPadlockTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#5cf0b0';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#062819';
  ctx.fillStyle = '#062819';
  ctx.lineWidth = 8;

  // Shackle arc
  ctx.beginPath();
  ctx.arc(64, 48, 17, Math.PI, 0, false);
  ctx.stroke();

  // Lock body
  ctx.fillRect(40, 48, 48, 38);
  ctx.fillStyle = '#5cf0b0';
  ctx.beginPath();
  ctx.arc(64, 67, 5, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function MorphCube({ cube, progressRef, scanning, lockTexture }) {
  const groupRef = useRef();
  const solidRef = useRef();
  const edgeMatRef = useRef();
  const solidMatRef = useRef();
  const capRef = useRef();
  const lineStart = useRef(new THREE.Vector3(...cube.start));
  const targetVec = useMemo(() => new THREE.Vector3(...cube.target), [cube.target]);
  const startVec = useMemo(() => new THREE.Vector3(...cube.start), [cube.start]);
  const tmpColor = useMemo(() => new THREE.Color(), []);
  const emberColor = useMemo(() => new THREE.Color('#e06d44'), []);
  const emeraldColor = useMemo(() => new THREE.Color('#2dd48f'), []);

  const edges = useMemo(() => {
    const box = new THREE.BoxGeometry(cube.size, cube.size, cube.size);
    const e = new THREE.EdgesGeometry(box);
    box.dispose();
    return e;
  }, [cube.size]);

  useEffect(() => () => edges.dispose(), [edges]);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const rawP = scanning ? 0.92 : progressRef.current;
    const localP = smoothstep(cube.delay, cube.delay + 0.34, rawP);

    if (groupRef.current) {
      groupRef.current.position.lerpVectors(startVec, targetVec, localP);
      // Gentle bob only while un-landed
      const bob = (1 - localP) * Math.sin(t * 1.1 + cube.delay * 9) * 0.055;
      groupRef.current.position.y += bob;
      // Settle cleanly onto grid axis as it locks inside perimeter
      const idleRot = (1 - localP) * Math.sin(t * 0.5 + cube.delay * 6) * 0.14;
      groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, idleRot, delta * 5);
    }

    tmpColor.copy(emberColor).lerp(emeraldColor, localP);

    if (edgeMatRef.current) {
      edgeMatRef.current.color.copy(tmpColor);
      edgeMatRef.current.opacity = 0.78 + localP * 0.18;
    }
    if (solidMatRef.current) {
      solidMatRef.current.opacity = localP * 0.88;
    }
    if (capRef.current) {
      capRef.current.material.opacity = smoothstep(0.55, 0.95, localP);
    }
  });

  return (
    <group ref={groupRef} position={cube.start}>
      {/* Solid emerald interior emerges smoothly as cube lands inside perimeter */}
      <mesh ref={solidRef}>
        <boxGeometry args={[cube.size * 0.97, cube.size * 0.97, cube.size * 0.97]} />
        <meshStandardMaterial
          ref={solidMatRef}
          color="#1ec27a"
          emissive="#10784b"
          emissiveIntensity={0.45}
          transparent
          opacity={0}
          roughness={0.35}
          metalness={0.2}
        />
      </mesh>

      {/* Padlock top cap visible once locked */}
      {lockTexture && (
        <mesh
          ref={capRef}
          position={[0, cube.size * 0.495, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[cube.size * 0.94, cube.size * 0.94]} />
          <meshBasicMaterial map={lockTexture} transparent opacity={0} />
        </mesh>
      )}

      {/* Wireframe shell transitions terracotta -> emerald */}
      <lineSegments geometry={edges}>
        <lineBasicMaterial ref={edgeMatRef} color="#e06d44" transparent opacity={0.82} />
      </lineSegments>
    </group>
  );
}

function StaticWireCube({ size, opacity = 0.34 }) {
  const edges = useMemo(() => {
    const box = new THREE.BoxGeometry(size, size, size);
    const e = new THREE.EdgesGeometry(box);
    box.dispose();
    return e;
  }, [size]);
  useEffect(() => () => edges.dispose(), [edges]);
  return (
    <lineSegments geometry={edges}>
      <lineBasicMaterial color="#c95f3c" transparent opacity={opacity} />
    </lineSegments>
  );
}

function IsoPerimeterRig({ progressRef, scanning = false }) {
  const rigRef = useRef();
  const scatterRefs = useRef([]);
  const reducedMotion = useReducedMotion();
  const isMobile = useIsMobileViewport();
  const { pointer } = useThree();

  const lockTexture = useMemo(() => createPadlockTexture(), []);

  const slabEdges = useMemo(() => {
    const box = new THREE.BoxGeometry(2.78, 0.42, 2.78);
    const e = new THREE.EdgesGeometry(box);
    box.dispose();
    return e;
  }, []);

  const gridLines = useMemo(() => {
    const lines = [];
    const half = 1.37;
    const step = half / 3;
    for (let i = -2; i <= 2; i += 1) {
      const p = i * step;
      lines.push([[p, 0.215, -half], [p, 0.215, half]]);
      lines.push([[-half, 0.215, p], [half, 0.215, p]]);
    }
    return lines;
  }, []);

  useEffect(() => () => {
    slabEdges.dispose();
    lockTexture.dispose();
  }, [slabEdges, lockTexture]);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const p = scanning ? 0.92 : progressRef.current;

    if (rigRef.current) {
      const targetY = -0.14 + (reducedMotion ? 0 : pointer.x * 0.09 + p * 0.08);
      const targetX = reducedMotion ? 0 : -pointer.y * 0.05;
      rigRef.current.rotation.y = THREE.MathUtils.lerp(rigRef.current.rotation.y, targetY, delta * 3);
      rigRef.current.rotation.x = THREE.MathUtils.lerp(rigRef.current.rotation.x, targetX, delta * 3);
    }

    scatterRefs.current.forEach((group, idx) => {
      if (!group || reducedMotion) return;
      const [, baseY] = SCATTER_CUBES[idx];
      group.position.y = baseY + Math.sin(t * 0.6 + idx * 0.7) * 0.05;
      group.rotation.y += delta * 0.06 * (idx % 2 === 0 ? 1 : -1);
    });
  });

  return (
    <>
      <ambientLight intensity={0.75} />
      <directionalLight position={[4, 8, 5]} intensity={1.3} color="#eef9f3" />
      <directionalLight position={[-4, 2, -2]} intensity={0.4} color="#22c57e" />

      <group ref={rigRef} position={[0, -0.25, 0]} scale={isMobile ? 0.72 : 1.04}>
        {/* Central Emerald Containment Slab */}
        <mesh>
          <boxGeometry args={[2.78, 0.42, 2.78]} />
          <meshBasicMaterial color="#22c57e" transparent opacity={0.07} depthWrite={false} />
        </mesh>
        <lineSegments geometry={slabEdges}>
          <lineBasicMaterial color="#22c57e" transparent opacity={0.62} />
        </lineSegments>

        {/* Internal grid lines */}
        {gridLines.map((pts, i) => (
          <Line key={i} points={pts} color="#22c57e" lineWidth={0.75} transparent opacity={0.18} />
        ))}

        {/* Target footprint squares on slab surface */}
        {ANCHOR_CUBES.map((c) => (
          <mesh key={c.id} position={[c.target[0], 0.22, c.target[2]]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.17, 0.2, 4]} />
            <meshBasicMaterial color="#22c57e" transparent opacity={0.36} side={THREE.DoubleSide} />
          </mesh>
        ))}

        {/* Guide connector lines from outer label anchors to slab slots */}
        {ANCHOR_CUBES.map((c) => (
          <Line
            key={c.id + '-line'}
            points={[c.start, [c.target[0], 0.22, c.target[2]]]}
            color="#22c57e"
            dashed
            dashSize={0.08}
            gapSize={0.06}
            lineWidth={1}
            transparent
            opacity={0.35}
          />
        ))}

        {/* 4 Primary morphing cubes (terracotta wireframe -> locked emerald cube w/ padlock) */}
        {ANCHOR_CUBES.map((cube) => (
          <MorphCube
            key={cube.id}
            cube={cube}
            progressRef={progressRef}
            scanning={scanning}
            lockTexture={lockTexture}
          />
        ))}

        {/* 4 Inner secondary cubes settling silently into perimeter */}
        {INNER_CUBES.map((cube, idx) => (
          <MorphCube
            key={'inner-' + idx}
            cube={cube}
            progressRef={progressRef}
            scanning={scanning}
            lockTexture={null}
          />
        ))}

        {/* Ambient un-audited outer cubes */}
        {SCATTER_CUBES.map(([x, y, z, s], idx) => (
          <group key={idx} ref={(el) => (scatterRefs.current[idx] = el)} position={[x, y, z]}>
            <StaticWireCube size={s} opacity={0.32} />
          </group>
        ))}
      </group>
    </>
  );
}

export default function IsoCubeHero({ scrollProgress = 0, scanning = false }) {
  const progressRef = useRef(scrollProgress);
  progressRef.current = scrollProgress;

  return (
    <SceneCanvas
      camera={{ position: [6.8, 5.45, 7.45], fov: 30 }}
      fallbackLabel="VIBESHIELD // SECURED PERIMETER"
    >
      <IsoPerimeterRig progressRef={progressRef} scanning={scanning} />
    </SceneCanvas>
  );
}
