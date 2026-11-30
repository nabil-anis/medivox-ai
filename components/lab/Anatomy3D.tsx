"use client";
/* eslint-disable react-hooks/immutability -- three.js materials and DOM label positions are updated every frame outside React, by design. */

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
  Box3,
  type BufferGeometry,
  Color,
  DoubleSide,
  MathUtils,
  Mesh,
  MeshPhysicalMaterial,
  Vector3,
  type Group,
  type Object3D,
} from "three";
import type { Organ, Severity } from "@/lib/pharm/engine";

/**
 * A gender-neutral anatomical "mannequin" (BodyParts3D © DBCLS, CC BY 4.0, via
 * open-anatomy-3d, CC BY 4.0; built by scripts/build-anatomy.mjs). Muscles,
 * skeleton, organs and vessels; no skin and no reproductive structures.
 * The muscle layer fades away to reveal the organs, and organs at risk glow,
 * pulse and carry a pinned label.
 */

export type Layer = "muscles" | "organs";
export type Pin = { organ: Organ; sev: Severity; text: string };

const URL = "/models/anatomy.glb";

/** Which anatomical structures make up each organ group the engine reports. The first one anchors the label. */
const GROUPS: Record<Organ, string[]> = {
  brain: ["brain", "cerebellum", "brainstem", "pituitary"],
  eyes: ["eye_l", "eye_r"],
  heart: ["heart", "coronary_arteries"],
  lungs: ["lung_r", "lung_l", "bronchi", "trachea", "pulmonary_vessels"],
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
  bladder: ["bladder"],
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

const BONE =
  /^(skull|mandible|spine|sternum|ribs|clavicle|scapula|humerus|forearm_bones|radius|ulna|hand_bones|hand$|pelvis|femur|patella|tibia|fibula|lower_leg|foot_bones|foot$|teeth|hyoid)/;
const MUSCLE =
  /muscle|calf|deltoid|gluteal|hamstrings|iliopsoas|adductors|quadriceps|rotator_cuff|trapezius|diaphragm/;

/** Natural tissue colours. */
function baseColour(name: string): string {
  if (MUSCLE.test(name)) return "#a8382a";
  if (BONE.test(name)) return "#efe6d6";
  if (/^veins|vena_cava/.test(name)) return "#3a5aa0";
  if (/^arteries|aorta|carotid|coronary|pulmonary/.test(name)) return "#c62c2c";
  if (/^lung|bronchi|trachea/.test(name)) return "#e8a7a2";
  if (name === "liver") return "#7d2a22";
  if (name === "gallbladder") return "#5f7d3a";
  if (/^kidney|adrenal|ureter/.test(name)) return "#8c3a32";
  if (name === "heart") return "#a8282a";
  if (/^brain|cerebellum|brainstem|pituitary/.test(name)) return "#ecc0b6";
  if (/^eye/.test(name)) return "#f2efe9";
  if (
    /stomach|esophagus|intestine|colon|appendix|pharynx|tongue|salivary/.test(
      name,
    )
  )
    return "#da9483";
  if (/pancreas/.test(name)) return "#e3b07a";
  if (/spleen/.test(name)) return "#6e2a3a";
  if (/bladder/.test(name)) return "#d6a08c";
  return "#d9a08f";
}

/**
 * Muscle fibres, drawn procedurally: a noise field stretched hard along each
 * muscle's long axis darkens thin grooves and bends the normal with them, so
 * the surface reads as bundles of fibres rather than smooth clay. Tendon-like
 * ends fade toward a pale sheath. No textures to download.
 */
function addFibres(
  mat: MeshPhysicalMaterial,
  geo: BufferGeometry,
  scale: number,
) {
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const size = bb.getSize(new Vector3());
  const axis =
    size.y >= size.x && size.y >= size.z
      ? new Vector3(0, 1, 0)
      : size.x >= size.z
        ? new Vector3(1, 0, 0)
        : new Vector3(0, 0, 1);
  const a2 =
    Math.abs(axis.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0);
  const u = new Vector3().crossVectors(axis, a2).normalize();
  const v = new Vector3().crossVectors(axis, u).normalize();
  const lo = bb.min.dot(axis);
  const len = Math.max(1e-4, bb.max.dot(axis) - lo);
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.fA = { value: axis };
    sh.uniforms.fU = { value: u };
    sh.uniforms.fV = { value: v };
    sh.uniforms.fRange = { value: new Vector3(lo, len, scale) };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vObj;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvObj = position;",
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vObj;
uniform vec3 fA; uniform vec3 fU; uniform vec3 fV; uniform vec3 fRange;
float fh; float ft;
float hash3(vec3 p){ return fract(sin(dot(mod(p, 289.0), vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float vnoise(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z); }
vec3 fibreBump(vec3 sp, vec3 sn, float h, float k){
  vec3 sx = dFdx(sp); vec3 sy = dFdy(sp); vec3 r1 = cross(sy, sn); vec3 r2 = cross(sn, sx);
  float det = dot(sx, r1); vec2 dh = vec2(dFdx(h), dFdy(h)) * k;
  vec3 g = sign(det) * (dh.x * r1 + dh.y * r2); return normalize(abs(det) * sn - g); }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
// Frequencies in world units (fRange.z = this mesh's world scale): fibres ~1 cm apart, long streaks.
vec3 q = vec3(dot(vObj, fA) * 3.0, dot(vObj, fU) * 70.0, dot(vObj, fV) * 70.0) * fRange.z;
float fade = 1.0 - smoothstep(0.25, 0.6, length(fwidth(q.yz)));
fh = mix(0.55, vnoise(q) * 0.62 + vnoise(q * vec3(1.0, 2.3, 2.3) + 7.3) * 0.38, fade);
ft = clamp((dot(vObj, fA) - fRange.x) / fRange.y, 0.0, 1.0);
float tendon = 1.0 - smoothstep(0.0, 0.07, min(ft, 1.0 - ft));
diffuseColor.rgb *= mix(0.8, 1.07, fh);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.8, 0.74), tendon * 0.75);`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
normal = fibreBump(-vViewPosition, normal, fh, 0.35);`,
      );
  };
  mat.customProgramCacheKey = () => "fibres";
}

