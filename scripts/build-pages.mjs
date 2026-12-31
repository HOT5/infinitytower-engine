import { copyFile, mkdir, writeFile } from "node:fs/promises";
import { build } from "esbuild";

const output = "dist/pages";
await mkdir(`${output}/play`, { recursive: true });
await Promise.all([
  copyFile("site/index.html", `${output}/index.html`),
  ...["index.html", "game.css"].map(name => copyFile(`site/play/${name}`, `${output}/play/${name}`)),
  writeFile(`${output}/.nojekyll`, ""),
  build({
    entryPoints: ["src/ui/outpost.ts"], outfile: `${output}/play/game.js`,
    bundle: true, minify: true, legalComments: "linked", format: "esm", target: "es2022",
    define: { "process.env.NODE_ENV": '"production"' }
  })
]);
