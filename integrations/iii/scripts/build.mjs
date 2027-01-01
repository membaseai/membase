/** Builds the archive the iii registry takes: one file with the worker and the SDK in it, its manifest and its page. */
import { execFileSync } from "node:child_process";
import { cp, mkdir, readFile, rm } from "node:fs/promises";
import { build } from "esbuild";

const version = JSON.parse(await readFile("node_modules/iii-sdk/package.json", "utf8")).version;
/** The SDK reads its version from its own package.json, which is not in the bundle. */
const sdkVersion = {
  name: "sdk-version",
  setup(builder) {
    builder.onLoad({ filter: /iii-sdk[\\/]dist[\\/]index\.mjs$/ }, async ({ path }) => {
      const source = await readFile(path, "utf8");
      const lookup = 'createRequire(import.meta.url)("../package.json")';
      if (!source.includes(lookup)) throw new Error("iii-sdk reads its version another way now; update this script");
      return { contents: source.replace(lookup, JSON.stringify({ version })), loader: "js" };
    });
  },
};

await rm("build", { recursive: true, force: true });
await mkdir("build");
await build({
  entryPoints: ["src/index.mjs"],
  outfile: "build/dist/index.mjs",
  bundle: true,
  platform: "node",
  target: "node22",
  format: "esm",
  legalComments: "none",
  banner: { js: 'import{createRequire as __cr}from"node:module";const require=__cr(import.meta.url);' },
  plugins: [sdkVersion],
});
for (const file of ["iii.worker.yaml", "package.json", "README.md", "LICENSE"]) await cp(file, `build/${file}`);
// COPYFILE_DISABLE: no macOS ._ files in the archive.
execFileSync("tar", ["-czf", "membase.tar.gz", "-C", "build", "."], { env: { ...process.env, COPYFILE_DISABLE: "1" } });
