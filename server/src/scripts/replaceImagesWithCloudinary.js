import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../../../');

const mapRaw = JSON.parse(
  fs.readFileSync(path.join(__dirname, '../data/cloudinaryMap.json'), 'utf8')
);

// Add aliases for legacy or alternate file names
const map = {
  ...mapRaw,
  '/images/branding/Angular CRC Railroad Badge Logo.png': mapRaw['/images/branding/crc-badge.webp'] || mapRaw['/images/branding/crc-badge.png'],
  '/images/branding/Coast Road Capital Railroad Logo.png': mapRaw['/images/branding/crc-logo-white.webp'] || mapRaw['/images/branding/crc-logo-white.png'],
  '/images/equipment/Boxcar.jpg': mapRaw['/images/equipment/category-boxcars.webp'] || mapRaw['/images/equipment/category-boxcars.jpg'],
  '/images/equipment/Covered Hopper.jpg': mapRaw['/images/equipment/category-covered-hoppers.webp'] || mapRaw['/images/equipment/category-covered-hoppers.jpg'],
  '/images/equipment/Gondola Car.jpg': mapRaw['/images/equipment/category-gondolas.webp'] || mapRaw['/images/equipment/category-gondolas.jpg'],
  '/images/equipment/Tanker Car.jpg': mapRaw['/images/equipment/category-tank-cars.webp'] || mapRaw['/images/equipment/category-tank-cars.jpg'],
  '/images/services/Site Selection - Transloading.jpg': mapRaw['/images/services/transloading-site.webp'] || mapRaw['/images/services/transloading-site.jpg'],
  '/images/services/Track Construction.jpg': mapRaw['/images/services/track-construction-1.webp'] || mapRaw['/images/services/track-construction-1.jpg'],
};

// Sort keys by length descending to avoid partial prefix replacements
const sortedKeys = Object.keys(map).sort((a, b) => b.length - a.length);

function walk(dir, fileList = []) {
  const items = fs.readdirSync(dir);
  for (const item of items) {
    const full = path.join(dir, item);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      if (!full.includes('node_modules') && !full.includes('.git') && !full.includes('dist') && !full.includes('.system_generated')) {
        walk(full, fileList);
      }
    } else {
      if (['.ts', '.tsx', '.js', '.jsx'].includes(path.extname(item))) {
        fileList.push(full);
      }
    }
  }
  return fileList;
}

const targetFiles = [
  ...walk(path.join(ROOT_DIR, 'client/src')),
  ...walk(path.join(ROOT_DIR, 'server/src')),
];

let totalReplaced = 0;
let modifiedFiles = 0;

for (const filePath of targetFiles) {
  // Do not rewrite the upload or replace scripts themselves
  if (filePath.includes('uploadAllImagesToCloudinary.js') || filePath.includes('replaceImagesWithCloudinary.js')) {
    continue;
  }

  let content = fs.readFileSync(filePath, 'utf8');
  let fileReplacements = 0;

  for (const key of sortedKeys) {
    if (content.includes(key)) {
      const cloudinaryUrl = map[key];
      // Replace all occurrences of key with cloudinaryUrl
      const regex = new RegExp(key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
      content = content.replace(regex, cloudinaryUrl);
      fileReplacements++;
      totalReplaced++;
    }
  }

  if (fileReplacements > 0) {
    fs.writeFileSync(filePath, content, 'utf8');
    modifiedFiles++;
    console.log(`Updated ${path.relative(ROOT_DIR, filePath)} (${fileReplacements} replacements)`);
  }
}

console.log(`\nReplacement complete! Replaced ${totalReplaced} image paths across ${modifiedFiles} source files.`);

