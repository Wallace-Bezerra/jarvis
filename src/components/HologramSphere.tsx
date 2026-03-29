import { useRef, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Box, HandGesture } from '../hooks/useHandTracking';

interface Props {
  boxRef: React.MutableRefObject<Box>;
  jarvisRef: React.MutableRefObject<boolean>;
  gestureRef: React.MutableRefObject<HandGesture>;
}

const CYAN = new THREE.Color(0x00fff0);
const CYAN_MID = new THREE.Color(0x00b3aa);
const CYAN_DIM = new THREE.Color(0x006b66);
const LERP = 0.08;
const FRICTION = 0.95;

export default function HologramSphere({
  boxRef,
  jarvisRef,
  gestureRef,
}: Props) {
  const groupRef = useRef<THREE.Group>(null);
  const outerRef = useRef<THREE.Mesh>(null);
  const innerRef = useRef<THREE.Mesh>(null);
  const coreRef = useRef<THREE.Mesh>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);
  const ring3Ref = useRef<THREE.Mesh>(null);
  const ring4Ref = useRef<THREE.Mesh>(null);
  const ring5Ref = useRef<THREE.Mesh>(null);
  const pts1Ref = useRef<THREE.Points>(null);
  const pts2Ref = useRef<THREE.Points>(null);
  const glowRef = useRef<THREE.Mesh>(null);
  const { viewport } = useThree();

  const rotY = useRef(0);
  const rotX = useRef(0);
  const momY = useRef(0);
  const momX = useRef(0);
  const targetScale = useRef(1);
  const currScale = useRef(1);

  const ptsGeoHi = useMemo(() => new THREE.IcosahedronGeometry(1, 4), []);
  const ptsGeoMid = useMemo(() => new THREE.IcosahedronGeometry(0.85, 3), []);

  const glowMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        side: THREE.DoubleSide,
        uniforms: {
          uColor: { value: CYAN.clone() },
          uTime: { value: 0 },
        },
        vertexShader: `
          varying vec3 vNormal;
          varying vec3 vPos;
          void main() {
            vNormal = normalize(normalMatrix * normal);
            vPos = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uTime;
          varying vec3 vNormal;
          varying vec3 vPos;
          void main() {
            float rim = 1.0 - abs(dot(vNormal, vec3(0.0, 0.0, 1.0)));
            rim = pow(rim, 2.0);
            float pulse = 0.8 + sin(uTime * 2.0) * 0.2;
            float lat = sin(vPos.y * 12.0 + uTime * 1.5) * 0.15 + 0.85;
            float alpha = rim * pulse * lat * 0.6;
            gl_FragColor = vec4(uColor * (rim * 1.2 + 0.1), alpha);
          }
        `,
      }),
    [],
  );

  useFrame(({ clock }) => {
    const group = groupRef.current;
    if (!group) return;

    const isJarvis = jarvisRef.current;
    const box = boxRef.current;
    const hasBox =
      Math.abs(box[2] - box[0]) > 0.001 && Math.abs(box[3] - box[1]) > 0.001;

    group.visible = isJarvis && hasBox;
    if (!group.visible) {
      momY.current *= FRICTION;
      momX.current *= FRICTION;
      return;
    }

    const t = clock.getElapsedTime();
    const g = gestureRef.current;
    const vw = viewport.width;
    const vh = viewport.height;

    const normCx = (box[0] + box[2]) / 2;
    const normCy = (box[1] + box[3]) / 2;
    const worldX = (normCx - 0.5) * vw;
    const worldY = (normCy - 0.5) * vh;
    const boxW = Math.abs(box[2] - box[0]);

    targetScale.current = boxW * vw * 0.4;
    currScale.current += (targetScale.current - currScale.current) * LERP;

    group.position.x += (worldX - group.position.x) * LERP;
    group.position.y += (worldY - group.position.y) * LERP;
    group.position.z = 0.1;
    group.scale.setScalar(currScale.current);

    if (g.active) {
      momY.current += g.velAngle * 8;
      momX.current += g.velY * 6;
    }

    momY.current *= FRICTION;
    momX.current *= FRICTION;

    momY.current += 0.003;

    rotY.current += momY.current;
    rotX.current += momX.current;

    const tiltFromAngle = g.active ? g.angle * 0.3 : 0;

    if (outerRef.current) {
      outerRef.current.rotation.y = rotY.current * 0.8;
      outerRef.current.rotation.x = rotX.current * 0.6 + tiltFromAngle;
    }
    if (innerRef.current) {
      innerRef.current.rotation.y = -rotY.current * 1.2;
      innerRef.current.rotation.x = rotX.current * 0.4;
      innerRef.current.rotation.z = tiltFromAngle * 0.5;
    }
    if (coreRef.current) {
      coreRef.current.rotation.y = rotY.current * 1.8;
      coreRef.current.rotation.x = -rotX.current * 0.8;
    }
    if (ring1Ref.current) {
      ring1Ref.current.rotation.z = rotY.current * 0.6;
      ring1Ref.current.rotation.x = 0.4 + tiltFromAngle;
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.z = -rotY.current * 0.45;
      ring2Ref.current.rotation.y = 0.6 + rotX.current * 0.2;
    }
    if (ring3Ref.current) {
      ring3Ref.current.rotation.x = rotY.current * 0.35 + tiltFromAngle * 0.7;
      ring3Ref.current.rotation.z = 1.2;
    }
    if (ring4Ref.current) {
      ring4Ref.current.rotation.y = rotY.current * 0.5;
      ring4Ref.current.rotation.x = 0.8 + rotX.current * 0.3;
    }
    if (ring5Ref.current) {
      ring5Ref.current.rotation.z = -rotY.current * 0.25;
      ring5Ref.current.rotation.x = 1.5 + tiltFromAngle * 0.4;
    }
    if (pts1Ref.current) {
      pts1Ref.current.rotation.y = rotY.current * 0.5;
      pts1Ref.current.rotation.x = rotX.current * 0.3;
    }
    if (pts2Ref.current) {
      pts2Ref.current.rotation.y = -rotY.current * 0.7;
      pts2Ref.current.rotation.x = rotX.current * 0.5;
    }
    glowMat.uniforms.uTime.value = t;
  });

  const mProps = {
    transparent: true,
    depthTest: false,
    depthWrite: false,
  } as const;

  return (
    <group ref={groupRef} visible={false} renderOrder={1}>
      <mesh ref={outerRef} renderOrder={1}>
        <icosahedronGeometry args={[1.0, 3]} />
        <meshBasicMaterial color={CYAN} wireframe opacity={0.25} {...mProps} />
      </mesh>

      <mesh ref={innerRef} renderOrder={1}>
        <icosahedronGeometry args={[0.72, 2]} />
        <meshBasicMaterial
          color={CYAN_MID}
          wireframe
          opacity={0.4}
          {...mProps}
        />
      </mesh>

      <mesh ref={coreRef} renderOrder={1}>
        <icosahedronGeometry args={[0.45, 2]} />
        <meshBasicMaterial color={CYAN} wireframe opacity={0.6} {...mProps} />
      </mesh>

      <mesh ref={glowRef} material={glowMat} renderOrder={1}>
        <sphereGeometry args={[0.95, 32, 32]} />
      </mesh>

      <mesh ref={ring1Ref} renderOrder={2}>
        <torusGeometry args={[1.1, 0.015, 6, 100]} />
        <meshBasicMaterial color={CYAN} opacity={0.6} {...mProps} />
      </mesh>

      <mesh ref={ring2Ref} renderOrder={2}>
        <torusGeometry args={[1.2, 0.01, 6, 80]} />
        <meshBasicMaterial color={CYAN_MID} opacity={0.35} {...mProps} />
      </mesh>

      <mesh ref={ring3Ref} renderOrder={2}>
        <torusGeometry args={[0.85, 0.012, 6, 70]} />
        <meshBasicMaterial color={CYAN} opacity={0.45} {...mProps} />
      </mesh>

      <mesh ref={ring4Ref} renderOrder={2}>
        <torusGeometry args={[0.6, 0.008, 6, 60]} />
        <meshBasicMaterial color={CYAN_DIM} opacity={0.3} {...mProps} />
      </mesh>

      <mesh ref={ring5Ref} renderOrder={2}>
        <torusGeometry args={[1.35, 0.008, 6, 120]} />
        <meshBasicMaterial color={CYAN} opacity={0.2} {...mProps} />
      </mesh>

      <points ref={pts1Ref} geometry={ptsGeoHi} renderOrder={2}>
        <pointsMaterial
          color={CYAN}
          size={3.5}
          opacity={0.85}
          sizeAttenuation={false}
          {...mProps}
        />
      </points>

      <points ref={pts2Ref} geometry={ptsGeoMid} renderOrder={2}>
        <pointsMaterial
          color={0xffffff}
          size={2.5}
          opacity={0.6}
          sizeAttenuation={false}
          {...mProps}
        />
      </points>
    </group>
  );
}
