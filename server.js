require("dotenv").config();
const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const https = require("https");

const app = express();
const PORT = process.env.PORT || 3000;
const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const CHAT_ID = process.env.TELEGRAM_CHAT_ID;
const uploadDir = path.join(__dirname, "tmp_uploads");
fs.mkdirSync(uploadDir, { recursive: true });

const upload = multer({
  dest: uploadDir,
  limits: { fileSize: 35 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === "video/webm" || file.mimetype === "video/mp4") cb(null, true);
    else cb(new Error("Only video files are accepted"));
  }
});

app.use(express.static(path.join(__dirname, "public")));

function telegramUpload(filePath, originalName, caption) {
  return new Promise((resolve, reject) => {
    const boundary = "----BanRemovalBoundary" + Date.now();
    const fileName = path.basename(originalName || "selfie-video.webm");
    const fileData = fs.readFileSync(filePath);
    const prefix = Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="chat_id"\r\n\r\n${CHAT_ID}\r\n` +
      `--${boundary}\r\nContent-Disposition: form-data; name="caption"\r\n\r\n${caption}\r\n` +
      `--${boundary}\r\nContent-Disposition: form-data; name="video"; filename="${fileName}"\r\nContent-Type: video/webm\r\n\r\n`
    );
    const suffix = Buffer.from(`\r\n--${boundary}--\r\n`);
    const body = Buffer.concat([prefix, fileData, suffix]);
    const req = https.request({
      hostname: "api.telegram.org",
      path: `/bot${BOT_TOKEN}/sendVideo`,
      method: "POST",
      headers: {
        "Content-Type": `multipart/form-data; boundary=${boundary}`,
        "Content-Length": body.length
      }
    }, (res) => {
      let response = "";
      res.on("data", chunk => response += chunk);
      res.on("end", () => {
        try {
          const parsed = JSON.parse(response);
          if (parsed.ok) resolve(parsed);
          else reject(new Error(parsed.description || "Telegram upload failed"));
        } catch {
          reject(new Error("Unexpected Telegram response"));
        }
      });
    });
    req.on("error", reject);
    req.write(body);
    req.end();
  });
}

app.post("/api/submit", upload.single("video"), async (req, res) => {
  if (!BOT_TOKEN || !CHAT_ID) {
    if (req.file) fs.unlink(req.file.path, () => {});
    return res.status(500).json({ error: "Telegram is not configured on the server." });
  }
  if (!req.body || req.body.consent !== "yes" || !req.file) {
    if (req.file) fs.unlink(req.file.path, () => {});
    return res.status(400).json({ error: "Please agree to recording and sharing, then record a video." });
  }

  try {
    await telegramUpload(req.file.path, req.file.originalname, "BANREMOVAL — فيديو سيلفي مرسل بموافقة صاحبه للتقييم.");
    res.json({ success: true, message: "تم تجهيز طلبك بنجاح ❤️ انتظر نتيجة التقييم." });
  } catch (err) {
    console.error("Telegram send failed:", err.message);
    res.status(502).json({ error: "تعذّر إرسال الفيديو. حاول مرة أخرى لاحقًا." });
  } finally {
    fs.unlink(req.file.path, () => {});
  }
});

app.get("/health", (_req, res) => res.json({ status: "ok" }));

app.use((err, _req, res, _next) => {
  console.error(err.message);
  res.status(400).json({ error: err.message || "Upload error" });
});

app.listen(PORT, () => console.log(`BANREMOVAL running on port ${PORT}`));
