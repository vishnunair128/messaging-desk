const gsmBasic = new Set([..."@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà"]);
const gsmExtended = new Set([..."\f^{}\\[~]|€"]);

export function estimateSms(message, tollFree = false) {
  const characters = [...message];
  const extended = new Map();
  const unsupported = new Map();
  for (const character of characters) {
    if (gsmBasic.has(character)) continue;
    const group = gsmExtended.has(character) ? extended : unsupported;
    group.set(character, (group.get(character) || 0) + 1);
  }
  const isUnicode = unsupported.size > 0;
  const single = isUnicode ? 70 : 160;
  const multipart = isUnicode ? (tollFree ? 66 : 67) : (tollFree ? 152 : 153);
  const sizes = characters.map(character => isUnicode ? character.length : (gsmExtended.has(character) ? 2 : 1));
  const units = sizes.reduce((sum, size) => sum + size, 0);
  let segments = Number(units > 0);
  if (units > single) {
    let used = 0;
    for (const size of sizes) {
      if (used + size > multipart) {
        segments++;
        used = 0;
      }
      used += size;
    }
  }
  const encodingDetails = [...(isUnicode ? unsupported : extended)];
  return { characters: characters.length, encodingDetails, single, multipart, units, segments, isUnicode };
}
