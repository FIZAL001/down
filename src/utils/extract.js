function decodeEntities(s) {
  return String(s || "").replace(/&amp;/g, "&").replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}
function meta(html, key) {
  const esc = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  for (const tag of tags) {
    const name = (tag.match(/\b(?:property|name)=["']([^"']+)["']/i) || [])[1];
    const content = (tag.match(/\bcontent=["']([^"']*)["']/i) || [])[1];
    if (name && name.toLowerCase() === key.toLowerCase() && content !== undefined) return decodeEntities(content);
  }
  return "";
}
function findVideoObject(html) {
  const scripts = html.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi) || [];
  for (const script of scripts) {
    const id = (script.match(/\bid=["']([^"']+)["']/i) || [])[1] || "";
    if (!/SIGI_STATE|__UNIVERSAL_DATA_FOR_REHYDRATION__|NEXT_DATA|ld\+json/i.test(id + script.slice(0, 180))) continue;
    const body = script.replace(/^<script\b[^>]*>/i, "").replace(/<\/script>$/i, "");
    try {
      const parsed = JSON.parse(body);
      const found = findCandidate(parsed);
      if (found) return found;
    } catch {}
  }
  // Public JSON-LD is commonly emitted separately.
  const ld = html.match(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/i);
  if (ld) {
    try { return JSON.parse(ld[1]); } catch {}
  }
  return null;
}
function findCandidate(value, depth = 0) {
  if (!value || typeof value !== "object" || depth > 18) return null;
  if (value.video && (value.desc || value.author || value.id)) return value;
  for (const child of Object.values(value)) {
    const found = findCandidate(child, depth + 1);
    if (found) return found;
  }
  return null;
}
function walkForStats(value, out = {}, depth = 0) {
  if (!value || typeof value !== "object" || depth > 12) return out;
  for (const [key, val] of Object.entries(value)) {
    if (["playCount", "diggCount", "shareCount", "commentCount"].includes(key) && Number.isFinite(Number(val))) out[key] = Number(val);
    if (val && typeof val === "object") walkForStats(val, out, depth + 1);
  }
  return out;
}
function httpsUrl(value) {
  if (typeof value !== "string") return null;
  try { const u = new URL(value); return u.protocol === "https:" ? u.toString() : null; } catch { return null; }
}
function first(...values) { return values.find(v => v !== undefined && v !== null && v !== "") ?? null; }
module.exports = { meta, findVideoObject, walkForStats, httpsUrl, first, decodeEntities };
