/**
 * Builds the anatomy models from open-anatomy-3d
 * (BodyParts3D © DBCLS, CC BY 4.0; modified by open-anatomy-3d, CC BY 4.0).
 *
 *  - public/models/anatomy.glb: a gender-neutral "mannequin" figure for the Lab:
 *    muscles, skeleton, organs and vessels. There is no skin and no reproductive
 *    or perineal structure, so there is nothing to hide and one figure serves everyone.
 *    The intercostals are dropped too (hidden under the ribs, but 150k vertices).
 *  - public/models/heart.glb: the heart and coronary arteries at full detail,
 *    centred, for the home page.
 *
 * After simplification every mesh is welded by position and Taubin-smoothed
 * (a shrink-free Laplacian), then given smooth normals, so surfaces read as
 * sleek tissue instead of lumpy facets.
 *
 * Usage: node scripts/build-anatomy.mjs <anatomy-male.glb> <catalog.json>
 */
import { readFile } from "node:fs/promises";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { center, dedup, dequantize, meshopt, prune, simplify, weld } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";

const [src, catalogPath] = process.argv.slice(2);
const DROP = new Set(["reproductive", "prostate", "breast_l", "breast_r", "uterus", "ovary_l", "ovary_r", "vagina", "fallopian_tubes", "pelvic_floor", "intercostals_l", "intercostals_r"]);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const catalog = JSON.parse(await readFile(catalogPath, "utf8"));
const system = new Map(catalog.map((c) => [c.key, c.system]));

