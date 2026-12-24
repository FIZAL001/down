const app = require("./src/app");
const { PORT } = require("./src/config");
const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`TikTok Downloader API listening at http://127.0.0.1:${PORT}`);
});
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
