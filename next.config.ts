import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Native / worker-based packages must not be bundled.
  serverExternalPackages: ["@huggingface/transformers", "onnxruntime-node", "onnxruntime-web", "sharp", "pdf-parse", "pdfjs-dist", "@napi-rs/canvas"],
  // Next's file tracer can't see packages that load native binaries or workers
  // dynamically, so without these the deployed function would ship without the model
  // runtime or the PDF worker. onnxruntime-node ships binaries for every OS (288 MB), so
  // include only its JS and the Linux build that Vercel runs: excludes don't apply to
  // explicitly included files, and the full package would blow the 250 MB function limit.
  outputFileTracingIncludes: {
    "/api/profile": [
      "./node_modules/onnxruntime-node/package.json",
      "./node_modules/onnxruntime-node/dist/**/*",
      "./node_modules/onnxruntime-node/bin/napi-v6/linux/**/*",
      "./node_modules/onnxruntime-common/**/*",
      "./node_modules/pdf-parse/**/*",
      // pdf-parse loads @napi-rs/canvas at import time and that package picks its native
      // build by platform name at runtime, which the tracer can't follow. Without these the
      // function crashes with a 500 on Vercel (reproduced locally by hiding the module).
      "./node_modules/@napi-rs/canvas/**/*",
      "./node_modules/@napi-rs/canvas-linux-x64-gnu/**/*",
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
