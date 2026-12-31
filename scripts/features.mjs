import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, posix } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const read = (path) => readFile(`${root}/${path}`, "utf8");

async function sources(path) {
  const entries = await readdir(`${root}/${path}`, { withFileTypes: true });
  const children = await Promise.all(entries.map(entry => {
    const child = posix.join(path, entry.name);
    return entry.isDirectory() ? sources(child) : [child];
  }));
  return children.flat().sort();
}

const builtins = "src/engine/next/builtins.ts";
const files = (await Promise.all(["src/engine", "src/lib"].map(sources))).flat().sort();
const entries = files.filter(path => /^src\/engine\/next\/modules\/[a-z][a-z0-9-]*\/index\.ts$/.test(path));
const hash = createHash("sha256");
for (const path of [...files.filter(path => path !== builtins), "package-lock.json", "scripts/features.mjs"]) {
  hash.update(JSON.stringify([path, (await read(path)).replaceAll("\r\n", "\n")]));
}
const imports = entries.map((path, i) => `import feature${i} from "./${posix.relative("src/engine/next", path).slice(0, -3)}";`);
const source = [
  'export { builtins, createProfile, reload, project } from "./legacy-builtins";',
  ...imports,
  "",
  `export const featureEntries = Object.freeze([${entries.map((_, i) => `feature${i}`).join(", ")}]);`,
  `export const behaviorDigest = "${hash.digest("hex")}";`,
  ""
].join("\n");
if (process.argv.includes("--check")) {
  if ((await read(builtins)).replaceAll("\r\n", "\n") !== source) {
    throw Error("Feature list or behavior digest is stale. Run npm run features.");
  }
} else {
  await writeFile(`${root}/${builtins}`, source);
}
