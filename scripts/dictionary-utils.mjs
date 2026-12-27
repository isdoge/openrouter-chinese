import { createHash } from "node:crypto";

export function dictionaryHash(dictionary) {
  const entries = Object.entries(dictionary).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  return createHash("sha256").update(JSON.stringify(Object.fromEntries(entries))).digest("hex");
}

export function validateDictionary(dictionary) {
  if (!dictionary || typeof dictionary !== "object" || Array.isArray(dictionary)) {
    throw new Error("词典必须为 JSON 对象");
  }
  const entries = Object.entries(dictionary);
  if (entries.length < 20 || entries.length > 5000) throw new Error("词典条数超出范围");
  for (const [key, value] of entries) {
    if (!key.trim() || key.length > 4000 || typeof value !== "string" || !value.trim()
        || value.length > 8000 || ["__proto__", "prototype", "constructor"].includes(key)) {
      throw new Error("词典中存在无效条目");
    }
  }
  if (Buffer.byteLength(JSON.stringify(dictionary), "utf8") > 800_000) {
    throw new Error("词典超出 800000 字节限制");
  }
  return entries.length;
}

// revision 是 YYYYMMDD + 两位序号。内容变化时日期用本机当天，序号从 01 起；同一天再变化则序号 +1。
export function nextDictionaryRevision(current, now = new Date()) {
  if (!Number.isSafeInteger(current) || current < 1) {
    throw new Error("词典版本无效");
  }
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const today = Number(`${year}${month}${day}`);
  const todayFirst = today * 100 + 1;
  const todayLast = today * 100 + 99;
  let next;
  if (current < todayFirst) {
    next = todayFirst;
  } else if (current < todayLast) {
    next = current + 1;
  } else if (Math.floor(current / 100) === today) {
    throw new Error("当天词典版本序号已用完");
  } else {
    next = current + 1;
  }
  if (!Number.isSafeInteger(next) || next <= current) {
    throw new Error("词典版本必须递增");
  }
  return next;
}

export function validateReleaseConfig(config) {
  if (!Number.isSafeInteger(config.dictionaryRevision) || config.dictionaryRevision < 1
      || !/^[a-f0-9]{64}$/.test(config.dictionarySha256)) {
    throw new Error("release.config.json 的词典版本或指纹无效");
  }
}
