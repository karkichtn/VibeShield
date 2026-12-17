import { Canvas } from '@react-three/fiber';
import { Component, useEffect, useState } from 'react';
import { useIsMobileViewport } from '../../hooks/useViewport';

function checkWebGLSupport() {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

class CanvasErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export function SceneFallback({ label = 'HOLOGRAPHIC VIEW // STANDBY' }) {
  return (
    <div className="scene-fallback" role="img" aria-label={label}>
      <div className="scene-fallback-ring" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function SceneCanvas({
  camera = { position: [0, 0, 6], fov: 44 },
  fallbackLabel = '3D VIEWPORT FALLBACK',
  children,
  className = '',
  style,
}) {
  const isMobile = useIsMobileViewport();
  const [supported, setSupported] = useState(true);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    setSupported(checkWebGLSupport());
  }, []);

  if (!supported || contextLost) {
    return (
      <div className={`scene-shell ${className}`} style={style}>
        <SceneFallback label={fallbackLabel} />
      </div>
    );
  }

  const fallbackEl = <SceneFallback label={fallbackLabel} />;

  return (
    <div className={`scene-shell ${className}`} style={style}>
      <CanvasErrorBoundary fallback={fallbackEl}>
        <Canvas
          camera={camera}
          dpr={isMobile ? [1, 1.25] : [1, 1.75]}
          gl={{
            antialias: !isMobile,
            alpha: true,
            powerPreference: 'high-performance',
            stencil: false,
          }}
          onCreated={({ gl }) => {
            const canvas = gl.domElement;
            const handleLost = (e) => {
              e.preventDefault();
              setContextLost(true);
            };
            canvas.addEventListener('webglcontextlost', handleLost, false);
          }}
        >
          {children}
        </Canvas>
      </CanvasErrorBoundary>
    </div>
  );
}
