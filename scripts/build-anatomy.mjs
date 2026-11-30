// Removed: reproductive and perineal structures (none are needed, and the figure stays gender-neutral) and the intercostals (hidden under the ribs, but 150k vertices).
/**
 * Builds the Lab's anatomy models from open-anatomy-3d
 * (BodyParts3D © DBCLS, CC BY 4.0; modified by open-anatomy-3d, CC BY 4.0).
 *
 *  - public/models/anatomy.glb: a gender-neutral "mannequin" figure: muscles,
 *    skeleton, organs and vessels. There is no skin and no reproductive or
 *    perineal structure, so there is nothing to hide and one figure serves everyone.
 *  - public/models/heart.glb: the heart and coronary arteries at high detail,
 *    centred and scaled to 1 unit, for the home page.
 *
 * Usage: node scripts/build-anatomy.mjs <anatomy-male.glb> <catalog.json>
 */
import { readFile } from "node:fs/promises";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { center, dedup, meshopt, prune, simplify, weld } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";

const [src, catalogPath] = process.argv.slice(2);
const DROP = new Set(["reproductive", "prostate", "breast_l", "breast_r", "uterus", "ovary_l", "ovary_r", "vagina", "fallopian_tubes", "pelvic_floor", "intercostals_l", "intercostals_r"]);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const catalog = JSON.parse(await readFile(catalogPath, "utf8"));
const system = new Map(catalog.map((c) => [c.key, c.system]));

async function build(out, keep, ratio, error, post = async () => {}) {
  const doc = await io.read(src);
  for (const node of doc.getRoot().listNodes()) {
    if (node.getMesh() && !keep(node.getName(), system.get(node.getName()))) node.dispose();
  }
  await doc.transform(prune(), dedup(), weld());
  await post(doc);
  await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio, error }), prune(), meshopt({ encoder: MeshoptEncoder, level: "high" }));
  await io.write(out, doc);
  console.log(`${out}: ${doc.getRoot().listMeshes().length} meshes`);
}

const BODY = new Set(["muscles", "skeleton", "organs", "vessels"]);
await build("public/models/anatomy.glb", (n, s) => !!s && BODY.has(s) && !DROP.has(n), 0.12, 0.008);
await build("public/models/heart.glb", (n) => n === "heart" || n === "coronary_arteries", 1, 0.0001, async (doc) => {
  await doc.transform(center({ pivot: "center" }));
});
