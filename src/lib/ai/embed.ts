// Standalone on purpose (no "@/" imports) so scripts/seed.ts can import it directly.
import { env, pipeline, type FeatureExtractionPipeline } from "@huggingface/transformers";

/**
 * all-MiniLM-L6-v2 (384-dim) running locally via ONNX. Free, open-source, no API
 * key. Weights are downloaded once from the public Hugging Face hub and cached.
 */
const MODEL = "Xenova/all-MiniLM-L6-v2";

// Serverless filesystems are read-only except /tmp.
env.cacheDir = process.env.HF_CACHE_DIR ?? (process.env.VERCEL ? "/tmp/hf" : "./.cache/hf");

let extractor: Promise<FeatureExtractionPipeline> | null = null;

function load() {
  extractor ??= pipeline("feature-extraction", MODEL, { dtype: "q8" }) as Promise<FeatureExtractionPipeline>;
  return extractor;
}

/** Normalised embedding, so cosine similarity is just a dot product. */
export async function embed(text: string): Promise<number[]> {
  const model = await load();
  const out = await model(text, { pooling: "mean", normalize: true });
  return Array.from(out.data as Float32Array);
}

export async function embedMany(texts: string[]): Promise<number[][]> {
  const out: number[][] = [];
  for (const t of texts) out.push(await embed(t));
  return out;
}
