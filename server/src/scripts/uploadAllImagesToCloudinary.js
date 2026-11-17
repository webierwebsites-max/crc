import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { v2 as cloudinary } from 'cloudinary';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SERVER_DIR = path.resolve(__dirname, '../../');
const CLIENT_IMAGES_DIR = path.resolve(__dirname, '../../../client/public/images');

dotenv.config({ path: path.join(SERVER_DIR, '.env') });

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

function getAllFiles(dir, fileList = []) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    if (fs.statSync(fullPath).isDirectory()) {
      getAllFiles(fullPath, fileList);
    } else {
      const ext = path.extname(file).toLowerCase();
      if (['.jpg', '.jpeg', '.png', '.webp', '.svg'].includes(ext)) {
        fileList.push(fullPath);
      }
    }
  }
  return fileList;
}

async function uploadAll() {
  console.log('Scanning all files in:', CLIENT_IMAGES_DIR);
  const files = getAllFiles(CLIENT_IMAGES_DIR);
  console.log(`Found ${files.length} images to process.\n`);

  const urlMap = {};
  let count = 0;

  for (const filePath of files) {
    count++;
    // Relative path from client/public, e.g. /images/branding/crc-logo-white.webp
    const relFromPublic = filePath.replace(path.resolve(CLIENT_IMAGES_DIR, '..'), '').replace(/\\/g, '/');
    
    // Clean public_id for Cloudinary
    const baseName = path.basename(filePath, path.extname(filePath))
      .replace(/[^a-zA-Z0-9_\-]/g, '_')
      .toLowerCase();
    const subFolder = path.basename(path.dirname(filePath))
      .replace(/[^a-zA-Z0-9_\-]/g, '_')
      .toLowerCase();

    const publicId = `crc_${subFolder}_${baseName}`;

    try {
      const res = await cloudinary.uploader.upload(filePath, {
        folder: 'coastroadcapital',
        public_id: publicId,
        overwrite: true,
        resource_type: 'image',
      });

      urlMap[relFromPublic] = res.secure_url;
      console.log(`[${count}/${files.length}] Uploaded: ${relFromPublic}`);
      console.log(`  -> ${res.secure_url}`);
    } catch (err) {
      console.error(`[${count}/${files.length}] Failed to upload ${relFromPublic}:`, err.message);
    }
  }

  // Also write the mapping to a JSON file
  const mapPath = path.join(SERVER_DIR, 'src/data/cloudinaryMap.json');
  fs.writeFileSync(mapPath, JSON.stringify(urlMap, null, 2));
  console.log(`\nSuccessfully uploaded images. Mapping saved to ${mapPath}`);
}

uploadAll().catch(console.error);

