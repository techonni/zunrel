import { cpSync, mkdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const pub = resolve("public");
const dist = resolve("dist");

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
cpSync(pub, dist, { recursive: true });
console.log("Built dist/ from public/");
