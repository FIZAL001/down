
const express = require("express");

const routes = require("./routes/tiktok");
const errorHandler = require("./middleware/errorHandler");

const app = express();

app.disable("x-powered-by");

app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");

  res.setHeader(
    "Access-Control-Allow-Methods",
    "GET, OPTIONS"
  );

  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type"
  );

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  next();
});

app.use(
  express.json({
    limit: "8kb",
    strict: true
  })
);

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    service: "tiktok-downloader-multimethod",
    version: "2.0.0",
    status: "ready"
  });
});

app.use("/api/download", routes);

app.use((_req, res) => {
  res.status(404).json({
    ok: false,
    error: "Endpoint tidak ditemukan."
  });
});

app.use(errorHandler);

module.exports = app;
