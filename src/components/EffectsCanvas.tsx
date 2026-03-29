// @ts-nocheck
//@ts-ignore

import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import vertexShader from '../shaders/vertex.glsl';
import fragmentShader from '../shaders/fragment.glsl';
import type { Box, HandGesture } from '../hooks/useHandTracking';
import HologramSphere from './HologramSphere';

interface ShaderPlaneProps {
  videoRef: React.MutableRefObject<HTMLVideoElement | null>;
  boxRef: React.MutableRefObject<Box>;
  effectIndexRef: React.MutableRefObject<number>;
  jarvisRef: React.MutableRefObject<boolean>;
  segCanvasRef: React.MutableRefObject<HTMLCanvasElement>;
  segEnabled: boolean;
}

function ShaderPlane({
  videoRef,
  boxRef,
  effectIndexRef,
  jarvisRef,
  segCanvasRef,
  segEnabled,
}: ShaderPlaneProps) {
  const materialRef = useRef<THREE.ShaderMaterial>(null);

  const videoTexture = useMemo(() => {
    const video = videoRef.current;
    if (!video) return null;
    const tex = new THREE.VideoTexture(video);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.format = THREE.RGBAFormat;
    return tex;
  }, [videoRef.current]); // eslint-disable-line react-hooks/exhaustive-deps

  const segTexture = useMemo(() => {
    const tex = new THREE.CanvasTexture(segCanvasRef.current);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.colorSpace = THREE.NoColorSpace;
    return tex;
  }, [segCanvasRef]);

  const uniforms = useMemo(
    () => ({
      uTexture: { value: videoTexture },
      uTime: { value: 0 },
      uBox: { value: new THREE.Vector4(0, 0, 0, 0) },
      uEffect: { value: 0 },
      uResolution: {
        value: new THREE.Vector2(window.innerWidth, window.innerHeight),
      },
      uVideoRes: {
        value: new THREE.Vector2(
          videoRef.current?.videoWidth ?? 1280,
          videoRef.current?.videoHeight ?? 720,
        ),
      },
      uJarvis: { value: 0 },
      uSegMask: { value: segTexture },
      uSegEnabled: { value: 0 },
    }),
    [videoTexture, segTexture],
  );

  useFrame(({ clock }) => {
    const mat = materialRef.current;
    if (!mat) return;

    mat.uniforms.uTime.value = clock.getElapsedTime();

    const box = boxRef.current;
    if (jarvisRef.current) {
      mat.uniforms.uBox.value.set(0, 0, 0, 0);
    } else {
      mat.uniforms.uBox.value.set(box[0], box[1], box[2], box[3]);
    }

    mat.uniforms.uEffect.value = effectIndexRef.current;
    mat.uniforms.uJarvis.value = jarvisRef.current ? 1.0 : 0.0;
    mat.uniforms.uSegEnabled.value = segEnabled ? 1.0 : 0.0;

    mat.uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);

    const v = videoRef.current;
    if (v && v.videoWidth > 0) {
      mat.uniforms.uVideoRes.value.set(v.videoWidth, v.videoHeight);
    }

    if (videoTexture) {
      videoTexture.needsUpdate = true;
    }
    if (segEnabled && segTexture) {
      segTexture.needsUpdate = true;
    }
  });

  if (!videoTexture) return null;

  return (
    <mesh renderOrder={0}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        ref={materialRef}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        depthWrite={false}
        depthTest={false}
      />
    </mesh>
  );
}

interface EffectsCanvasProps {
  videoRef: React.MutableRefObject<HTMLVideoElement | null>;
  boxRef: React.MutableRefObject<Box>;
  effectIndexRef: React.MutableRefObject<number>;
  jarvisRef: React.MutableRefObject<boolean>;
  gestureRef: React.MutableRefObject<HandGesture>;
  segCanvasRef: React.MutableRefObject<HTMLCanvasElement>;
  segEnabled: boolean;
  visible: boolean;
}

export default function EffectsCanvas({
  videoRef,
  boxRef,
  effectIndexRef,
  jarvisRef,
  gestureRef,
  segCanvasRef,
  segEnabled,
  visible,
}: EffectsCanvasProps) {
  if (!visible) return null;

  return (
    <div className="absolute inset-0" style={{ zIndex: 10 }}>
      <Canvas
        orthographic
        camera={{ position: [0, 0, 1] }}
        gl={{ antialias: false, alpha: false }}
        style={{ width: '100%', height: '100%' }}
      >
        <ShaderPlane
          videoRef={videoRef}
          boxRef={boxRef}
          effectIndexRef={effectIndexRef}
          jarvisRef={jarvisRef}
          segCanvasRef={segCanvasRef}
          segEnabled={segEnabled}
        />
        <HologramSphere
          boxRef={boxRef}
          jarvisRef={jarvisRef}
          gestureRef={gestureRef}
        />
      </Canvas>
    </div>
  );
}
