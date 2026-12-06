// SCRUM-286: builds the /thingamajob link-preview card (Open Graph / Twitter) from the slide's
// existing poster. 1200×628 is the 1.91:1 size LinkedIn, Facebook and X all display in full.
// The crop keeps the whole machine; the poster's empty left field is what gets trimmed.
// Run with: node scripts/generate-share-image.mjs
import sharp from 'sharp';

const poster = 'public/assets/registered-slides/thingamajob-v2/desktop/poster-2172.webp'; // 2172×724
const card = 'public/assets/share/thingamajob.jpg';

await sharp(poster)
  .extract({ left: 789, top: 0, width: 1383, height: 724 })
  .resize(1200, 628)
  .jpeg({ quality: 82, mozjpeg: true }) // JPEG: the one format every link-preview crawler reads
  .toFile(card);
