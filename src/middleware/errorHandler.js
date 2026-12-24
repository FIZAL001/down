
const {
  ServiceError
} = require("../services/tiktok");

module.exports = function errorHandler(
  error,
  _req,
  res,
  _next
) {
  if (res.headersSent) return;

  if (error instanceof ServiceError) {
    return res.status(error.status).json({
      ok: false,
      error: error.message
    });
  }

  console.error(
    "Unhandled API error:",
    error && error.message
      ? error.message
      : error
  );

  return res.status(500).json({
    ok: false,
    error: "Terjadi kesalahan internal pada server."
  });
};
