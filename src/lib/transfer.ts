import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate';

/**
 * Records travel from one phone's screen to another phone's camera as a series
 * of QR codes, so it needs no network, account or pairing and works between
 * iPhone and Android.
 *
 * The text is compressed and cut into K equal chunks. Codes 0..K-1 carry one
 * chunk each; every later code carries the XOR of a random half of them. The
 * reader needs any K (plus one or two) different codes, so it can start at any
 * moment and a missed code never has to come round again.
 *
 * Code: PREFIX + base45(version, crc32, length, sequence number, chunk). Base45 only uses
 * the QR alphanumeric set, which stores bytes with almost no loss and is read
 * as plain text by every scanner.
 */
export const TRANSFER_PREFIX = 'KOYUN:';

/** Raise when the layout below changes. */
const VERSION = 1;
const HEADER = 11;
/** Fills a version 17 code (85 modules a side): still easy to read by hand at arm's length. */
const CHUNK = 600;
/** Far above any real herd (about 2.4 MB compressed); a damaged header cannot ask for more. */
const MAX_CHUNKS = 4096;

// ---------- write ----------

/** Returns the endless series of codes for `text`; `code(n)` is the n-th one. */
export function createTransfer(text: string) {
  const data = deflateSync(strToU8(text), { level: 9 });
  const id = crc32(data);
  const chunks = Math.ceil(data.length / CHUNK);
  const padded = new Uint8Array(chunks * CHUNK);
  padded.set(data);
  const words = new Uint32Array(padded.buffer);

  const code = (seq: number) => {
    const out = new Uint8Array(HEADER + CHUNK);
    out[0] = VERSION;
    putInt(out, 1, id, 4);
    putInt(out, 5, data.length, 3);
    putInt(out, 8, seq, 3);
    const sum = new Uint32Array(CHUNK / 4);
    const pick = chunksIn(seq, id, chunks);
    for (let k = 0; k < chunks; k++) {
      if (has(pick, k)) xor(sum, words.subarray((k * CHUNK) / 4, ((k + 1) * CHUNK) / 4));
    }
    out.set(new Uint8Array(sum.buffer), HEADER);
    return TRANSFER_PREFIX + toBase45(out);
  };
  return { chunks, code };
}

// ---------- read ----------

export type TransferStep =
  /** `progress` is 0..1 */
  | { state: 'reading'; id: number; progress: number }
  | { state: 'done'; id: number; text: string }
  /** made by a later version of the app */
  | { state: 'newer' };

type Row = { pick: Uint32Array; sum: Uint32Array };

/** Collects codes in any order until the text is complete. */
export class TransferReader {
  private id = -1;
  private length = 0;
  /** rows[k] starts with chunk k: a triangular system, solved once every row is there */
  private rows: (Row | undefined)[] = [];
  private filled = 0;

  /** Null when the text is not one of our codes. */
  push(code: string): TransferStep | null {
    if (!code.startsWith(TRANSFER_PREFIX)) return null;
    const bytes = fromBase45(code.slice(TRANSFER_PREFIX.length));
    if (!bytes) return null;
    if (bytes[0] > VERSION) return { state: 'newer' };
    if (bytes[0] !== VERSION || bytes.length !== HEADER + CHUNK) return null;

    const id = getInt(bytes, 1, 4);
    const length = getInt(bytes, 5, 3);
    const chunks = Math.ceil(length / CHUNK);
    if (chunks < 1 || chunks > MAX_CHUNKS) return null;
    if (id !== this.id || length !== this.length) this.start(id, length, chunks);

    this.add(chunksIn(getInt(bytes, 8, 3), id, chunks), new Uint32Array(bytes.slice(HEADER).buffer));
    if (this.filled < chunks) return { state: 'reading', id, progress: this.filled / chunks };

    try {
      const data = this.solve();
      if (crc32(data) === id) return { state: 'done', id, text: strFromU8(inflateSync(data)) };
    } catch {}
    this.start(id, length, chunks); // a misread code slipped in: collect again
    return { state: 'reading', id, progress: 0 };
  }

