/**
 * Builds public/models/anatomy.glb from the open-anatomy-3d male model
 * (BodyParts3D © DBCLS, CC BY 4.0; modified by open-anatomy-3d, CC BY 4.0).
 * Keeps skin, skeleton, organs and vessels; drops muscles, joints and nerves;
 * simplifies geometry; re-compresses with meshopt (decoded in the browser by three.js).
 *
 * Usage: node scripts/build-anatomy.mjs <path-to-anatomy-male.glb> <path-to-catalog.json>
 */
import { readFile } from "node:fs/promises";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, meshopt, prune, simplify, weld } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";

const [src, catalogPath] = process.argv.slice(2);
const KEEP = new Set(["skin", "skeleton", "organs", "vessels"]);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const catalog = JSON.parse(await readFile(catalogPath, "utf8"));
const system = new Map(catalog.map((c) => [c.key, c.system]));

const doc = await io.read(src);
let removed = 0;
for (const node of doc.getRoot().listNodes()) {
  const sys = system.get(node.getName());
  if (node.getMesh() && sys && !KEEP.has(sys)) {
    node.dispose();
    removed++;
  }
}
await doc.transform(prune(), dedup(), weld());
// Simplify everything while keeping silhouettes (error is in metres on a 1.7 m body).
await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: 0.28, error: 0.0012 }), prune(), meshopt({ encoder: MeshoptEncoder, level: "high" }));
await io.write("public/models/anatomy.glb", doc);
console.log(`removed ${removed} nodes (muscles, joints, nerves); kept ${doc.getRoot().listMeshes().length} meshes`);
