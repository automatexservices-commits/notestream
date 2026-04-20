import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { summarizeVideoSegment, toHttpError } from "./summarize.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, ".env") });

const app = express();
const port = Number(process.env.PORT || 3001);

app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.post("/api/summarize", async (req, res) => {
  try {
    const result = await summarizeVideoSegment(req.body, process.env.OPENAI_API_KEY);
    return res.json(result);
  } catch (error) {
    console.error(error);
    const httpError = toHttpError(error);
    return res.status(httpError.status).json({ error: httpError.error });
  }
});

app.listen(port, "127.0.0.1", () => {
  console.log(`Local API server running at http://127.0.0.1:${port}`);
});