  reset() {
    this.id = -1;
    this.length = 0;
    this.rows = [];
    this.filled = 0;
  }

  private start(id: number, length: number, chunks: number) {
    this.id = id;
    this.length = length;
    this.rows = new Array(chunks).fill(undefined);
    this.filled = 0;
  }

  /** One step of Gaussian elimination: cancel the chunks we have a row for, keep what is new. */
  private add(pick: Uint32Array, sum: Uint32Array) {
    for (let k = 0; k < this.rows.length; k++) {
      if (!has(pick, k)) continue;
      const row = this.rows[k];
      if (!row) {
        this.rows[k] = { pick, sum };
        this.filled++;
        return;
      }
      xor(pick, row.pick);
      xor(sum, row.sum);
    }
  }

  private solve() {
    const rows = this.rows as Row[];
    const out = new Uint8Array(rows.length * CHUNK);
    for (let k = rows.length - 1; k >= 0; k--) {
      // rows below are single chunks by now
      for (let j = k + 1; j < rows.length; j++) if (has(rows[k].pick, j)) xor(rows[k].sum, rows[j].sum);
      out.set(new Uint8Array(rows[k].sum.buffer), k * CHUNK);
    }
    return out.slice(0, this.length);
  }
}

// ---------- helpers ----------

/** Which chunks code `seq` contains, as a bit set. Both phones must get the same answer. */
function chunksIn(seq: number, id: number, chunks: number) {
  const set = new Uint32Array(Math.ceil(chunks / 32));
  if (seq < chunks) {
    set[seq >>> 5] = 1 << (seq & 31);
    return set;
  }
  // mulberry32, seeded by the code's number
  let s = (id ^ Math.imul(seq, 0x9e3779b1)) >>> 0;
  let any = 0;
  for (let i = 0; i < set.length; i++) {
    s = (s + 0x6d2b79f5) >>> 0;
    let x = Math.imul(s ^ (s >>> 15), s | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    set[i] = x ^ (x >>> 14);
    if (i === set.length - 1 && chunks % 32) set[i] &= (1 << chunks % 32) - 1;
    any |= set[i];
  }
  if (!any) set[0] = 1;
  return set;
}

const has = (set: Uint32Array, k: number) => (set[k >>> 5] & (1 << (k & 31))) !== 0;

function xor(into: Uint32Array, from: Uint32Array) {
  for (let i = 0; i < into.length; i++) into[i] ^= from[i];
}

function putInt(out: Uint8Array, at: number, value: number, size: number) {
  for (let i = 0; i < size; i++) out[at + i] = value >>> (8 * (size - 1 - i));
}

function getInt(from: Uint8Array, at: number, size: number) {
  let v = 0;
  for (let i = 0; i < size; i++) v = v * 256 + from[at + i];
  return v;
}

let crcTable: Uint32Array | undefined;

function crc32(data: Uint8Array) {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c;
    }
  }
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = crcTable[(c ^ data[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const BASE45 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';

/** RFC 9285: two bytes become three characters. */
function toBase45(bytes: Uint8Array) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 2) {
    const pair = i + 1 < bytes.length;
    let n = pair ? bytes[i] * 256 + bytes[i + 1] : bytes[i];
    for (let k = pair ? 3 : 2; k > 0; k--) {
      s += BASE45[n % 45];
      n = Math.floor(n / 45);
    }
  }
  return s;
}

function fromBase45(s: string) {
  if (s.length % 3 === 1) return null;
  const out = new Uint8Array(Math.floor(s.length / 3) * 2 + (s.length % 3 ? 1 : 0));
  for (let i = 0, o = 0; i < s.length; i += 3) {
    const a = BASE45.indexOf(s[i]);
    const b = BASE45.indexOf(s[i + 1]);
    const full = i + 2 < s.length;
    const c = full ? BASE45.indexOf(s[i + 2]) : 0;
    if (a < 0 || b < 0 || c < 0) return null;
    const n = a + b * 45 + c * 2025;
    if (n > (full ? 0xffff : 0xff)) return null;
    if (full) out[o++] = n >> 8;
    out[o++] = n & 255;
  }
  return out;
}
