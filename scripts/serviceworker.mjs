import { readdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
const files = [];
async function walk(dir) {
  for (const file of await readdir(dir, { withFileTypes: true })) {
    const path = `${dir}/${file.name}`;
    if (file.isDirectory()) await walk(path);
    else if (!path.endsWith("/sw.js")) files.push(path);
  }
}
await walk("dist");
const urls = files.map((file) => "/TAX-PLAN/" + file.slice("dist/".length));
urls.push("/TAX-PLAN/");
const hash = createHash("sha256");
for (const file of files) hash.update(await readFile(file));
const version = hash.digest("hex").slice(0, 12);
let sw = await readFile("public/sw.js", "utf8");
sw = sw
  .replace(/(["'])tax-plan-shell-v1\1/, `"tax-plan-shell-${version}"`)
  .replace(
    /cache\.addAll\(\[[^\]]*\]\)/,
    `cache.addAll(${JSON.stringify(urls)})`,
  );
if (
  !sw.includes(`tax-plan-shell-${version}`) ||
  !sw.includes("/TAX-PLAN/assets/")
) {
  throw new Error("Service worker template replacement failed");
}
await writeFile("dist/sw.js", sw);
