"use client";

import {
  Environment,
  Lightformer,
  OrbitControls,
  useGLTF,
} from "@react-three/drei";
import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Color,
  DoubleSide,
  Mesh,
  MeshPhysicalMaterial,
  type Group,
  type Object3D,
} from "three";
import type { Organ, Severity } from "@/lib/pharm/engine";

/**
 * Realistic human anatomy (BodyParts3D © DBCLS, CC BY 4.0, via open-anatomy-3d,
 * CC BY 4.0; reduced for the web by scripts/build-anatomy.mjs).
 * Organs at risk glow in their severity colour and pulse; everything else is calm.
 */

export type Sex = "male" | "female";
const URLS: Record<Sex, string> = {
  male: "/models/anatomy-male.glb",
  female: "/models/anatomy-female.glb",
};

/**
 * Frosted "privacy glass" bands that hide the pelvis (and the chest on the
 * female model). They are ellipsoids around the body, so they cover every
 * angle as it turns. Reproductive organs are also removed from the models.
 */
const MODESTY: Record<
  Sex,
  { c: [number, number, number]; r: [number, number, number] }[]
> = {
  male: [{ c: [0, 0.845, -0.02], r: [0.225, 0.088, 0.15] }],
  female: [
    { c: [0, 0.835, -0.03], r: [0.235, 0.086, 0.155] },
    { c: [0, 1.2, 0.0], r: [0.19, 0.07, 0.135] },
  ],
};

function Modesty({ sex }: { sex: Sex }) {
  return (
    <>
      {MODESTY[sex].map((m, i) => (
        <mesh key={i} position={m.c} scale={m.r} renderOrder={3}>
          <sphereGeometry args={[1, 48, 24]} />
          <meshPhysicalMaterial
            color="#8f84ab"
            roughness={1}
            metalness={0}
            transparent
            opacity={0.88}
            sheen={1}
            sheenColor="#d8cff0"
            sheenRoughness={1}
            emissive="#2a2440"
            emissiveIntensity={0.4}
            depthWrite
          />
        </mesh>
      ))}
    </>
  );
}

/** Which anatomical structures make up each organ group the engine reports. */
const GROUPS: Record<Organ, string[]> = {
  brain: ["brain", "cerebellum", "brainstem", "pituitary"],
  eyes: ["eye_l", "eye_r"],
  heart: ["heart", "coronary_arteries"],
  lungs: ["lung_l", "lung_r", "bronchi", "trachea", "pulmonary_vessels"],
  liver: ["liver", "gallbladder"],
  stomach: ["stomach", "esophagus", "small_intestine", "colon"],
  kidneys: [
    "kidney_l",
    "kidney_r",
    "ureter_l",
    "ureter_r",
    "adrenal_l",
    "adrenal_r",
  ],
  pancreas: ["pancreas", "spleen"],
  bladder: ["bladder", "prostate"],
  blood: [
    "aorta",
    "vena_cava_inferior",
    "vena_cava_superior",
    "carotid_l",
    "carotid_r",
    "arteries_thorax",
    "arteries_abdomen",
    "arteries_head",
    "arteries_pelvis",
    "arteries_arm_l",
    "arteries_arm_r",
    "arteries_leg_l",
    "arteries_leg_r",
    "veins_thorax",
    "veins_abdomen",
    "veins_pelvis",
    "veins_arm_l",
    "veins_arm_r",
    "veins_leg_l",
    "veins_leg_r",
  ],
};

/** Natural tissue colours. */
function baseColour(name: string): string {
  if (name === "skin") return "#e9c3a6";
  if (
    /^(skull|mandible|spine|sternum|ribs|clavicle|scapula|humerus|forearm|hand|pelvis|femur|patella|lower_leg|foot|teeth)/.test(
      name,
    )
  )
    return "#eee4d2";
  if (/^veins|vena_cava/.test(name)) return "#2c4a8a";
  if (/^arteries|aorta|carotid|coronary|pulmonary/.test(name)) return "#b3262b";
  if (/^lung|bronchi|trachea/.test(name)) return "#e2a09c";
  if (name === "liver") return "#7d2a22";
  if (name === "gallbladder") return "#5f7d3a";
  if (/^kidney|adrenal|ureter/.test(name)) return "#8c3a32";
  if (name === "heart") return "#9e2b2a";
  if (/^brain|cerebellum|brainstem|pituitary/.test(name)) return "#e6b7ad";
  if (/^eye/.test(name)) return "#f2efe9";
  if (
    /stomach|esophagus|intestine|colon|appendix|pharynx|tongue|salivary/.test(
      name,
    )
  )
    return "#d48b7c";
  if (/pancreas/.test(name)) return "#e3b07a";
  if (/spleen/.test(name)) return "#6e2a3a";
  if (/bladder|prostate|reproductive/.test(name)) return "#d6a08c";
  return "#d9a08f";
}

/** Three.js materials are mutable scene objects, updated every frame outside React. */
function setGlow(mat: MeshPhysicalMaterial, v: number) {
  mat.emissiveIntensity = v;
}

const SEV: Record<Severity, string> = {
  severe: "#ff3b4a",
  moderate: "#ffb020",
  mild: "#a78bfa",
};

