#!/usr/bin/env node
/**
 * ShysCoin 公开账本脱敏导出脚本
 * 仅以只读方式解析 blocks/blk*.dat（不读取任何 wallets/ 私钥文件）
 * 输出公开区块浏览器数据到 docs/chain.json
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const DEFAULT_DATADIR = path.join(process.env.LOCALAPPDATA || 'C:\\Users\\17932\\AppData\\Local', 'Bitcoin');
const DATA_DIR = process.argv[2] || DEFAULT_DATADIR;
const OUT_PATH = path.join(REPO_ROOT, 'docs', 'chain.json');

const MAGIC = Buffer.from([0xd3, 0xa8, 0x91, 0xc7]);
const GENESIS_HASH = '000008a55e1c1db0ec86fc5e8c9538a8bd21e02adfd8c277c65333156ec5723a';
const BECH32_CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
const COINBASE_MATURITY = 100;

function dsha256(buf) {
  const h1 = crypto.createHash('sha256').update(buf).digest();
  return crypto.createHash('sha256').update(h1).digest();
}

function revHex(buf) {
  return Buffer.from(buf).reverse().toString('hex');
}

// BIP-173 / BIP-350 Bech32 & Bech32m 编码
function bech32Polymod(values) {
  const GEN = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
  let chk = 1;
  for (const v of values) {
    const top = chk >>> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ v;
    for (let i = 0; i < 5; i++) {
      if ((top >>> i) & 1) chk ^= GEN[i];
    }
  }
  return chk;
}

function bech32HrpExpand(hrp) {
  const ret = [];
  for (let i = 0; i < hrp.length; i++) ret.push(hrp.charCodeAt(i) >>> 5);
  ret.push(0);
  for (let i = 0; i < hrp.length; i++) ret.push(hrp.charCodeAt(i) & 31);
  return ret;
}

function convertBits(data, fromBits, toBits, pad = true) {
  let acc = 0;
  let bits = 0;
  const ret = [];
  const maxv = (1 << toBits) - 1;
  for (const value of data) {
    acc = (acc << fromBits) | value;
    bits += fromBits;
    while (bits >= toBits) {
      bits -= toBits;
      ret.push((acc >>> bits) & maxv);
    }
  }
  if (pad && bits > 0) ret.push((acc << (toBits - bits)) & maxv);
  return ret;
}

function encodeSegwitAddress(hrp, version, program) {
  const specConst = version === 0 ? 1 : 0x2bc830a3; // Bech32 vs Bech32m
  const data = [version, ...convertBits(program, 8, 5, true)];
  const values = [...bech32HrpExpand(hrp), ...data, 0, 0, 0, 0, 0, 0];
  const polymod = bech32Polymod(values) ^ specConst;
  const checksum = [];
  for (let i = 0; i < 6; i++) checksum.push((polymod >>> (5 * (5 - i))) & 31);
  return hrp + '1' + [...data, ...checksum].map((d) => BECH32_CHARSET[d]).join('');
}

const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function base58Check(versionByte, payload) {
  const data = Buffer.concat([Buffer.from([versionByte]), payload]);
  const chk = dsha256(data).subarray(0, 4);
  const full = Buffer.concat([data, chk]);
  let num = BigInt('0x' + full.toString('hex'));
  let str = '';
  while (num > 0n) {
    str = BASE58_ALPHABET[Number(num % 58n)] + str;
    num /= 58n;
  }
  for (const b of full) {
    if (b === 0) str = '1' + str;
    else break;
  }
  return str;
}

function decodeScriptAddress(script) {
  // P2WPKH: OP_0 (0x00) + PUSH20 (0x14) + 20 bytes
  if (script.length === 22 && script[0] === 0x00 && script[1] === 0x14) {
    return encodeSegwitAddress('shy', 0, script.subarray(2));
  }
  // P2WSH: OP_0 (0x00) + PUSH32 (0x20) + 32 bytes
  if (script.length === 34 && script[0] === 0x00 && script[1] === 0x20) {
    return encodeSegwitAddress('shy', 0, script.subarray(2));
  }
  // P2TR: OP_1 (0x51) + PUSH32 (0x20) + 32 bytes
  if (script.length === 34 && script[0] === 0x51 && script[1] === 0x20) {
    return encodeSegwitAddress('shy', 1, script.subarray(2));
  }
  // P2PKH: OP_DUP (76) OP_HASH160 (a9) PUSH20 (14) <20> OP_EQUALVERIFY (88) OP_CHECKSIG (ac)
  if (script.length === 25 && script[0] === 0x76 && script[1] === 0xa9 && script[2] === 0x14 && script[23] === 0x88 && script[24] === 0xac) {
    return base58Check(0, script.subarray(3, 23));
  }
  // P2SH: OP_HASH160 (a9) PUSH20 (14) <20> OP_EQUAL (87)
  if (script.length === 23 && script[0] === 0xa9 && script[1] === 0x14 && script[22] === 0x87) {
    return base58Check(5, script.subarray(2, 22));
  }
  if (script.length > 0 && script[0] === 0x6a) {
    return 'OP_RETURN';
  }
  return 'Script(' + script.subarray(0, 8).toString('hex') + '...)';
}

class Reader {
  constructor(buf, pos = 0) {
    this.buf = buf;
    this.pos = pos;
  }
  readU8() { return this.buf[this.pos++]; }
  readU16LE() { const v = this.buf.readUInt16LE(this.pos); this.pos += 2; return v; }
  readU32LE() { const v = this.buf.readUInt32LE(this.pos); this.pos += 4; return v; }
  readI32LE() { const v = this.buf.readInt32LE(this.pos); this.pos += 4; return v; }
  readI64LE() { const v = this.buf.readBigInt64LE(this.pos); this.pos += 8; return v; }
  readBytes(n) { const s = this.buf.subarray(this.pos, this.pos + n); this.pos += n; return s; }
  readVarInt() {
    const first = this.readU8();
    if (first < 0xfd) return first;
    if (first === 0xfd) return this.readU16LE();
    if (first === 0xfe) return this.readU32LE();
    const v = this.buf.readBigUInt64LE(this.pos);
    this.pos += 8;
    return Number(v);
  }
}

function parseTransaction(r) {
  const versionBytes = r.readBytes(4);
  const version = versionBytes.readInt32LE(0);

  let isSegwit = false;
  let vinCount = r.readVarInt();
  if (vinCount === 0) {
    const flag = r.readU8();
    if (flag !== 1) throw new Error('Unexpected segwit flag: ' + flag);
    isSegwit = true;
    vinCount = r.readVarInt();
  }

  const inputs = [];
  const legacyParts = [versionBytes];

  // 记录非 witness 序列化（用于准确计算 txid）
  const encodeVarInt = (n) => {
    if (n < 0xfd) return Buffer.from([n]);
    if (n <= 0xffff) { const b = Buffer.alloc(3); b[0] = 0xfd; b.writeUInt16LE(n, 1); return b; }
    const b = Buffer.alloc(5); b[0] = 0xfe; b.writeUInt32LE(n, 1); return b;
  };
  legacyParts.push(encodeVarInt(vinCount));

  for (let i = 0; i < vinCount; i++) {
    const prevHashRaw = r.readBytes(32);
    const prevVoutRaw = r.readBytes(4);
    const scriptLen = r.readVarInt();
    const scriptSig = r.readBytes(scriptLen);
    const seqRaw = r.readBytes(4);

    legacyParts.push(prevHashRaw, prevVoutRaw, encodeVarInt(scriptLen), scriptSig, seqRaw);

    const prevTxId = revHex(prevHashRaw);
    const prevVout = prevVoutRaw.readUInt32LE(0);
    const isCoinbase = prevTxId === '0'.repeat(64) && prevVout === 0xffffffff;
    inputs.push({ prevTxId, prevVout, isCoinbase, scriptSigHex: scriptSig.toString('hex') });
  }

  const voutCount = r.readVarInt();
  legacyParts.push(encodeVarInt(voutCount));
  const outputs = [];
  for (let i = 0; i < voutCount; i++) {
    const valRaw = r.readBytes(8);
    const valSats = Number(valRaw.readBigInt64LE(0));
    const scriptLen = r.readVarInt();
    const scriptPubKey = r.readBytes(scriptLen);
    legacyParts.push(valRaw, encodeVarInt(scriptLen), scriptPubKey);

    outputs.push({
      vout: i,
      amountSats: valSats,
      address: decodeScriptAddress(scriptPubKey),
    });
  }

  if (isSegwit) {
    for (let i = 0; i < vinCount; i++) {
      const stackCount = r.readVarInt();
      for (let j = 0; j < stackCount; j++) {
        const itemLen = r.readVarInt();
        r.readBytes(itemLen);
      }
    }
  }

  const locktimeRaw = r.readBytes(4);
  legacyParts.push(locktimeRaw);

  const txid = revHex(dsha256(Buffer.concat(legacyParts)));
  return { txid, version, isCoinbase: inputs[0]?.isCoinbase || false, inputs, outputs };
}

function readAllBlocks(dataDir) {
  const blocksDir = path.join(dataDir, 'blocks');
  if (!fs.existsSync(blocksDir)) {
    throw new Error(`找不到区块目录: ${blocksDir}`);
  }
  const xorPath = path.join(blocksDir, 'xor.dat');
  const xorKey = fs.existsSync(xorPath) ? fs.readFileSync(xorPath) : null;

  const files = fs.readdirSync(blocksDir)
    .filter((f) => /^blk\d+\.dat$/.test(f))
    .sort();

  const parsedBlocks = new Map();

  for (const file of files) {
    const raw = fs.readFileSync(path.join(blocksDir, file));
    if (xorKey && xorKey.length > 0) {
      for (let i = 0; i < raw.length; i++) {
        raw[i] ^= xorKey[i % xorKey.length];
      }
    }

    let pos = 0;
    while (pos + 8 <= raw.length) {
      const magic = raw.subarray(pos, pos + 4);
      if (!magic.equals(MAGIC)) {
        // 遇到预分配的空白填充 0 字节，停止本文件读取
        if (magic.every((b) => b === 0)) break;
        pos++;
        continue;
      }
      const size = raw.readUInt32LE(pos + 4);
      pos += 8;
      if (size === 0 || pos + size > raw.length) break;

      const blockBytes = raw.subarray(pos, pos + size);
      pos += size;

      const headerBytes = blockBytes.subarray(0, 80);
      const hash = revHex(dsha256(headerBytes));
      const r = new Reader(blockBytes, 0);
      const version = r.readI32LE();
      const previousHash = revHex(r.readBytes(32));
      const merkleRoot = revHex(r.readBytes(32));
      const timestamp = r.readU32LE();
      const nBits = r.readU32LE();
      const nonce = r.readU32LE();

      const txCount = r.readVarInt();
      const transactions = [];
      for (let i = 0; i < txCount; i++) {
        transactions.push(parseTransaction(r));
      }
      parsedBlocks.set(hash, { hash, version, previousHash, merkleRoot, timestamp, nBits, nonce, transactions });
    }
  }

  // 从创世区块出发串联成主链
  const byPrev = new Map();
  for (const b of parsedBlocks.values()) {
    if (!byPrev.has(b.previousHash)) byPrev.set(b.previousHash, []);
    byPrev.get(b.previousHash).push(b);
  }

  function buildLongestPath(startHash) {
    const chain = [];
    let curHash = startHash;
    // 对小链用简单 DFS 找最长分支
    function dfs(h) {
      const children = byPrev.get(h) || [];
      if (children.length === 0) return [parsedBlocks.get(h)];
      let best = [];
      for (const ch of children) {
        const sub = dfs(ch.hash);
        if (sub.length > best.length) best = sub;
      }
      return [parsedBlocks.get(h), ...best];
    }
    return parsedBlocks.has(curHash) ? dfs(curHash) : [];
  }

  return buildLongestPath(GENESIS_HASH);
}

function buildPublicSnapshot(chain) {
  const utxos = new Map();
  const addressStats = new Map();
  const ensureAddr = (addr) => {
    if (!addressStats.has(addr)) {
      addressStats.set(addr, { address: addr, spendableSats: 0, immatureSats: 0, totalReceivedSats: 0, txCount: 0 });
    }
    return addressStats.get(addr);
  };

  let totalSupplySats = 0;
  let totalFeesSats = 0;
  let totalTxs = 0;
  let userTxCount = 0;
  const headHeight = chain.length - 1;

  const exportedBlocks = chain.map((b, height) => {
    let blockFees = 0;
    let blockSubsidy = 0;

    const txs = b.transactions.map((tx) => {
      totalTxs++;
      let inSum = 0;
      const inputDetails = [];

      if (!tx.isCoinbase) {
        userTxCount++;
        for (const inp of tx.inputs) {
          const key = `${inp.prevTxId}:${inp.prevVout}`;
          const prevOut = utxos.get(key);
          if (prevOut) {
            inSum += prevOut.amountSats;
            inputDetails.push({ address: prevOut.address, amountSats: prevOut.amountSats });
            utxos.delete(key);
          }
        }
      }

      let outSum = 0;
      const outDetails = tx.outputs.map((out) => {
        outSum += out.amountSats;
        if (height > 0 && out.address !== 'OP_RETURN') {
          utxos.set(`${tx.txid}:${out.vout}`, {
            address: out.address,
            amountSats: out.amountSats,
            isCoinbase: tx.isCoinbase,
            blockHeight: height,
          });
          ensureAddr(out.address).totalReceivedSats += out.amountSats;
        }
        return { address: out.address, amountSats: out.amountSats };
      });

      const feeSats = tx.isCoinbase ? 0 : Math.max(0, inSum - outSum);
      if (tx.isCoinbase) {
        if (height > 0) {
          totalSupplySats += outSum; // 含手续费的 coinbase 输出，下面扣回手续费得到纯新发行补贴
        }
      } else {
        blockFees += feeSats;
        totalFeesSats += feeSats;
      }

      return {
        txid: tx.txid,
        isCoinbase: tx.isCoinbase,
        inputs: inputDetails,
        outputs: outDetails,
        feeSats,
      };
    });

    if (height > 0 && txs[0]) {
      const cbTotal = txs[0].outputs.reduce((s, o) => s + o.amountSats, 0);
      blockSubsidy = Math.max(0, cbTotal - blockFees);
      totalSupplySats -= blockFees; // 纯发行总量只计补贴，不重复算手续费
    }

    return {
      height,
      hash: b.hash,
      previousHash: b.previousHash,
      merkleRoot: b.merkleRoot,
      timestamp: b.timestamp,
      nBits: '0x' + b.nBits.toString(16).padStart(8, '0'),
      nonce: b.nonce,
      subsidySats: blockSubsidy,
      feeSats: blockFees,
      txCount: txs.length,
      transactions: txs,
    };
  });

  // 统计当前所有公开地址的可用余额与未成熟余额
  for (const u of utxos.values()) {
    const st = ensureAddr(u.address);
    const confs = headHeight - u.blockHeight + 1;
    if (u.isCoinbase && confs <= COINBASE_MATURITY) {
      st.immatureSats += u.amountSats;
    } else {
      st.spendableSats += u.amountSats;
    }
  }

  const richList = Array.from(addressStats.values())
    .filter((a) => a.spendableSats > 0 || a.immatureSats > 0)
    .sort((a, b) => (b.spendableSats + b.immatureSats) - (a.spendableSats + a.immatureSats))
    .slice(0, 50);

  return {
    coinName: 'ShysCoin',
    ticker: 'SHY',
    bech32Prefix: 'shy',
    p2pPort: 27333,
    rpcPort: 27332,
    genesisMessage: '08/Dec/2026 AI made this possible. Sherry2i, Gemini 4 Hydrogen & GitHub Copilot: ShysCoin',
    updatedAt: new Date().toISOString(),
    height: headHeight,
    totalBlocks: chain.length,
    totalSupplySats,
    totalFeesSats,
    totalTxs,
    userTxCount,
    richList,
    blocks: exportedBlocks.reverse(), // 最新区块排在最前
  };
}

const chain = readAllBlocks(DATA_DIR);
if (!chain.length) {
  throw new Error('未能解析出 ShysCoin 创世区块，请确认数据目录是否正确: ' + DATA_DIR);
}

const snapshot = buildPublicSnapshot(chain);
fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
const jsonText = JSON.stringify(snapshot, null, 2);
fs.writeFileSync(OUT_PATH, jsonText, 'utf8');
fs.writeFileSync(path.join(REPO_ROOT, 'docs', 'chain-data.js'), 'window.SHYSCOIN_SNAPSHOT = ' + jsonText + ';\n', 'utf8');

console.log(`导出成功: ${OUT_PATH}`);
console.log(`区块高度: ${snapshot.height} (共 ${snapshot.totalBlocks} 块), 普通转账: ${snapshot.userTxCount} 笔, 公开地址数: ${snapshot.richList.length}`);