/** Taubin smoothing (λ|μ) over position-welded vertices, then area-weighted smooth normals. */
function smoothPrimitive(prim, doc, iterations) {
  const posA = prim.getAttribute("POSITION");
  const idxA = prim.getIndices();
  if (!posA || !idxA) return;
  const pos = posA.getArray();
  const idx = idxA.getArray();
  const n = pos.length / 3;
  // Weld by quantised position so seams between split vertices smooth together.
  const key = new Map();
  const uid = new Uint32Array(n);
  let u = 0;
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(pos[3 * i] * 1e5)},${Math.round(pos[3 * i + 1] * 1e5)},${Math.round(pos[3 * i + 2] * 1e5)}`;
    let id = key.get(k);
    if (id === undefined) key.set(k, (id = u++));
    uid[i] = id;
  }
  const P = new Float64Array(u * 3);
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) P[3 * uid[i] + c] = pos[3 * i + c];
  // Neighbour lists (CSR).
  const deg = new Uint32Array(u);
  const edges = [];
  for (let t = 0; t < idx.length; t += 3) {
    const a = uid[idx[t]], b = uid[idx[t + 1]], c = uid[idx[t + 2]];
    edges.push(a, b, b, c, c, a);
  }
  for (let e = 0; e < edges.length; e += 2) { deg[edges[e]]++; deg[edges[e + 1]]++; }
  const start = new Uint32Array(u + 1);
  for (let i = 0; i < u; i++) start[i + 1] = start[i] + deg[i];
  const nb = new Uint32Array(start[u]);
  const fill = start.slice(0, u);
  for (let e = 0; e < edges.length; e += 2) {
    const a = edges[e], b = edges[e + 1];
    nb[fill[a]++] = b; nb[fill[b]++] = a;
  }
  const D = new Float64Array(u * 3);
  const step = (f) => {
    for (let i = 0; i < u; i++) {
      const s = start[i], e = start[i + 1];
      if (e === s) { D[3 * i] = D[3 * i + 1] = D[3 * i + 2] = 0; continue; }
      let x = 0, y = 0, z = 0;
      for (let j = s; j < e; j++) { const v = nb[j]; x += P[3 * v]; y += P[3 * v + 1]; z += P[3 * v + 2]; }
      const k = e - s;
      D[3 * i] = x / k - P[3 * i]; D[3 * i + 1] = y / k - P[3 * i + 1]; D[3 * i + 2] = z / k - P[3 * i + 2];
    }
    for (let i = 0; i < u * 3; i++) P[i] += f * D[i];
  };
  for (let it = 0; it < iterations; it++) { step(0.5); step(-0.53); }
  // Smooth normals per welded vertex.
  const N = new Float64Array(u * 3);
  for (let t = 0; t < idx.length; t += 3) {
    const a = uid[idx[t]], b = uid[idx[t + 1]], c = uid[idx[t + 2]];
    const ux = P[3 * b] - P[3 * a], uy = P[3 * b + 1] - P[3 * a + 1], uz = P[3 * b + 2] - P[3 * a + 2];
    const vx = P[3 * c] - P[3 * a], vy = P[3 * c + 1] - P[3 * a + 1], vz = P[3 * c + 2] - P[3 * a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const v of [a, b, c]) { N[3 * v] += nx; N[3 * v + 1] += ny; N[3 * v + 2] += nz; }
  }
  const outP = new Float32Array(n * 3);
  const outN = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const v = uid[i];
    const l = Math.hypot(N[3 * v], N[3 * v + 1], N[3 * v + 2]) || 1;
    for (let c = 0; c < 3; c++) { outP[3 * i + c] = P[3 * v + c]; outN[3 * i + c] = N[3 * v + c] / l; }
  }
  posA.setArray(outP);
  let norm = prim.getAttribute("NORMAL");
  if (!norm) { norm = doc.createAccessor().setType("VEC3").setBuffer(posA.getBuffer()); prim.setAttribute("NORMAL", norm); }
  norm.setArray(outN);
}

function smoothAll(doc, itersFor) {
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const k = itersFor(node.getName(), system.get(node.getName()));
    if (k > 0) for (const prim of mesh.listPrimitives()) smoothPrimitive(prim, doc, k);
  }
}

async function build(out, keep, ratio, error, itersFor, post = async () => {}) {
  const doc = await io.read(src);
  for (const node of doc.getRoot().listNodes()) {
    if (node.getMesh() && !keep(node.getName(), system.get(node.getName()))) node.dispose();
  }
  await doc.transform(dequantize(), prune(), dedup(), weld());
  await post(doc);
  await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio, error }), prune());
  smoothAll(doc, itersFor);
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: "high" }));
  await io.write(out, doc);
  console.log(`${out}: ${doc.getRoot().listMeshes().length} meshes`);
}

/** Keep only the triangles of the great vessels that sit around the heart (the arch and trunk stubs). */
function trimToHeart(doc) {
  const nodes = doc.getRoot().listNodes().filter((n) => n.getMesh());
  // Nodes carry their own translation and scale: compare in world space.
  const world = (m, a, i) => [0, 1, 2].map((r) => m[r] * a[i] + m[4 + r] * a[i + 1] + m[8 + r] * a[i + 2] + m[12 + r]);
  const heart = nodes.find((n) => n.getName() === "heart");
  const hm = heart.getWorldMatrix();
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const prim of heart.getMesh().listPrimitives()) {
    const a = prim.getAttribute("POSITION").getArray();
    for (let i = 0; i < a.length; i += 3) { const w = world(hm, a, i); for (let c = 0; c < 3; c++) { min[c] = Math.min(min[c], w[c]); max[c] = Math.max(max[c], w[c]); } }
  }
  const sz = max.map((v, c) => v - min[c]);
  const lo = [min[0] - sz[0] * 0.08, min[1] + sz[1] * 0.25, min[2] - sz[2] * 0.08];
  const hi = [max[0] + sz[0] * 0.08, max[1] + sz[1] * 0.42, max[2] + sz[2] * 0.08];
  for (const n of nodes) {
    if (n.getName() === "heart" || n.getName() === "coronary_arteries") continue;
    const nm = n.getWorldMatrix();
    for (const prim of n.getMesh().listPrimitives()) {
      const raw = prim.getAttribute("POSITION").getArray();
      const p = new Float64Array(raw.length);
      for (let i = 0; i < raw.length; i += 3) p.set(world(nm, raw, i), i);
      const ix = prim.getIndices();
      const src = ix.getArray();
      const kept = [];
      for (let t = 0; t < src.length; t += 3) {
        let inside = true;
        for (let c = 0; c < 3 && inside; c++) {
          const m = (p[3 * src[t] + c] + p[3 * src[t + 1] + c] + p[3 * src[t + 2] + c]) / 3;
          if (m < lo[c] || m > hi[c]) inside = false;
        }
        if (inside) kept.push(src[t], src[t + 1], src[t + 2]);
      }
      ix.setArray(new Uint32Array(kept));
    }
  }
}

const BODY = new Set(["muscles", "skeleton", "organs", "vessels"]);
const ITERS = { muscles: 6, organs: 4, vessels: 1, skeleton: 2 };
await build("public/models/anatomy.glb", (n, s) => !!s && BODY.has(s) && !DROP.has(n), 0.16, 0.006, (n, s) => ITERS[s] ?? 0);
const HEART = new Set(["heart", "coronary_arteries", "aorta", "pulmonary_vessels", "vena_cava_superior"]);
await build("public/models/heart.glb", (n) => HEART.has(n), 1, 0.0001, (n) => (n === "heart" ? 8 : 3), async (doc) => {
  trimToHeart(doc);
  await doc.transform(prune(), center({ pivot: "center" }));
});
