import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { DEFAULT_CMS_CONTENT } from '../data/cmsDefaultData.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

async function run() {
  const uri = process.env.MONGODB_URI;
  console.log('Connecting to Atlas...');
  const conn = await mongoose.connect(uri);
  console.log('Connected to Atlas host:', conn.connection.host);

  const res = await conn.connection.db.collection('cmscontents').updateOne(
    { key: 'main' },
    {
      $set: {
        ...DEFAULT_CMS_CONTENT,
        updatedAt: new Date(),
        lastUpdatedBy: 'Cloudinary CDN Full Migration',
      },
    },
    { upsert: true }
  );

  console.log('Atlas CMS Updated successfully:', res.modifiedCount || res.upsertedCount);

  const doc = await conn.connection.db.collection('cmscontents').findOne({ key: 'main' });
  console.log('Hero bgImage in Atlas:', doc?.home?.hero?.bgImage);
  console.log('WhoWeAre image in Atlas:', doc?.home?.whoWeAre?.image);
  console.log('Media count in Atlas:', doc?.media?.length);
  console.log('Sample media url:', doc?.media?.[0]?.url);

  await conn.disconnect();
  process.exit(0);
}

run().catch((err) => {
  console.error('Error:', err);
  process.exit(1);
});

