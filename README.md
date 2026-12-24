# TikTok Downloader Backend — V2

Express + Node.js 18+ CommonJS API. Designed to run locally in Termux and deploy as a Vercel serverless function.

## Scope and limitations

This project reads publicly accessible TikTok page metadata, embedded public page data, and TikTok's public oEmbed metadata endpoint. It does not call third-party downloader APIs and does not bypass login, access controls, DRM, signatures, or rate limits. A media URL is returned only when a URL is directly exposed in the public page data and hosted on a TikTok/TikTok CDN domain. Otherwise `result.link` is `null`; no URL is guessed. TikTok may change its page structure or restrict automated access, so successful extraction is not guaranteed.

## Requirements

- Node.js 18+ and npm.
- Internet connection.

## Termux setup

Keep the project in Termux's private home directory, not `/storage/emulated/0`, because Android shared storage does not support the symlinks npm may need.

```bash
pkg update
pkg install nodejs-lts
cd ~/tiktok-downloader-v2
npm install
npm start
```

Server: `http://127.0.0.1:8000`. Optional port: `PORT=8080 npm start`.

## Test in Chrome

Health:
`http://127.0.0.1:8000/api/health`

Downloader:
`http://127.0.0.1:8000/api/download/tiktok?url=https%3A%2F%2Fvt.tiktok.com%2FZSGTUa5Ut%2F`

Keep Termux server running while testing in Chrome.

## API response

Success:
```json
{
  "ok": true,
  "platform": "tiktok",
  "message": "success",
  "result": {
    "id": null,
    "title": null,
    "thumbnail": null,
    "duration": null,
    "author": { "username": null, "nickname": null, "avatar": null },
    "statistic": {
      "play_count": null,
      "like_count": null,
      "share_count": null,
      "comment_count": null
    },
    "music": { "title": null, "author": null },
    "link": null,
    "media_note": "..."
  }
}
```
The values above illustrate the schema only; they are not a sample result from a real TikTok video.

## GitHub

```bash
git init
git add .
git commit -m "TikTok downloader backend v2"
git branch -M main
git remote add origin https://github.com/USERNAME/tiktok-downloader-v2.git
git push -u origin main
```

## Vercel

1. Push the repository to GitHub.
2. Import it in Vercel; choose Other as framework preset.
3. No build command or output directory is required.
4. Deploy and test `/api/health` and `/api/download/tiktok?url=...`.

`api/index.js` exports the Express app. `vercel.json` rewrites `/api/*` to the serverless entry point; the serverless file does not call `listen()`.

## Errors

- 400: invalid URL or redirect host rejected.
- 404: video missing or removed.
- 502: TikTok restriction, unexpected response, or unavailable metadata.
- 504: upstream timeout.
- 500: unexpected internal error.

## Checks

Run `npm run check` for JavaScript syntax checks. This does not prove live TikTok extraction. Test a publicly accessible video URL separately; extraction can vary by video, region, and TikTok response.
