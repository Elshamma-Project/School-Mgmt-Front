import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const src = path.join(root, "public/brand/bee-sm-logo.webp");
const appDir = path.join(root, "app");

for (const name of ["icon.webp", "apple-icon.webp"]) {
  const p = path.join(appDir, name);
  if (fs.existsSync(p)) fs.unlinkSync(p);
}

await sharp(src)
  .resize(32, 32, {
    fit: "contain",
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  })
  .png()
  .toFile(path.join(appDir, "icon.png"));

await sharp(src)
  .resize(180, 180, {
    fit: "contain",
    background: { r: 255, g: 255, b: 255, alpha: 1 },
  })
  .png()
  .toFile(path.join(appDir, "apple-icon.png"));

await sharp(src)
  .resize(32, 32, {
    fit: "contain",
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  })
  .png()
  .toFile(path.join(root, "public/brand/bee-sm-favicon-32.png"));

console.log("Brand icons generated.");