const SEV: Record<Severity, string> = {
  severe: "#ff3b4a",
  moderate: "#ffb020",
  mild: "#a78bfa",
};

type Mats = {
  muscles: MeshPhysicalMaterial[];
  organs: { mat: MeshPhysicalMaterial; base: number }[];
  pulse: { mat: MeshPhysicalMaterial; sev: Severity }[];
};

function Body({
  hot,
  layer,
  onPick,
  onLoaded,
  anchors,
  rootRef,
}: {
  hot: Map<Organ, Severity>;
  layer: Layer;
  onPick: (o: Organ | null) => void;
  onLoaded: () => void;
  anchors: React.RefObject<Map<Organ, Vector3>>;
  rootRef: React.RefObject<Object3D | null>;
}) {
  const { scene } = useGLTF(URL, false, true);
  const root = useMemo(() => scene.clone(true), [scene]);
  const mats = useRef<Mats>({ muscles: [], organs: [], pulse: [] });
  const fade = useRef(layer === "organs" ? 1 : 0);
  useEffect(() => onLoaded(), [onLoaded]);

  useEffect(() => {
    rootRef.current = root;
    const organOf = new Map<string, Organ>();
    (Object.keys(GROUPS) as Organ[]).forEach((o) =>
      GROUPS[o].forEach((n) => organOf.set(n, o)),
    );
    const m: Mats = { muscles: [], organs: [], pulse: [] };
    const found = new Map<Organ, Vector3>();
    root.updateMatrixWorld(true);
    const box = new Box3();
    root.traverse((obj: Object3D) => {
      if (!(obj instanceof Mesh)) return;
      const name = obj.name || obj.parent?.name || "";
      const organ = organOf.get(name);
      const sev = organ ? hot.get(organ) : undefined;
      const isMuscle = MUSCLE.test(name);
      const isBone = BONE.test(name);
      const mat = new MeshPhysicalMaterial({
        color: new Color(baseColour(name)),
        roughness: isMuscle ? 0.4 : isBone ? 0.55 : 0.32,
        clearcoat: isMuscle ? 0.55 : isBone ? 0.15 : 0.6,
        clearcoatRoughness: isMuscle ? 0.22 : 0.3,
        sheen: isMuscle ? 0.6 : 0.2,
        sheenColor: new Color(isMuscle ? "#ff8f78" : "#ffd9c7"),
        transparent: true,
        opacity: 1,
        side: isMuscle ? DoubleSide : undefined,
        emissive: new Color(sev ? SEV[sev] : "#000000"),
        emissiveIntensity: sev ? 0.6 : 0,
      });
      if (isMuscle)
        addFibres(mat, obj.geometry, obj.getWorldScale(new Vector3()).x);
      obj.material = mat;
      obj.renderOrder = isMuscle ? 2 : 1;
      obj.userData.organ = organ ?? null;
      // Clicks go through muscles and bone to the organs underneath.
      if (isMuscle || isBone) obj.raycast = () => {};
      if (isMuscle) m.muscles.push(mat);
      else m.organs.push({ mat, base: sev ? 1 : hot.size ? 0.55 : 1 });
      if (sev) m.pulse.push({ mat, sev });
      if (organ && GROUPS[organ][0] === name) {
        box.setFromObject(obj);
        found.set(organ, root.worldToLocal(box.getCenter(new Vector3())));
      }
    });
    mats.current = m;
    anchors.current = found;
  }, [root, hot, anchors, rootRef]);

  useFrame(({ clock }, dt) => {
    // Smoothly cross-fade between the muscle and organ layers.
    const target = layer === "organs" ? 1 : 0;
    fade.current = MathUtils.damp(fade.current, target, 5, dt);
    const f = fade.current;
    for (const mat of mats.current.muscles) {
      mat.opacity = 1 - f * 0.9;
      mat.depthWrite = f < 0.05;
    }
    for (const o of mats.current.organs)
      o.mat.opacity = MathUtils.lerp(1, o.base, f);
    const t = clock.getElapsedTime();
    for (const p of mats.current.pulse)
      p.mat.emissiveIntensity =
        (p.sev === "severe" ? 0.55 : 0.35) +
        Math.sin(t * (p.sev === "severe" ? 5 : 3)) * 0.3;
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

/** Moves the DOM pins so they stay on their organ while the body turns. */
function PinTracker({
  pins,
  els,
  anchors,
  rootRef,
}: {
  pins: Pin[];
  els: React.RefObject<Map<Organ, HTMLDivElement>>;
  anchors: React.RefObject<Map<Organ, Vector3>>;
  rootRef: React.RefObject<Object3D | null>;
}) {
  const v = useMemo(() => new Vector3(), []);
  const axis = useMemo(() => new Vector3(), []);
  useFrame(({ camera, size }) => {
    const root = rootRef.current;
    if (!root) return;
    for (const p of pins) {
      const el = els.current.get(p.organ);
      const a = anchors.current.get(p.organ);
      if (!el || !a) continue;
      v.copy(a);
      root.localToWorld(v);
      // Behind the body's axis → dim the pin.
      axis.set(0, v.y, 0);
      root.parent?.localToWorld(axis);
      const behind =
        v.distanceTo(camera.position) > axis.distanceTo(camera.position) + 0.06;
      v.project(camera);
      const x = ((v.x + 1) / 2) * size.width;
      const y = ((1 - v.y) / 2) * size.height;
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      el.style.opacity = behind ? "0.35" : "1";
      el.dataset.side = x > size.width / 2 ? "end" : "start";
    }
  });
  return null;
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
    if (ref.current && !paused) ref.current.rotation.y += dt * 0.22;
  });
  return <group ref={ref}>{children}</group>;
}

export default function Anatomy3D({
  hot,
  layer,
  pins,
  active,
  loadingLabel,
  onPick,
}: {
  hot: Map<Organ, Severity>;
  layer: Layer;
  pins: Pin[];
  active: boolean;
  loadingLabel: string;
  onPick: (o: Organ | null) => void;
}) {
  const [dragging, setDragging] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const markLoaded = useCallback(() => setLoaded(true), []);
  const anchors = useRef(new Map<Organ, Vector3>());
  const rootRef = useRef<Object3D | null>(null);
  const els = useRef(new Map<Organ, HTMLDivElement>());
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
        camera={{ position: [0, 0.8, 3.4], fov: 30 }}
        gl={{ antialias: true, alpha: true }}
      >
        <ambientLight intensity={0.5} />
        <directionalLight position={[2, 3, 3]} intensity={1.6} />
        <directionalLight
          position={[-3, 1, -2]}
          intensity={0.9}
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
            intensity={1.4}
            position={[-4, 1, 0]}
            rotation-y={Math.PI / 2}
            scale={[4, 2, 1]}
            color="#ffe4d6"
          />
          <Lightformer
            form="rect"
            intensity={1.4}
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
                hot={hot}
                layer={layer}
                onPick={onPick}
                onLoaded={markLoaded}
                anchors={anchors}
                rootRef={rootRef}
              />
            </group>
          </Turntable>
          <PinTracker
            pins={pins}
            els={els}
            anchors={anchors}
            rootRef={rootRef}
          />
        </Suspense>
        <OrbitControls
          target={[0, 0.68, 0]}
          enablePan={false}
          enableZoom={false}
          onStart={() => setDragging(true)}
          onEnd={() => setDragging(false)}
        />
      </Canvas>
      {/* Pins: a dot on the organ and a frosted label beside it. */}
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden"
        aria-hidden="true"
      >
        {loaded &&
          pins.map((p) => (
            <div
              key={p.organ}
              ref={(el) => {
                if (el) els.current.set(p.organ, el);
                else els.current.delete(p.organ);
              }}
              className="anat-pin group absolute left-0 top-0 transition-opacity duration-300"
              data-side="end"
            >
              <span className="absolute -left-2.5 -top-2.5 h-5 w-5 rounded-full border-2 border-white/90 bg-white/25 shadow-[0_0_0_6px_rgb(255_255_255/0.12)]" />
              <span className="anat-pin-label absolute top-0 flex -translate-y-1/2 items-center gap-2 whitespace-nowrap rounded-full border border-white/20 bg-[rgb(20_20_30/0.78)] px-3 py-1.5 text-xs font-semibold text-white shadow-lg">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ background: SEV[p.sev] }}
                />
                {p.text}
              </span>
            </div>
          ))}
      </div>
    </>
  );
}
