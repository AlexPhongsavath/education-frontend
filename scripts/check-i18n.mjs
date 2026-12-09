// Fails the build when a Lao translation is empty (tsc already catches missing keys).
import { readFileSync } from "node:fs";
const lo = readFileSync(new URL("../src/i18n/lo.ts", import.meta.url), "utf8");
const empty = [...lo.matchAll(/"([\w.]+)":\s*""/g)].map((m) => m[1]);
if (empty.length) {
  console.error(`Empty Lao translations: ${empty.join(", ")}`);
  process.exit(1);
}
console.log("i18n ok");
