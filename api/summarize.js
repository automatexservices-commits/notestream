import { summarizeVideoSegment, toHttpError } from "../server/summarize.mjs";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const result = await summarizeVideoSegment(req.body, process.env.OPENAI_API_KEY);
    return res.status(200).json(result);
  } catch (error) {
    console.error(error);
    const httpError = toHttpError(error);
    return res.status(httpError.status).json({ error: httpError.error });
  }
}
