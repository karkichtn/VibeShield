import { Line, OrbitControls } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useReducedMotion } from '../../hooks/useViewport';
import { SceneCanvas } from './SceneCanvas';

const RING_RADII = {
  critical: 1.25,
  high: 2.15,
  medium: 3.05,
  low: 3.9,
};

const SEV_COLORS = {
  critical: '#ff3355',
  high: '#ff7a29',
  medium: '#eab308',
  low: '#38bdf8',
};

const SEV_HEIGHT = {
  critical: 1.45,
  high: 1.05,
  medium: 0.72,
  low: 0.45,
};

function FindingNode({ node, isSelected, onSelect, onHover }) {
  const meshRef = useRef();
  const haloRef = useRef();
  const reducedMotion = useReducedMotion();

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const targetScale = isSelected ? 1.55 : 1;

    if (meshRef.current) {
      meshRef.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), delta * 7);
      if (!reducedMotion) {
        meshRef.current.rotation.y += delta * (node.severity === 'critical' ? 1.4 : 0.7);
        meshRef.current.position.y = node.y + Math.sin(t * 1.8 + node.phase) * 0.05;
      }
    }
    if (haloRef.current && !reducedMotion) {
      haloRef.current.rotation.z += delta * 1.2;
      haloRef.current.scale.setScalar(isSelected ? 1.25 + Math.sin(t * 4) * 0.08 : 1);
    }
  });

  const color = SEV_COLORS[node.severity] || '#38bdf8';

  const geometry = (() => {
    switch (node.severity) {
      case 'critical':
        return <octahedronGeometry args={[0.2, 0]} />;
      case 'high':
        return <coneGeometry args={[0.17, 0.34, 4]} />;
      case 'medium':
        return <boxGeometry args={[0.22, 0.22, 0.22]} />;
      default:
        return <sphereGeometry args={[0.14, 14, 14]} />;
    }
  })();

  return (
    <group>
      {/* Vertical stalk to radar lattice */}
      <Line
        points={[
          [node.x, 0, node.z],
          [node.x, node.y, node.z],
        ]}
        color={color}
        lineWidth={isSelected ? 2 : 1}
        transparent
        opacity={isSelected ? 0.95 : 0.42}
      />

      {/* Base anchor tick */}
      <mesh position={[node.x, 0.01, node.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.06, 0.1, 16]} />
        <meshBasicMaterial color={color} transparent opacity={isSelected ? 0.9 : 0.4} side={THREE.DoubleSide} />
      </mesh>

      {/* Active targeting beam to central repo hub */}
      {isSelected && (
        <Line
          points={[
            [0, 0.55, 0],
            [node.x, node.y, node.z],
          ]}
          color="#00e5ff"
          lineWidth={2}
          transparent
          opacity={0.9}
        />
      )}

      {/* Interactive severity geometry node */}
      <mesh
        ref={meshRef}
        position={[node.x, node.y, node.z]}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
          if (onHover) onHover(node.finding);
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
          if (onHover) onHover(null);
        }}
        onClick={(e) => {
          e.stopPropagation();
          if (onSelect) onSelect(node.finding.id);
        }}
      >
        {geometry}
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={isSelected ? 2.1 : node.severity === 'critical' ? 1.3 : 0.75}
          metalness={0.5}
          roughness={0.25}
        />
      </mesh>

      {/* Selection / Critical orbital halo */}
      {(isSelected || node.severity === 'critical') && (
        <mesh
          ref={haloRef}
          position={[node.x, node.y, node.z]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <torusGeometry args={[0.32, 0.012, 8, 32]} />
          <meshBasicMaterial
            color={isSelected ? '#00e5ff' : color}
            transparent
            opacity={isSelected ? 0.95 : 0.55}
          />
        </mesh>
      )}
    </group>
  );
}

