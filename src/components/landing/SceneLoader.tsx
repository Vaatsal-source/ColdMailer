"use client";

import dynamic from "next/dynamic";

// WebGL only runs in the browser; keep three.js out of the server bundle.
const HeroScene = dynamic(() => import("./HeroScene"), { ssr: false });

export default function SceneLoader() {
  return <HeroScene />;
}
