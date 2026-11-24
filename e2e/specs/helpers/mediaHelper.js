import zlib from 'zlib';

function crc32(buf) {
    let table = [];
    for (let i = 0; i < 256; i++) {
        let c = i;
        for (let j = 0; j < 8; j++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
        table[i] = c;
    }
    let crc = -1;
    for (let i = 0; i < buf.length; i++) crc = (crc >>> 8) ^ table[(crc ^ buf[i]) & 0xff];
    return (crc ^ -1) >>> 0;
}

function makeChunk(type, data) {
    const typeBuf = Buffer.from(type, 'ascii');
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeUInt32BE(data.length, 0);
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

export function createPng(width, height, pixelFn) {
    const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(width, 0);
    ihdr.writeUInt32BE(height, 4);
    ihdr[8] = 8;
    ihdr[9] = 2; // RGB
    ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

    const raw = Buffer.alloc(height * (1 + width * 3));
    let offset = 0;
    for (let y = 0; y < height; y++) {
        raw[offset++] = 0;
        for (let x = 0; x < width; x++) {
            const [r, g, b] = pixelFn(x, y, width, height);
            raw[offset++] = r;
            raw[offset++] = g;
            raw[offset++] = b;
        }
    }

    const idat = makeChunk('IDAT', zlib.deflateSync(raw));
    return Buffer.concat([sig, makeChunk('IHDR', ihdr), idat, makeChunk('IEND', Buffer.alloc(0))]);
}

export function makeMountainPng() {
    return createPng(160, 100, (x, y, w, h) => {
        const peakDist = Math.abs(x - w * 0.5);
        const mountainY = 25 + peakDist * 0.7;
        if (y < mountainY) {
            const skyT = y / h;
            return [Math.round(100 + skyT * 80), Math.round(180 + skyT * 40), 245];
        }
        if (y < mountainY + 18) {
            return [245, 250, 255]; // snow
        }
        const shade = ((x + y) % 5 === 0) ? 90 : 120;
        return [shade, Math.round(shade * 0.85), Math.round(shade * 0.7)];
    });
}

export function makeRiverPng() {
    return createPng(160, 100, (x, y, w, h) => {
        const riverCenter = w * 0.5 + Math.sin(y / 15) * 20;
        const dist = Math.abs(x - riverCenter);
        if (dist < 22) {
            const ripple = (x + y) % 7 === 0 ? 30 : 0;
            return [30 + ripple, 120 + ripple, 220]; // blue water
        }
        const grass = ((x * 3 + y * 7) % 9 === 0) ? 140 : 110;
        return [40, grass, 45]; // green bank
    });
}

export function makeSunsetPng() {
    return createPng(160, 100, (x, y, w, h) => {
        const t = y / h;
        // sunset gradient from orange/red to violet
        const r = Math.round(255 - t * 60);
        const g = Math.round(120 * (1 - t) + 40 * t);
        const b = Math.round(60 + t * 140);
        return [r, g, b];
    });
}
