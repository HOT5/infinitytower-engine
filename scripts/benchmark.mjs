import { build } from "esbuild";
import { mkdir, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";

await mkdir("dist/bench", { recursive: true });
const built = await build({ entryPoints: ["bench/feature-scale.ts"], bundle: true, write: false,
  platform: "node", format: "cjs", target: "node24" });
await writeFile("dist/bench/feature-scale.cjs", built.outputFiles[0].contents);
const run = spawnSync(process.execPath, ["--expose-gc", "dist/bench/feature-scale.cjs", ...process.argv.slice(2)], { stdio: "inherit" });
process.exitCode = run.status ?? 1;
