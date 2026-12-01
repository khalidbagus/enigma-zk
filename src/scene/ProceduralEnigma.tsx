import { Text } from '@react-three/drei';
import { useMemo } from 'react';
import { ALPHABET, type Letter } from '../enigma/engine';
import { PLUG_COLORS, QWERTZ_ROWS } from './meshContract';

interface KeyLayout {
  letter: Letter;
  x: number;
  y: number;
  z: number;
}

const KEY_PITCH_X = 0.0235;
const LAMP_PITCH_X = 0.0235;
const SOCKET_PITCH_X = 0.0245;
const ROTOR_RADIUS = 0.027;
const ROTOR_VIEW_OFFSET = 0.28;

function buildQwertzGrid(
  pitchX: number,
  rowZs: [number, number, number],
  rowYs: [number, number, number]
): KeyLayout[] {
  const result: KeyLayout[] = [];
  QWERTZ_ROWS.forEach((row, rIdx) => {
    const halfWidth = ((row.length - 1) * pitchX) / 2;
    row.forEach((letter, cIdx) => {
      result.push({
        letter,
        x: cIdx * pitchX - halfWidth,
        y: rowYs[rIdx],
        z: rowZs[rIdx],
      });
    });
  });
  return result;
}

interface ProceduralEnigmaProps {
  plugboard: [Letter, Letter][];
  pendingPlugSocket: Letter | null;
}

