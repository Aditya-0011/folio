function findTable(view: DataView, tag: string) {
  const numTables = view.getUint16(4);
  for (let i = 0; i < numTables; i++) {
    const record = 12 + i * 16;
    let name = "";
    for (let j = 0; j < 4; j++) {
      name += String.fromCharCode(view.getUint8(record + j));
    }
    if (name === tag) return view.getUint32(record + 8);
  }
  return null;
}

function readFormat4(view: DataView, offset: number, codePoints: Set<number>) {
  const segCount = view.getUint16(offset + 6) / 2;
  const endCodes = offset + 14;
  const startCodes = endCodes + segCount * 2 + 2;
  const idDeltas = startCodes + segCount * 2;
  const idRangeOffsets = idDeltas + segCount * 2;

  for (let i = 0; i < segCount; i++) {
    const start = view.getUint16(startCodes + i * 2);
    const end = view.getUint16(endCodes + i * 2);
    const delta = view.getUint16(idDeltas + i * 2);
    const rangeOffsetAt = idRangeOffsets + i * 2;
    const rangeOffset = view.getUint16(rangeOffsetAt);

    for (let code = start; code <= end && code !== 0xffff; code++) {
      let glyph: number;
      if (rangeOffset === 0) {
        glyph = (code + delta) & 0xffff;
      } else {
        const glyphAt = rangeOffsetAt + rangeOffset + (code - start) * 2;
        const raw = view.getUint16(glyphAt);
        glyph = raw === 0 ? 0 : (raw + delta) & 0xffff;
      }
      if (glyph !== 0) codePoints.add(code);
    }
  }
}

function readFormat12(view: DataView, offset: number, codePoints: Set<number>) {
  const groups = view.getUint32(offset + 12);
  for (let i = 0; i < groups; i++) {
    const group = offset + 16 + i * 12;
    const start = view.getUint32(group);
    const end = view.getUint32(group + 4);
    const startGlyph = view.getUint32(group + 8);
    for (let code = start; code <= end; code++) {
      if (startGlyph + (code - start) !== 0) codePoints.add(code);
    }
  }
}

export function fontCoverage(font: Uint8Array) {
  const view = new DataView(font.buffer, font.byteOffset, font.byteLength);
  const codePoints = new Set<number>();
  const cmap = findTable(view, "cmap");
  if (cmap === null) return codePoints;

  const numSubtables = view.getUint16(cmap + 2);
  for (let i = 0; i < numSubtables; i++) {
    const record = cmap + 4 + i * 8;
    const platform = view.getUint16(record);
    const encoding = view.getUint16(record + 2);
    const isUnicode =
      platform === 0 || (platform === 3 && (encoding === 1 || encoding === 10));
    if (!isUnicode) continue;

    const subtable = cmap + view.getUint32(record + 4);
    const format = view.getUint16(subtable);
    if (format === 4) readFormat4(view, subtable, codePoints);
    if (format === 12) readFormat12(view, subtable, codePoints);
  }
  return codePoints;
}

export function keepCovered(text: string, coverage: Set<number>) {
  let result = "";
  for (const char of text.replace(/\s+/g, " ")) {
    if (coverage.has(char.codePointAt(0) ?? 0)) result += char;
  }
  return result.replace(/ {2,}/g, " ").trim();
}