function ThreatMapRig({ findings = [], selectedId, onSelectFinding, onHoverFinding }) {
  const hubRef = useRef();
  const sweepRef = useRef();
  const reducedMotion = useReducedMotion();

  const nodes = useMemo(() => {
    const grouped = { critical: [], high: [], medium: [], low: [] };
    for (const f of findings) {
      const key = grouped[f.severity] ? f.severity : 'medium';
      grouped[key].push(f);
    }

    const result = [];
    for (const [severity, items] of Object.entries(grouped)) {
      const radius = RING_RADII[severity];
      const baseAngle =
        severity === 'critical' ? 0.4 : severity === 'high' ? 1.1 : severity === 'medium' ? 2.0 : 0.7;
      items.forEach((finding, idx) => {
        const angle = baseAngle + (idx / Math.max(1, items.length)) * Math.PI * 2;
        result.push({
          finding,
          severity,
          x: Math.cos(angle) * radius,
          z: Math.sin(angle) * radius,
          y: SEV_HEIGHT[severity] + (idx % 2) * 0.14,
          phase: idx * 0.9,
        });
      });
    }
    return result;
  }, [findings]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    if (reducedMotion) return;
    if (hubRef.current) {
      hubRef.current.rotation.y += delta * 0.65;
    }
    if (sweepRef.current) {
      sweepRef.current.rotation.z -= delta * 0.42;
    }
  });

  const isClear = findings.length === 0;

  return (
    <>
      <color attach="background" args={['#020509']} />
      <fog attach="fog" args={['#020509', 8, 22]} />
      <ambientLight intensity={0.42} color="#8ed8f8" />
      <directionalLight position={[5, 8, 6]} intensity={1.4} color="#d6f5ff" />
      <pointLight position={[0, 2, 0]} intensity={2.2} distance={8} color={isClear ? '#10b981' : '#00e5ff'} />

      {/* Ground radar grid */}
      <gridHelper args={[14, 18, '#0c374c', '#051722']} position={[0, -0.02, 0]} />

      {/* Concentric severity rings */}
      {Object.entries(RING_RADII).map(([sev, r]) => (
        <mesh key={sev} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
          <ringGeometry args={[r - 0.015, r + 0.015, 72]} />
          <meshBasicMaterial
            color={isClear ? '#10b981' : SEV_COLORS[sev]}
            transparent
            opacity={isClear ? 0.28 : 0.34}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}

      {/* Rotating scanner sweep sector */}
      <mesh ref={sweepRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[0.25, 4.15, 32, 1, 0, Math.PI * 0.16]} />
        <meshBasicMaterial
          color={isClear ? '#10b981' : '#00e5ff'}
          transparent
          opacity={0.11}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Central repository hub core */}
      <group ref={hubRef} position={[0, 0.55, 0]}>
        <mesh>
          <octahedronGeometry args={[0.36, 0]} />
          <meshStandardMaterial
            color={isClear ? '#10b981' : '#00e5ff'}
            emissive={isClear ? '#10b981' : '#00e5ff'}
            emissiveIntensity={1.2}
            wireframe
          />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.14, 16, 16]} />
          <meshBasicMaterial color={isClear ? '#6ee7b7' : '#e0f7ff'} />
        </mesh>
      </group>

      {/* Real finding nodes */}
      {nodes.map((node) => (
        <FindingNode
          key={node.finding.id}
          node={node}
          isSelected={selectedId === node.finding.id}
          onSelect={onSelectFinding}
          onHover={onHoverFinding}
        />
      ))}

      <OrbitControls
        enablePan={false}
        enableZoom={false}
        enableDamping
        dampingFactor={0.07}
        minPolarAngle={Math.PI * 0.18}
        maxPolarAngle={Math.PI * 0.44}
      />
    </>
  );
}

export default function ThreatMapScene({
  findings = [],
  selectedId,
  onSelectFinding,
  onHoverFinding,
}) {
  return (
    <SceneCanvas
      camera={{ position: [0, 4.8, 7.6], fov: 42 }}
      fallbackLabel="3D THREAT VECTOR RADAR"
    >
      <ThreatMapRig
        findings={findings}
        selectedId={selectedId}
        onSelectFinding={onSelectFinding}
        onHoverFinding={onHoverFinding}
      />
    </SceneCanvas>
  );
}
