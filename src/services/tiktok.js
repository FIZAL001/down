const {
  REQUEST_TIMEOUT_MS,
  MAX_HTML_BYTES,
  MAX_REDIRECTS
} = require("../config");

const { validateTikTokUrl } = require("../utils/validator");

const {
  meta,
  findVideoObject,
  walkForStats,
  httpsUrl,
  first,
  decodeEntities
} = require("../utils/extract");

class ServiceError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
  }
}

function allowedMediaUrl(value) {
  const safe = httpsUrl(value);
  if (!safe) return null;

  try {
    const url = new URL(safe);
    const host = url.hostname.toLowerCase();

    const allowed =
      host === "tiktok.com" ||
      host.endsWith(".tiktok.com") ||
      host === "tiktokcdn.com" ||
      host.endsWith(".tiktokcdn.com");

    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      (url.port && url.port !== "443")
    ) {
      return null;
    }

    return allowed ? url.toString() : null;
  } catch {
    return null;
  }
}

async function fetchText(url, accept) {
  let target = url;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!validateTikTokUrl(target).ok) {
      throw new ServiceError(
        "Redirect menuju host yang tidak diizinkan.",
        400
      );
    }

    const controller = new AbortController();

    const timer = setTimeout(
      () => controller.abort(),
      REQUEST_TIMEOUT_MS
    );

    let response;

    try {
      response = await fetch(target, {
        redirect: "manual",
        signal: controller.signal,
        headers: {
          accept,
          "user-agent":
            "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36",
          "accept-language": "id-ID,id;q=0.9,en;q=0.8"
        }
      });
    } catch (error) {
      if (error.name === "AbortError") {
        throw new ServiceError(
          "Permintaan ke TikTok melewati batas waktu.",
          504
        );
      }

      throw new ServiceError(
        "Tidak dapat mengakses halaman publik TikTok.",
        502
      );
    } finally {
      clearTimeout(timer);
    }

    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");

      if (!location || hop === MAX_REDIRECTS) {
        throw new ServiceError(
          "Redirect TikTok tidak dapat diikuti.",
          502
        );
      }

      target = new URL(location, target).toString();
      continue;
    }

    if ([404, 410].includes(response.status)) {
      throw new ServiceError(
        "Video tidak ditemukan atau sudah tidak tersedia.",
        404
      );
    }

    if ([401, 403, 429].includes(response.status)) {
      throw new ServiceError(
        "TikTok membatasi akses halaman ini.",
        502
      );
    }

    if (!response.ok) {
      throw new ServiceError(
        `TikTok mengembalikan HTTP ${response.status}.`,
        502
      );
    }

    const length = Number(
      response.headers.get("content-length") || 0
    );

    if (length > MAX_HTML_BYTES) {
      throw new ServiceError(
        "Respons TikTok terlalu besar.",
        502
      );
    }

    const body = await response.text();

    if (Buffer.byteLength(body, "utf8") > MAX_HTML_BYTES) {
      throw new ServiceError(
        "Respons TikTok terlalu besar.",
        502
      );
    }

    return {
      body,
      finalUrl: target
    };
  }

  throw new ServiceError("Terlalu banyak redirect.", 502);
}

async function getOembed(url) {
  const endpoint =
    `https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`;

  const response = await fetch(endpoint, {
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    headers: {
      accept: "application/json",
      "user-agent": "Mozilla/5.0"
    }
  });

  if (!response.ok) return null;

  const data = await response.json();

  return data && typeof data === "object" ? data : null;
}

function parseDuration(value) {
  if (
    Number.isFinite(Number(value)) &&
    Number(value) > 0
  ) {
    return Number(value);
  }

  if (typeof value === "string") {
    const match = value.match(
      /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?$/i
    );

    if (match) {
      return Math.round(
        Number(match[1] || 0) * 3600 +
        Number(match[2] || 0) * 60 +
        Number(match[3] || 0)
      );
    }
  }

  return null;
}

async function downloadTikTok(inputUrl) {
  const page = await fetchText(
    inputUrl,
    "text/html,application/xhtml+xml"
  );

  const html = page.body;

  const embedded = findVideoObject(html) || {};

  let oembed = null;

  try {
    oembed = await getOembed(page.finalUrl);
  } catch {
    // Metadata halaman tetap digunakan jika oEmbed gagal.
  }

  const authorObj = embedded.author || {};
  const user = embedded.authorInfo || embedded.author || {};
  const stats = walkForStats(embedded);
  const videoObj = embedded.video || {};

  const title = first(
    embedded.desc,
    embedded.name,
    meta(html, "og:title"),
    meta(html, "twitter:title"),
    oembed && oembed.title
  );

  const thumbnail = first(
    videoObj.cover,
    videoObj.originCover,
    videoObj.dynamicCover,
    meta(html, "og:image"),
    oembed && oembed.thumbnail_url
  );

  const authorName = first(
    user.uniqueId,
    user.unique_id,
    authorObj.uniqueId,
    authorObj.alternateName,
    (page.finalUrl.match(/@([^/?]+)/) || [])[1]
  );

  const nickname = first(
    user.nickname,
    authorObj.name,
    oembed && oembed.author_name
  );

  const avatar = first(
    user.avatarLarger,
    user.avatarMedium,
    user.avatarThumb,
    authorObj.image
  );

  const candidates = [
    videoObj.playAddr,
    videoObj.downloadAddr,
    videoObj.play_addr,
    videoObj.download_addr,
    meta(html, "og:video:secure_url"),
    meta(html, "og:video")
  ];

  const media = candidates
    .map(allowedMediaUrl)
    .find(Boolean) || null;

  const id = first(
    embedded.id,
    (page.finalUrl.match(/\/video\/(\d+)/) || [])[1]
  );

  const duration = parseDuration(
    first(videoObj.duration, embedded.duration)
  );

  const musicObj = embedded.music || {};

  const result = {
    id: id ? String(id) : null,

    title: title
      ? decodeEntities(String(title))
      : null,

    thumbnail: httpsUrl(thumbnail),

    duration,

    author: {
      username: authorName
        ? String(authorName).replace(/^@/, "")
        : null,
      nickname,
      avatar: httpsUrl(avatar)
    },

    statistic: {
      play_count: stats.playCount ?? null,
      like_count: stats.diggCount ?? null,
      share_count: stats.shareCount ?? null,
      comment_count: stats.commentCount ?? null
    },

    music: {
      title: first(musicObj.title, musicObj.name),
      author: first(
        musicObj.authorName,
        musicObj.author
      )
    },

    link: media,

    media_note: media
      ? "URL media ditemukan pada data halaman publik."
      : "URL media tidak tersedia pada data publik yang berhasil diakses."
  };

  if (
    !result.title &&
    !result.thumbnail &&
    !result.id &&
    !result.author.username
  ) {
    throw new ServiceError(
      "Metadata video tidak tersedia pada halaman publik.",
      502
    );
  }

  return result;
}

module.exports = {
  downloadTikTok,
  ServiceError
};
