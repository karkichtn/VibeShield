import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useIsMobileViewport, useReducedMotion } from '../../hooks/useViewport';
import { SceneCanvas } from './SceneCanvas';

function createShieldShape(scale = 1) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 1.85 * scale);
  shape.lineTo(1.38 * scale, 1.32 * scale);
  shape.bezierCurveTo(1.42 * scale, 0.05 * scale, 1.05 * scale, -1.08 * scale, 0, -1.85 * scale);
  shape.bezierCurveTo(-1.05 * scale, -1.08 * scale, -1.42 * scale, 0.05 * scale, -1.38 * scale, 1.32 * scale);
  shape.closePath();
  return shape;
}

function ShieldRig({ scanning = false }) {
  const groupRef = useRef();
  const innerRef = useRef();
  const ring1Ref = useRef();
  const ring2Ref = useRef();
  const ring3Ref = useRef();
  const beamRef = useRef();
  const coreRef = useRef();
  const particlesRef = useRef();
  const reducedMotion = useReducedMotion();
  const isMobile = useIsMobileViewport();
  const { pointer, camera } = useThree();

  const {
    outerGeo,
    outerEdges,
    innerGeo,
    innerEdges,
    coreGeo,
    particleGeo,
  } = useMemo(() => {
    const outerShape = createShieldShape(1);
    const outer = new THREE.ExtrudeGeometry(outerShape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 2,
      curveSegments: 24,
    });
    outer.center();

    const innerShape = createShieldShape(0.76);
    const inner = new THREE.ExtrudeGeometry(innerShape, {
      depth: 0.28,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 1,
      curveSegments: 20,
    });
    inner.center();

    const core = new THREE.OctahedronGeometry(0.42, 0);

    // Microscopic particle field around shield
    const count = isMobile ? 160 : 380;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const r = 2.4 + Math.random() * 5.2;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi) * 0.72;
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta) - 0.6;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    return {
      outerGeo: outer,
      outerEdges: new THREE.EdgesGeometry(outer, 20),
      innerGeo: inner,
      innerEdges: new THREE.EdgesGeometry(inner, 22),
      coreGeo: core,
      particleGeo: pGeo,
    };
  }, [isMobile]);

  useEffect(() => {
    return () => {
      outerGeo.dispose();
      outerEdges.dispose();
      innerGeo.dispose();
      innerEdges.dispose();
      coreGeo.dispose();
      particleGeo.dispose();
    };
  }, [outerGeo, outerEdges, innerGeo, innerEdges, coreGeo, particleGeo]);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const speed = reducedMotion ? 0 : scanning ? 3.2 : 1;

    // Gentle mouse-reactive camera parallax (offset to right so left copy breathes)
    const baseCamX = isMobile ? 0 : -1.05;
    const targetCamX = baseCamX + (reducedMotion ? 0 : pointer.x * 0.45);
    const targetCamY = 0.25 + (reducedMotion ? 0 : pointer.y * 0.3);
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, targetCamX, delta * 2.4);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, targetCamY, delta * 2.4);
    camera.lookAt(isMobile ? 0 : -0.65, 0, 0);

    if (groupRef.current) {
      const targetRotY = (reducedMotion ? 0.18 : pointer.x * 0.28 + Math.sin(t * 0.45) * 0.16);
      const targetRotX = (reducedMotion ? -0.05 : -pointer.y * 0.16 + Math.cos(t * 0.32) * 0.06);
      groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, targetRotY, delta * 3);
      groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, targetRotX, delta * 3);
      groupRef.current.position.y = reducedMotion ? 0.05 : Math.sin(t * 0.8) * 0.1;
    }

    if (innerRef.current && !reducedMotion) {
      innerRef.current.scale.setScalar(1 + Math.sin(t * (scanning ? 6 : 1.8)) * (scanning ? 0.04 : 0.015));
    }

    if (coreRef.current && !reducedMotion) {
      coreRef.current.rotation.y += delta * 0.9 * speed;
      coreRef.current.rotation.x += delta * 0.45 * speed;
    }

    if (ring1Ref.current && !reducedMotion) {
      ring1Ref.current.rotation.z += delta * 0.28 * speed;
    }
    if (ring2Ref.current && !reducedMotion) {
      ring2Ref.current.rotation.z -= delta * 0.18 * speed;
    }
    if (ring3Ref.current && !reducedMotion) {
      ring3Ref.current.rotation.y += delta * 0.22 * speed;
    }

    if (beamRef.current && !reducedMotion) {
      const cycle = (t * (scanning ? 2.1 : 0.45)) % 2;
      const y = cycle <= 1 ? -2.0 + cycle * 4.0 : 2.0 - (cycle - 1) * 4.0;
      beamRef.current.position.y = y;
      const mat = beamRef.current.material;
      mat.opacity = scanning ? 0.65 : 0.22 + Math.sin(t * 2) * 0.06;
    }

    if (particlesRef.current && !reducedMotion) {
      particlesRef.current.rotation.y += delta * 0.035 * (scanning ? 2.2 : 1);
    }
  });

  const shieldX = isMobile ? 0 : 1.45;
  const edgeColor = scanning ? '#8ff8ff' : '#00e5ff';

  return (
    <>
      <color attach="background" args={['#020509']} />
      <fog attach="fog" args={['#020509', 6.5, 16]} />

      <ambientLight intensity={0.45} color="#7dd3fc" />
      <directionalLight position={[4, 5, 5]} intensity={2.6} color="#d6f7ff" />
      <pointLight position={[shieldX, 0.8, 2.8]} intensity={scanning ? 6.5 : 4.2} distance={10} color="#00e5ff" />
      <pointLight position={[shieldX - 2.2, -1.6, 1.8]} intensity={2.0} distance={9} color="#0ea5e9" />

      {/* Spatial floor telemetry grid */}
      <gridHelper
        args={[24, 28, '#0b3c54', '#061a26']}
        position={[0, -2.55, -0.5]}
        rotation={[0, 0, 0]}
      />

      {/* Particle atmosphere */}
      <points ref={particlesRef} geometry={particleGeo}>
        <pointsMaterial
          color="#38bdf8"
          size={isMobile ? 0.04 : 0.032}
          transparent
          opacity={scanning ? 0.85 : 0.55}
          sizeAttenuation
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>

      {/* Main layered shield assembly */}
      <group ref={groupRef} position={[shieldX, 0.05, 0]} scale={isMobile ? 0.72 : 1.02}>
        {/* Outer armored translucent layer */}
        <mesh geometry={outerGeo}>
          <meshPhysicalMaterial
            color="#062233"
            emissive="#003a4f"
            emissiveIntensity={scanning ? 0.9 : 0.35}
            transparent
            opacity={0.44}
            roughness={0.2}
            metalness={0.85}
            transmission={0.18}
            side={THREE.DoubleSide}
          />
        </mesh>
        <lineSegments geometry={outerEdges}>
          <lineBasicMaterial color={edgeColor} transparent opacity={scanning ? 1 : 0.92} />
        </lineSegments>

        {/* Inner holographic shield core */}
        <group ref={innerRef} position={[0, 0, 0.08]}>
          <mesh geometry={innerGeo}>
            <meshStandardMaterial
              color="#05425c"
              emissive="#00bde0"
              emissiveIntensity={scanning ? 1.3 : 0.65}
              transparent
              opacity={0.28}
              roughness={0.18}
              metalness={0.75}
            />
          </mesh>
          <lineSegments geometry={innerEdges}>
            <lineBasicMaterial color="#58d5ff" transparent opacity={0.72} />
          </lineSegments>
        </group>

        {/* Central rotating octahedron sentinel core */}
        <mesh ref={coreRef} geometry={coreGeo} position={[0, 0.06, 0.12]}>
          <meshStandardMaterial
            color="#00e5ff"
            emissive="#00e5ff"
            emissiveIntensity={scanning ? 2.4 : 1.2}
            wireframe
          />
        </mesh>
        <mesh position={[0, 0.06, 0.12]}>
          <octahedronGeometry args={[0.2, 0]} />
          <meshBasicMaterial color={scanning ? '#ffffff' : '#00e5ff'} transparent opacity={0.85} />
        </mesh>

        {/* Volumetric horizontal scanning beam */}
        <mesh ref={beamRef} position={[0, 0, 0.3]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[3.8, 0.18]} />
          <meshBasicMaterial
            color={scanning ? '#a5f3fc' : '#00e5ff'}
            transparent
            opacity={0.25}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>

        {/* Orbital telemetry rings */}
        <group ref={ring1Ref} rotation={[Math.PI * 0.46, 0.22, 0]}>
          <mesh>
            <torusGeometry args={[2.35, 0.012, 8, 96]} />
            <meshBasicMaterial color="#00e5ff" transparent opacity={scanning ? 0.9 : 0.48} />
          </mesh>
          <mesh position={[2.35, 0, 0]}>
            <sphereGeometry args={[0.055, 10, 10]} />
            <meshBasicMaterial color="#e0f7ff" />
          </mesh>
        </group>

        <group ref={ring2Ref} rotation={[-Math.PI * 0.38, -0.35, 0.4]}>
          <mesh>
            <torusGeometry args={[2.75, 0.008, 8, 96]} />
            <meshBasicMaterial color="#38bdf8" transparent opacity={scanning ? 0.72 : 0.3} />
          </mesh>
          <mesh position={[-2.75, 0, 0]}>
            <boxGeometry args={[0.08, 0.08, 0.08]} />
            <meshBasicMaterial color="#00e5ff" />
          </mesh>
        </group>

        <group ref={ring3Ref}>
          <mesh>
            <torusGeometry args={[3.15, 0.006, 6, 80, Math.PI * 1.4]} />
            <meshBasicMaterial color="#0ea5e9" transparent opacity={scanning ? 0.65 : 0.24} />
          </mesh>
        </group>
      </group>
    </>
  );
}

export default function ShieldScene({ scanning = false }) {
  return (
    <SceneCanvas
      camera={{ position: [-1.05, 0.25, 6.2], fov: 44 }}
      fallbackLabel="VIBESHIELD // 3D SHIELD FALLBACK"
    >
      <ShieldRig scanning={scanning} />
    </SceneCanvas>
  );
}
