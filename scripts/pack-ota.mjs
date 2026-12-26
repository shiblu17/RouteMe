import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const DIST_DIR = path.resolve(process.cwd(), 'dist');
const OTA_DIR = path.join(DIST_DIR, 'ota');
const BUNDLE_PATH = path.join(OTA_DIR, 'bundle.zip');
const MANIFEST_PATH = path.join(OTA_DIR, 'manifest.json');

// Precomputed CRC32 table
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function collectFiles(dir, baseDir = dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(baseDir, full).replace(/\\/g, '/');
    if (rel === 'ota' || rel.startsWith('ota/')) continue;
    if (entry.isDirectory()) {
      results.push(...collectFiles(full, baseDir));
    } else if (entry.isFile()) {
      results.push({ full, rel });
    }
  }
  results.sort((a, b) => a.rel.localeCompare(b.rel));
  return results;
}

function buildZip(files) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const file of files) {
    const nameBuf = Buffer.from(file.rel, 'utf8');
    const raw = fs.readFileSync(file.full);
    const crc = crc32(raw);
    const compressed = zlib.deflateRawSync(raw, { level: 9 });

    // Local file header (30 bytes + name)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // signature
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0, 6); // flags
    localHeader.writeUInt16LE(8, 8); // method: deflate
    localHeader.writeUInt16LE(0, 10); // mod time
    localHeader.writeUInt16LE(0, 12); // mod date
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(raw.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // extra len

    localParts.push(localHeader, nameBuf, compressed);

    // Central directory header (46 bytes + name)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0); // signature
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0, 8); // flags
    centralHeader.writeUInt16LE(8, 10); // method: deflate
    centralHeader.writeUInt16LE(0, 12); // mod time
    centralHeader.writeUInt16LE(0, 14); // mod date
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(raw.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30); // extra len
    centralHeader.writeUInt16LE(0, 32); // comment len
    centralHeader.writeUInt16LE(0, 34); // disk start
    centralHeader.writeUInt16LE(0, 36); // internal attrs
    centralHeader.writeUInt32LE(0, 38); // external attrs
    centralHeader.writeUInt32LE(offset, 42); // relative offset

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // signature
  eocd.writeUInt16LE(0, 4); // disk number
  eocd.writeUInt16LE(0, 6); // disk with central dir
  eocd.writeUInt16LE(files.length, 8); // total entries on disk
  eocd.writeUInt16LE(files.length, 10); // total entries
  eocd.writeUInt32LE(centralDir.length, 12); // size of central dir
  eocd.writeUInt32LE(offset, 16); // offset of central dir
  eocd.writeUInt16LE(0, 20); // comment len

  return Buffer.concat([...localParts, centralDir, eocd]);
}

if (!fs.existsSync(DIST_DIR)) {
  console.error('dist/ directory does not exist. Run vite build first.');
  process.exit(1);
}

fs.mkdirSync(OTA_DIR, { recursive: true });
const files = collectFiles(DIST_DIR);
const zipBuf = buildZip(files);
fs.writeFileSync(BUNDLE_PATH, zipBuf);

// Deterministic content hash over all bundled file paths + contents
const hasher = crypto.createHash('sha256');
for (const file of files) {
  hasher.update(file.rel);
  hasher.update('\0');
  hasher.update(fs.readFileSync(file.full));
  hasher.update('\0');
}
const webHash = hasher.digest('hex').slice(0, 12);

const manifest = {
  webHash,
  size: zipBuf.length,
  fileCount: files.length,
  bundleUrl: '/ota/bundle.zip',
  builtAt: new Date().toISOString(),
};
fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));

console.log(
  `[OTA] Packed ${files.length} files -> dist/ota/bundle.zip (${(zipBuf.length / 1024).toFixed(1)} KB, hash=${webHash})`,
);
