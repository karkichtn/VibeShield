import { Line, OrbitControls } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useIsMobileViewport, useReducedMotion } from '../../hooks/useViewport';
import { SceneCanvas } from './SceneCanvas';

const GLOBE_RADIUS = 1.85;

function fibonacciSpherePoint(index, total, radius) {
  const safeTotal = Math.max(1, total);
  const y = safeTotal === 1 ? 0.25 : 1 - (index / (safeTotal - 1)) * 2 * 0.78 - 0.11;
  const ringRadius = Math.sqrt(Math.max(0, 1 - y * y));
  const theta = 2.399963229728653 * index; // golden angle
  return new THREE.Vector3(
    Math.cos(theta) * ringRadius * radius,
    y * radius,
    Math.sin(theta) * ringRadius * radius
  );
}

function getScanNodeColor(scan) {
  if ((scan.severityCounts?.critical || 0) > 0) return '#e5534b';
  if ((scan.severityCounts?.high || 0) > 0) return '#e06d44';
  if ((scan.severityCounts?.medium || 0) > 0) return '#d9a441';
  if ((scan.severityCounts?.low || 0) > 0) return '#6cb4b8';
  return '#22c57e';
}

function GlobeRig({ scans = [], onHoverScan, onSelectScan }) {
  const globeGroupRef = useRef();
  const ringARef = useRef();
  const ringBRef = useRef();
  const reducedMotion = useReducedMotion();
  const isMobile = useIsMobileViewport();

  // Subtle atmospheric Fresnel glow shader
  const atmosphereMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          glowColor: { value: new THREE.Color('#22c57e') },
        },
        vertexShader: `
          varying vec3 vNormal;
          varying vec3 vViewPos;
          void main() {
            vNormal = normalize(normalMatrix * normal);
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            vViewPos = -mvPosition.xyz;
            gl_Position = projectionMatrix * mvPosition;
          }
        `,
        fragmentShader: `
          uniform vec3 glowColor;
          varying vec3 vNormal;
          varying vec3 vViewPos;
          void main() {
            vec3 viewDir = normalize(vViewPos);
            float intensity = pow(0.66 - dot(vNormal, viewDir), 3.0);
            gl_FragColor = vec4(glowColor, clamp(intensity, 0.0, 0.55));
          }
        `,
        side: THREE.FrontSide,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    []
  );

  // Real scan nodes ONLY (never fabricate fake repository stats!)
  const realNodes = useMemo(() => {
    const visible = scans.slice(0, 18);
    return visible.map((scan, idx) => ({
      scan,
      color: getScanNodeColor(scan),
      position: fibonacciSpherePoint(idx, visible.length, GLOBE_RADIUS + 0.06),
      outerPosition: fibonacciSpherePoint(idx, visible.length, GLOBE_RADIUS + 0.42),
    }));
  }, [scans]);

  // Neutral standby perimeter markers when user has 0 scans (purely spatial geometry)
  const standbyPoints = useMemo(() => {
    if (realNodes.length > 0) return [];
    const pts = [];
    for (let i = 0; i < 10; i += 1) {
      pts.push(fibonacciSpherePoint(i, 10, GLOBE_RADIUS + 0.02));
    }
    return pts;
  }, [realNodes.length]);

  const starGeo = useMemo(() => {
    const count = isMobile ? 90 : 200;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const r = 3.1 + Math.random() * 2.8;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      arr[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      arr[i * 3 + 1] = r * Math.cos(phi);
      arr[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return geo;
  }, [isMobile]);

  useEffect(() => {
    return () => {
      atmosphereMaterial.dispose();
      starGeo.dispose();
    };
  }, [atmosphereMaterial, starGeo]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    if (reducedMotion) return;
    if (globeGroupRef.current) globeGroupRef.current.rotation.y += delta * 0.14;
    if (ringARef.current) ringARef.current.rotation.z += delta * 0.24;
    if (ringBRef.current) ringBRef.current.rotation.z -= delta * 0.16;
  });

  // Arc curves connecting consecutive real scan nodes
  const arcCurves = useMemo(() => {
    const curves = [];
    for (let i = 0; i < realNodes.length - 1; i += 1) {
      const a = realNodes[i].position;
      const b = realNodes[i + 1].position;
      const mid = a.clone().add(b).multiplyScalar(0.5).normalize().multiplyScalar(GLOBE_RADIUS + 0.48);
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      curves.push(curve.getPoints(20));
    }
    return curves;
  }, [realNodes]);

  return (
    <>
      <color attach="background" args={['#0c100e']} />
      <ambientLight intensity={0.45} color="#c5e6d6" />
      <directionalLight position={[5, 4, 5]} intensity={1.1} color="#eef2ee" />
      <pointLight position={[0, 0, 0]} intensity={1.0} distance={5} color="#22c57e" />

      <points geometry={starGeo}>
        <pointsMaterial
          color="#22c57e"
          size={0.022}
          transparent
          opacity={0.35}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>

      <group ref={globeGroupRef}>
        {/* Dark core sphere */}
        <mesh>
          <sphereGeometry args={[GLOBE_RADIUS - 0.02, 32, 32]} />
          <meshStandardMaterial color="#070c09" roughness={0.62} metalness={0.55} transparent opacity={0.94} />
        </mesh>

        {/* Geodesic network lattice */}
        <mesh>
          <icosahedronGeometry args={[GLOBE_RADIUS + 0.01, 2]} />
          <meshBasicMaterial color="#22c57e" wireframe transparent opacity={0.22} />
        </mesh>

        {/* Fresnel atmosphere rim */}
        <mesh material={atmosphereMaterial}>
          <sphereGeometry args={[GLOBE_RADIUS + 0.14, 32, 32]} />
        </mesh>

        {/* Real scan nodes & arcs */}
        {realNodes.map(({ scan, color, position, outerPosition }) => (
          <group key={scan.accessToken}>
            <Line
              points={[position, outerPosition]}
              color={color}
              lineWidth={1.2}
              transparent
              opacity={0.75}
            />
            <mesh
              position={outerPosition}
              onPointerOver={(e) => {
                e.stopPropagation();
                document.body.style.cursor = 'pointer';
                if (onHoverScan) onHoverScan(scan);
              }}
              onPointerOut={() => {
                document.body.style.cursor = 'auto';
                if (onHoverScan) onHoverScan(null);
              }}
              onClick={(e) => {
                e.stopPropagation();
                if (onSelectScan) onSelectScan(scan);
              }}
            >
              <octahedronGeometry args={[0.11, 0]} />
              <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.6} />
            </mesh>
          </group>
        ))}

        {arcCurves.map((pts, idx) => (
          <Line
            key={idx}
            points={pts}
            color="#22c57e"
            lineWidth={1}
            transparent
            opacity={0.42}
          />
        ))}

        {/* Neutral standby perimeter markers when no scans exist */}
        {standbyPoints.map((pt, idx) => (
          <mesh key={idx} position={pt}>
            <sphereGeometry args={[0.032, 8, 8]} />
            <meshBasicMaterial color="#3c6e56" transparent opacity={0.75} />
          </mesh>
        ))}
      </group>

      {/* Inclined orbital rings */}
      <group ref={ringARef} rotation={[Math.PI * 0.44, 0.25, 0]}>
        <mesh>
          <torusGeometry args={[2.35, 0.008, 6, 96]} />
          <meshBasicMaterial color="#22c57e" transparent opacity={0.38} />
        </mesh>
        <mesh position={[2.35, 0, 0]}>
          <sphereGeometry args={[0.045, 8, 8]} />
          <meshBasicMaterial color="#22c57e" />
        </mesh>
      </group>
      <group ref={ringBRef} rotation={[-Math.PI * 0.36, -0.4, 0.2]}>
        <mesh>
          <torusGeometry args={[2.62, 0.006, 6, 96]} />
          <meshBasicMaterial color="#e06d44" transparent opacity={0.24} />
        </mesh>
      </group>

      <OrbitControls
        enablePan={false}
        enableZoom={false}
        enableDamping
        dampingFactor={0.06}
        autoRotate={!reducedMotion}
        autoRotateSpeed={0.35}
      />
    </>
  );
}

export default function CyberGlobeScene({ scans = [], onHoverScan, onSelectScan }) {
  return (
    <SceneCanvas
      camera={{ position: [0, 0.6, 5.5], fov: 44 }}
      fallbackLabel="CYBER OPS NETWORK GLOBE"
    >
      <GlobeRig scans={scans} onHoverScan={onHoverScan} onSelectScan={onSelectScan} />
    </SceneCanvas>
  );
}