export function ProceduralEnigma({ plugboard, pendingPlugSocket }: ProceduralEnigmaProps) {
  const lamps = useMemo(
    () =>
      buildQwertzGrid(
        LAMP_PITCH_X,
        [-0.028, -0.002, 0.024],
        [0.038, 0.038, 0.038]
      ),
    []
  );

  const keys = useMemo(
    () =>
      buildQwertzGrid(
        KEY_PITCH_X,
        [0.068, 0.096, 0.124],
        [0.044, 0.039, 0.034]
      ),
    []
  );

  const sockets = useMemo(
    () =>
      buildQwertzGrid(
        SOCKET_PITCH_X,
        [0.171, 0.171, 0.171],
        [-0.006, -0.027, -0.048]
      ),
    []
  );

  const socketColorMap = useMemo(() => {
    const map = new Map<Letter, string>();
    plugboard.forEach(([a, b], idx) => {
      const col = PLUG_COLORS[idx % PLUG_COLORS.length];
      map.set(a, col);
      map.set(b, col);
    });
    return map;
  }, [plugboard]);

  const rotorXPositions: [number, number, number] = [-0.042, 0, 0.042];

  return (
    <group name="EnigmaMachineRoot">
      {/* Main Walnut Wooden Chassis (0.28m W x 0.098m H x 0.34m D) */}
      <mesh
        name="Chassis_Wood"
        position={[0, -0.02, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[0.28, 0.098, 0.34]} />
        <meshStandardMaterial
          color="#422615"
          roughness={0.52}
          metalness={0.08}
        />
      </mesh>

      {/* Walnut decorative side rails & rear hinge bar */}
      <mesh position={[0, 0.032, -0.162]} castShadow receiveShadow>
        <boxGeometry args={[0.28, 0.016, 0.016]} />
        <meshStandardMaterial color="#361e10" roughness={0.58} metalness={0.1} />
      </mesh>
      <mesh position={[-0.133, 0.032, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.014, 0.014, 0.34]} />
        <meshStandardMaterial color="#361e10" roughness={0.58} metalness={0.1} />
      </mesh>
      <mesh position={[0.133, 0.032, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.014, 0.014, 0.34]} />
        <meshStandardMaterial color="#361e10" roughness={0.58} metalness={0.1} />
      </mesh>

      {/* Corner Brass Latches */}
      {[-0.141, 0.141].map((xPos, i) => (
        <mesh key={i} position={[xPos, -0.018, 0.14]} castShadow>
          <boxGeometry args={[0.004, 0.032, 0.018]} />
          <meshStandardMaterial color="#b48a3e" roughness={0.32} metalness={0.85} />
        </mesh>
      ))}

      {/* Top Gunmetal / Bakelite Deck */}
      <mesh
        name="Chassis_TopPlate"
        position={[0, 0.031, -0.005]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[0.254, 0.012, 0.305]} />
        <meshStandardMaterial
          color="#18191c"
          roughness={0.44}
          metalness={0.62}
        />
      </mesh>

      {/* Front Plugboard Recessed Escutcheon Plate */}
      <mesh position={[0, -0.027, 0.169]} receiveShadow>
        <boxGeometry args={[0.244, 0.068, 0.004]} />
        <meshStandardMaterial color="#121316" roughness={0.5} metalness={0.55} />
      </mesh>

      {/* Rotor Bay Hood & Viewing Windows */}
      <mesh position={[0, 0.046, -0.106]} castShadow receiveShadow>
        <boxGeometry args={[0.185, 0.024, 0.088]} />
        <meshStandardMaterial color="#202226" roughness={0.38} metalness={0.75} />
      </mesh>
      {/* Brass axle bar */}
      <mesh position={[0, 0.05, -0.106]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.0045, 0.0045, 0.16, 16]} />
        <meshStandardMaterial color="#c49b4a" roughness={0.28} metalness={0.9} />
      </mesh>

      {/* Rotor Window Bezels */}
      {rotorXPositions.map((rx, idx) => (
        <mesh key={`win-${idx}`} position={[rx, 0.059, -0.095]} rotation={[-0.22, 0, 0]}>
          <boxGeometry args={[0.022, 0.003, 0.02]} />
          <meshStandardMaterial color="#b68c3e" roughness={0.3} metalness={0.88} />
        </mesh>
      ))}

      {/* 3 Rotating Mechanical Rotors (Rotor_0, Rotor_1, Rotor_2) */}
      {rotorXPositions.map((rx, slot) => (
        <group
          key={`Rotor_${slot}`}
          name={`Rotor_${slot}`}
          position={[rx, 0.05, -0.106]}
        >
          {/* Knurled Brass Thumbwheel */}
          <mesh position={[0.01, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.032, 0.032, 0.006, 26]} />
            <meshStandardMaterial color="#c99d45" roughness={0.3} metalness={0.88} />
          </mesh>
          {/* Ivory/Steel Letter Drum */}
          <mesh position={[-0.004, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[ROTOR_RADIUS, ROTOR_RADIUS, 0.015, 26]} />
            <meshStandardMaterial color="#d4cbb8" roughness={0.42} metalness={0.22} />
          </mesh>
          {/* Side Hub Collar */}
          <mesh position={[-0.014, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.018, 0.018, 0.006, 20]} />
            <meshStandardMaterial color="#2a2d33" roughness={0.4} metalness={0.8} />
          </mesh>
          {/* 26 Engraved Letters Around Rotor Circumference */}
          {ALPHABET.map((letter, lIdx) => {
            const theta = lIdx * ((Math.PI * 2) / 26);
            const phi = theta + ROTOR_VIEW_OFFSET;
            const r = ROTOR_RADIUS + 0.0007;
            return (
              <Text
                key={letter}
                position={[-0.004, r * Math.cos(phi), r * Math.sin(phi)]}
                rotation={[phi - Math.PI / 2, 0, 0]}
                fontSize={0.0055}
                color="#141414"
                anchorX="center"
                anchorY="middle"
                fontWeight="bold"
              >
                {letter}
              </Text>
            );
          })}
        </group>
      ))}

      {/* 26 Lampboard Indicators (Lamp_A..Lamp_Z) */}
      {lamps.map(({ letter, x, y, z }) => (
        <group key={`lamp-wrap-${letter}`} position={[x, y, z]}>
          {/* Dark Recessed Brass Lamp Ring */}
          <mesh position={[0, -0.001, 0]}>
            <cylinderGeometry args={[0.0096, 0.0096, 0.003, 20]} />
            <meshStandardMaterial color="#35312c" roughness={0.45} metalness={0.7} />
          </mesh>
          {/* Emissive Frosted Lamp Disc (exact contract name Lamp_<L>) */}
          <mesh name={`Lamp_${letter}`} position={[0, 0.0005, 0]}>
            <cylinderGeometry args={[0.0082, 0.0082, 0.0022, 20]} />
            <meshStandardMaterial
              color="#1c1813"
              emissive="#ffb84d"
              emissiveIntensity={0}
              roughness={0.35}
              metalness={0.1}
              toneMapped={false}
            />
          </mesh>
          <Text
            position={[0, 0.002, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            fontSize={0.008}
            color="#9f937d"
            anchorX="center"
            anchorY="middle"
            fontWeight="bold"
          >
            {letter}
          </Text>
        </group>
      ))}

      {/* 26 Mechanical Bakelite Keys (Key_A..Key_Z) */}
      {keys.map(({ letter, x, y, z }) => (
        <group key={`key-wrap-${letter}`} position={[x, y, z]}>
          {/* Stationary Key Stem */}
          <mesh position={[0, -0.01, 0]}>
            <cylinderGeometry args={[0.0022, 0.0022, 0.02, 10]} />
            <meshStandardMaterial color="#a1a1aa" roughness={0.28} metalness={0.88} />
          </mesh>
          {/* Moving Keycap Assembly (exact contract name Key_<L>) */}
          <group name={`Key_${letter}`} position={[0, 0, 0]}>
            {/* Chrome Outer Bezel */}
            <mesh castShadow>
              <cylinderGeometry args={[0.0094, 0.0098, 0.0048, 22]} />
              <meshStandardMaterial color="#d4d4d8" roughness={0.22} metalness={0.92} />
            </mesh>
            {/* Dark Bakelite Key Face */}
            <mesh position={[0, 0.001, 0]} castShadow>
              <cylinderGeometry args={[0.0079, 0.0079, 0.0038, 22]} />
              <meshStandardMaterial color="#18181b" roughness={0.32} metalness={0.15} />
            </mesh>
            <Text
              position={[0, 0.0031, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              fontSize={0.0078}
              color="#f4f4f5"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              {letter}
            </Text>
          </group>
        </group>
      ))}

      {/* 26 Front Plugboard Sockets (Socket_A..Socket_Z) */}
      {sockets.map(({ letter, x, y, z }) => {
        const pairedColor = socketColorMap.get(letter);
        const isPending = pendingPlugSocket === letter;
        return (
          <group key={`sock-wrap-${letter}`} position={[x, y, z]}>
            <Text
              position={[0, 0.0095, 0.001]}
              fontSize={0.0055}
              color={isPending ? '#fbbf24' : pairedColor ?? '#a1a1aa'}
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              {letter}
            </Text>
            {/* Clickable & Anchor Brass Socket (exact contract name Socket_<L>) */}
            <mesh
              name={`Socket_${letter}`}
              rotation={[Math.PI / 2, 0, 0]}
              castShadow
            >
              <cylinderGeometry args={[0.0054, 0.0054, 0.005, 16]} />
              <meshStandardMaterial
                color={isPending ? '#fbbf24' : pairedColor ?? '#b48b3d'}
                emissive={isPending ? '#f59e0b' : pairedColor ?? '#000000'}
                emissiveIntensity={isPending ? 1.8 : pairedColor ? 0.45 : 0}
                roughness={0.32}
                metalness={0.85}
                toneMapped={false}
              />
            </mesh>
            {/* Inner Jack Bore */}
            <mesh position={[0, 0, 0.0022]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.0028, 0.0028, 0.0016, 12]} />
              <meshStandardMaterial color="#09090b" roughness={0.8} metalness={0.1} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
