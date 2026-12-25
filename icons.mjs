import sharp from "sharp";
import { mkdirSync } from "node:fs";
mkdirSync("public/icon", { recursive: true });
for (const size of [16, 32, 48, 128])
  await sharp("logo.svg")
    .resize(size)
    .png()
    .toFile("public/icon/" + size + ".png");
