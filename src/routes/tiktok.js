
const express = require("express");

const {
  validateTikTokUrl
} = require("../utils/validator");

const {
  downloadTikTok
} = require("../services/tiktok");

const router = express.Router();

router.get("/tiktok", async (req, res, next) => {
  try {
    const checked = validateTikTokUrl(req.query.url);

    if (!checked.ok) {
      return res.status(400).json({
        ok: false,
        error: checked.error
      });
    }

    const result = await downloadTikTok(checked.url);

    return res.status(200).json({
      ok: true,
      platform: "tiktok",
      message: "success",
      result
    });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
