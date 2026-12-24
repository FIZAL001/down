
const {
  MAX_URL_LENGTH
} = require("../config");

const HOSTS = new Set([
  "tiktok.com",
  "www.tiktok.com",
  "m.tiktok.com",
  "vm.tiktok.com",
  "vt.tiktok.com"
]);

function validateTikTokUrl(value) {
  if (
    typeof value !== "string" ||
    !value.trim()
  ) {
    return {
      ok: false,
      error: "Parameter url wajib diisi."
    };
  }

  if (value.length > MAX_URL_LENGTH) {
    return {
      ok: false,
      error: "URL terlalu panjang."
    };
  }

  let url;

  try {
    url = new URL(value.trim());
  } catch {
    return {
      ok: false,
      error: "Format URL tidak valid."
    };
  }

  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    (url.port && url.port !== "443")
  ) {
    return {
      ok: false,
      error: "Gunakan URL HTTPS TikTok yang valid."
    };
  }

  if (!HOSTS.has(url.hostname.toLowerCase())) {
    return {
      ok: false,
      error: "Host bukan domain TikTok yang diizinkan."
    };
  }

  return {
    ok: true,
    url: url.toString()
  };
}

module.exports = {
  validateTikTokUrl,

  isAllowedTikTokUrl: value =>
    validateTikTokUrl(value).ok
};
