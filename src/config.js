
module.exports = {
  PORT: Number.parseInt(
    process.env.PORT || "8000",
    10
  ),

  REQUEST_TIMEOUT_MS: Math.min(
    Math.max(
      Number.parseInt(
        process.env.REQUEST_TIMEOUT_MS || "10000",
        10
      ),
      1000
    ),
    20000
  ),

  MAX_HTML_BYTES: 3 * 1024 * 1024,

  MAX_URL_LENGTH: 2048,

  MAX_REDIRECTS: 5
};
