#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const OLD_THEME_PATHS = [
  "public/templates/essential",
  "public/templates/furniture",
  "public/templates/women-fashion",
  "scripts/seed-data/essential",
  "scripts/seed-data/furniture",
  "scripts/seed-data/women-fashion",
];

let removed = 0;
for (const rel of OLD_THEME_PATHS) {
  const target = path.join(process.cwd(), rel);
  if (fs.existsSync(target)) {
    fs.rmSync(target, { recursive: true, force: true });
    console.log("Deleted:", rel);
    removed++;
  }
}
console.log(`Done. Removed ${removed} old theme folder(s). Only Storify Marketplace remains.`);