function Body({
  sex,
  hot,
  onPick,
  onLoaded,
}: {
  sex: Sex;
  hot: Map<Organ, Severity>;
  onPick: (o: Organ | null) => void;
  onLoaded: () => void;
}) {
  const { scene } = useGLTF(URLS[sex], false, true);
  const root = useMemo(() => scene.clone(true), [scene]);
  const pulse = useRef<{ mat: MeshPhysicalMaterial; sev: Severity }[]>([]);
  useEffect(() => onLoaded(), [onLoaded]);

  useEffect(() => {
    const organOf = new Map<string, Organ>();
    (Object.keys(GROUPS) as Organ[]).forEach((o) =>
      GROUPS[o].forEach((n) => organOf.set(n, o)),
    );
    pulse.current = [];
    root.traverse((obj: Object3D) => {
      if (!(obj instanceof Mesh)) return;
      const name = obj.name || obj.parent?.name || "";
      const organ = organOf.get(name);
      const sev = organ ? hot.get(organ) : undefined;
      const isSkin = name === "skin";
      const isBone = baseColour(name) === "#eee4d2";
      const mat = new MeshPhysicalMaterial({
        color: new Color(baseColour(name)),
        roughness: isSkin ? 0.55 : isBone ? 0.6 : 0.38,
        clearcoat: isSkin || isBone ? 0.1 : 0.55,
        clearcoatRoughness: 0.35,
        sheen: isSkin ? 0.6 : 0.2,
        sheenColor: new Color("#ffd9c7"),
        transparent: true,
        opacity: isSkin ? 0.13 : sev ? 1 : hot.size ? 0.42 : 0.92,
        depthWrite: !isSkin,
        side: isSkin ? DoubleSide : undefined,
        emissive: new Color(sev ? SEV[sev] : "#000000"),
        emissiveIntensity: sev ? 0.6 : 0,
      });
      obj.material = mat;
      obj.renderOrder = isSkin ? 2 : 1;
      obj.userData.organ = organ ?? null;
      if (sev) pulse.current.push({ mat, sev });
    });
  }, [root, hot]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    for (const p of pulse.current)
      setGlow(
        p.mat,
        (p.sev === "severe" ? 0.55 : 0.35) +
          Math.sin(t * (p.sev === "severe" ? 5 : 3)) * 0.3,
      );
  });

  return (
    <primitive
      object={root}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        onPick((e.object.userData.organ as Organ | null) ?? null);
      }}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        if (e.object.userData.organ) document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => (document.body.style.cursor = "")}
    />
  );
}

function Turntable({
  children,
  paused,
}: {
  children: React.ReactNode;
  paused: boolean;
}) {
  const ref = useRef<Group>(null);
  useFrame((_, dt) => {
    if (ref.current && !paused) ref.current.rotation.y += dt * 0.25;
  });
  return <group ref={ref}>{children}</group>;
}

export default function Anatomy3D({
  sex,
  hot,
  active,
  loadingLabel,
  onPick,
}: {
  sex: Sex;
  hot: Map<Organ, Severity>;
  active: boolean;
  loadingLabel: string;
  onPick: (o: Organ | null) => void;
}) {
  const [dragging, setDragging] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const markLoaded = useCallback(() => setLoaded(true), []);
  return (
    <>
      {!loaded && (
        <span className="mono absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-black/60 px-3 py-1.5 text-xs text-white">
          {loadingLabel}
        </span>
      )}
      <Canvas
        dpr={[1, 1.5]}
        frameloop={active ? "always" : "never"}
        camera={{ position: [0, 0.75, 3.3], fov: 30 }}
        gl={{ antialias: true, alpha: true }}
      >
        <ambientLight intensity={0.55} />
        <directionalLight position={[2, 3, 3]} intensity={1.4} />
        <directionalLight
          position={[-3, 1, -2]}
          intensity={0.6}
          color="#c4b5fd"
        />
        <Environment resolution={128} frames={1}>
          <Lightformer
            form="rect"
            intensity={2.5}
            position={[0, 4, 3]}
            scale={[6, 2, 1]}
          />
          <Lightformer
            form="rect"
            intensity={1.2}
            position={[-4, 1, 0]}
            rotation-y={Math.PI / 2}
            scale={[4, 2, 1]}
            color="#ffe4d6"
          />
          <Lightformer
            form="rect"
            intensity={1.2}
            position={[4, 1, 0]}
            rotation-y={-Math.PI / 2}
            scale={[4, 2, 1]}
            color="#c7d2fe"
          />
        </Environment>
        <Suspense fallback={null}>
          <Turntable paused={dragging}>
            <group position={[0, -0.2, 0]}>
              <Body
                key={sex}
                sex={sex}
                hot={hot}
                onPick={onPick}
                onLoaded={markLoaded}
              />
              <Modesty sex={sex} />
            </group>
          </Turntable>
        </Suspense>
        <OrbitControls
          target={[0, 0.66, 0]}
          enablePan={false}
          enableZoom={false}
          minDistance={0.9}
          maxDistance={4}
          onStart={() => setDragging(true)}
          onEnd={() => setDragging(false)}
        />
      </Canvas>
    </>
  );
}
