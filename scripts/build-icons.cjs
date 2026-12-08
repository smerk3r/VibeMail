const fs = require('node:fs/promises');
const path = require('node:path');
const sharp = require('sharp');
const pngToIco = require('png-to-ico');

async function main() {
  const root = path.resolve(__dirname, '..');
  const assets = path.join(root, 'assets');
  const svg = path.join(assets, 'vibemail-icon.svg');
  const png = path.join(assets, 'vibemail-icon.png');
  const ico = path.join(assets, 'vibemail-icon.ico');
  const pngBuffer = await sharp(svg).resize(512, 512).png().toBuffer();
  await fs.writeFile(png, pngBuffer);
  await fs.writeFile(ico, await pngToIco(pngBuffer));
  console.log('Generated VibeMail PNG and Windows ICO icons.');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
