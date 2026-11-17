import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import { v2 as cloudinary } from 'cloudinary';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SERVER_DIR = path.resolve(__dirname, '../../');
const CLIENT_DIR = path.resolve(__dirname, '../../../client');

dotenv.config({ path: path.join(SERVER_DIR, '.env') });

const ATLAS_URI = process.env.MONGODB_URI;
const CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME;
const API_KEY = process.env.CLOUDINARY_API_KEY;
const API_SECRET = process.env.CLOUDINARY_API_SECRET;

cloudinary.config({
  cloud_name: CLOUD_NAME,
  api_key: API_KEY,
  api_secret: API_SECRET,
  secure: true,
});

async function main() {
  console.log('========================================================');
  console.log(' CRC CLOUD DATA & MEDIA SYNC');
  console.log(' Target Atlas DB:  ', ATLAS_URI ? ATLAS_URI.replace(/:([^:@]{3})[^:@]*@/, ':***@') : 'NONE');
  console.log(' Cloudinary Cloud: ', CLOUD_NAME);
  console.log('========================================================');

  if (!ATLAS_URI || !CLOUD_NAME || !API_KEY || !API_SECRET) {
    console.error('Missing configuration. Check server/.env');
    process.exit(1);
  }

  // 1. Upload core images to Cloudinary
  console.log('\n[1/3] Uploading media assets to Cloudinary (folder: coastroadcapital)...');

  const imagesToUpload = [
    { key: 'logo-white', relPath: 'publichttps://res.cloudinary.com/xnncprxi/image/upload/v1794922680/coastroadcapital/crc_branding_crc-logo-white.webp', title: 'CRC Logo White' },
    { key: 'logo-color', relPath: 'publichttps://res.cloudinary.com/xnncprxi/image/upload/v1794922678/coastroadcapital/crc_branding_crc-logo-color.webp', title: 'CRC Logo Color' },
    { key: 'logo-black', relPath: 'publichttps://res.cloudinary.com/xnncprxi/image/upload/v1794922676/coastroadcapital/crc_branding_crc-logo-black.webp', title: 'CRC Logo Black' },
    { key: 'badge', relPath: 'publichttps://res.cloudinary.com/xnncprxi/image/upload/v1794922674/coastroadcapital/crc_branding_crc-badge.webp', title: 'CRC Rail Badge' },
    { key: 'eq-boxcar', relPath: 'publichttps://res.cloudinary.com/xnncprxi/image/upload/v1794922684/coastroadcapital/crc_equipment_category-boxcars.webp', title: 'Boxcar Equipment' },
    { key: 'eq-covered-hopper', relPath: 'publichttps://res.cloudinary.com/xnncprxi/image/upload/v1794922689/coastroadcapital/crc_equipment_category-covered-hoppers.webp', title: 'Covered Hopper' },
    { key: 'eq-gondola', relPath: 'publichttps://res.cloudinary.com/xnncprxi/image/upload/v1794922691/coastroadcapital/crc_equipment_category-gondolas.webp', title: 'Gondola Car' },
    { key: 'eq-tank', relPath: 'publichttps://res.cloudinary.com/xnncprxi/image/upload/v1794922695/coastroadcapital/crc_equipment_category-tank-cars.webp', title: 'Tank Car' },
    { key: 'eq-open-hopper', relPath: 'publichttps://res.cloudinary.com/xnncprxi/image/upload/v1794922693/coastroadcapital/crc_equipment_category-open-top-hoppers.webp', title: 'Open Top Hopper' },
    { key: 'eq-centerbeam', relPath: 'publichttps://res.cloudinary.com/xnncprxi/image/upload/v1794922687/coastroadcapital/crc_equipment_category-centerbeam.webp', title: 'Centerbeam Flatcar' },
    { key: 'eq-bulkhead', relPath: 'publichttps://res.cloudinary.com/xnncprxi/image/upload/v1794922686/coastroadcapital/crc_equipment_category-bulkhead.webp', title: 'Bulkhead Flatcar' },
    { key: 'srv-construction', relPath: 'publichttps://res.cloudinary.com/xnncprxi/image/upload/v1794922709/coastroadcapital/crc_services_track-construction-1.webp', title: 'Track Construction' },
    { key: 'srv-transload', relPath: 'publichttps://res.cloudinary.com/xnncprxi/image/upload/v1794922716/coastroadcapital/crc_services_transloading-site.webp', title: 'Transloading Site' },
    { key: 'srv-engineering', relPath: 'publichttps://res.cloudinary.com/xnncprxi/image/upload/v1794922712/coastroadcapital/crc_services_track-engineering.webp', title: 'Track Engineering' },
    { key: 'srv-maintenance', relPath: 'publichttps://res.cloudinary.com/xnncprxi/image/upload/v1794922714/coastroadcapital/crc_services_track-maintenance.webp', title: 'Track Maintenance' },
  ];

  const uploadedMediaMap = {};
  const mediaLibraryItems = [];

  for (const item of imagesToUpload) {
    const filePath = path.join(CLIENT_DIR, item.relPath);
    if (fs.existsSync(filePath)) {
      try {
        const publicId = `crc_${path.basename(item.relPath, path.extname(item.relPath))}`;
        const res = await cloudinary.uploader.upload(filePath, {
          folder: 'coastroadcapital',
          public_id: publicId,
          overwrite: true,
          resource_type: 'image',
          format: 'webp',
        });
        uploadedMediaMap[item.key] = res.secure_url;
        console.log(`  ✓ Uploaded: ${item.title} -> ${res.secure_url}`);

        mediaLibraryItems.push({
          id: `media_${item.key}`,
          title: item.title,
          url: res.secure_url,
          category: item.relPath.includes('branding') ? 'branding' : item.relPath.includes('equipment') ? 'railcar' : 'services',
          dateAdded: new Date(),
        });
      } catch (uploadErr) {
        console.warn(`  ✗ Failed to upload ${item.relPath}:`, uploadErr.message);
      }
    } else {
      console.warn(`  ! File not found locally: ${filePath}`);
    }
  }

  // 2. Fetch existing CMS content or load defaults
  console.log('\n[2/3] Preparing CMS Content document for MongoDB Atlas...');

  const { DEFAULT_CMS_CONTENT } = await import('../data/cmsDefaultData.js');

  // Connect to local MongoDB first to check if there is modified data
  let sourceCmsDoc = null;
  try {
    const localConn = await mongoose.connect('mongodb://127.0.0.1:27017/coastroadcapital', {
      serverSelectionTimeoutMS: 3000,
    });
    sourceCmsDoc = await localConn.connection.db.collection('cmscontents').findOne({ key: 'main' });
    await localConn.disconnect();
    console.log('  ✓ Fetched existing data from local MongoDB');
  } catch (localErr) {
    console.log('  ℹ Local MongoDB unavailable or empty; using DEFAULT_CMS_CONTENT');
  }

  const finalCmsDoc = {
    ...DEFAULT_CMS_CONTENT,
    ...(sourceCmsDoc || {}),
    key: 'main',
    media: mediaLibraryItems.length > 0 ? mediaLibraryItems : (sourceCmsDoc?.media || DEFAULT_CMS_CONTENT.media),
    lastUpdatedBy: 'System Migration (Cloudinary & Atlas Sync)',
    updatedAt: new Date(),
  };

  // 3. Connect to MongoDB Atlas and Seed
  console.log('\n[3/3] Uploading and seeding MongoDB Atlas Cluster...');
  try {
    const atlasConn = await mongoose.connect(ATLAS_URI, {
      serverSelectionTimeoutMS: 8000,
    });
    console.log(`  ✓ Connected to Atlas Host: ${atlasConn.connection.host}`);

    const db = atlasConn.connection.db;

    // Upsert CMS document
    const cmsResult = await db.collection('cmscontents').updateOne(
      { key: 'main' },
      { $set: finalCmsDoc },
      { upsert: true }
    );
    console.log('  ✓ Seeded cmscontents collection (matched: ' + cmsResult.matchedCount + ', upserted: ' + (cmsResult.upsertedId ? 'yes' : 'no') + ')');

    // Ensure collections exist with indexes
    await db.collection('inquiries').createIndex({ createdAt: -1 });
    await db.collection('inquiries').createIndex({ status: 1, createdAt: -1 });
    await db.collection('estimates').createIndex({ estimateReference: 1 }, { unique: true });
    await db.collection('estimates').createIndex({ createdAt: -1 });
    await db.collection('bookingrequests').createIndex({ createdAt: -1 });
    await db.collection('cmscontents').createIndex({ key: 1 }, { unique: true });

    console.log('  ✓ Verified indexes on inquiries, estimates, bookingrequests, cmscontents');

    // Quick verification query
    const verifyDoc = await db.collection('cmscontents').findOne({ key: 'main' });
    console.log('\n========================================================');
    console.log(' SYNC COMPLETE & VERIFIED!');
    console.log(' Company Name:    ', verifyDoc?.companyInfo?.name);
    console.log(' Media Items Count:', verifyDoc?.media?.length || 0);
    console.log(' Sample Cloudinary Media URL:');
    console.log('   ', verifyDoc?.media?.[0]?.url);
    console.log('========================================================');

    await atlasConn.disconnect();
    process.exit(0);
  } catch (atlasErr) {
    console.error('  ✗ MongoDB Atlas Error:', atlasErr.message);
    process.exit(1);
  }
}

main();

