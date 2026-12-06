import { Suspense } from "react";
import BackgroundForm from "@/components/app/BackgroundForm";
import { EMPTY_FACTS, getProfile, requireUser } from "@/lib/data";

export default function BackgroundPage() {
  return (
    <Suspense fallback={<p className="text-white/40">Loading…</p>}>
      <Loaded />
    </Suspense>
  );
}

async function Loaded() {
  const user = await requireUser();
  const profile = await getProfile(user.id);
  const accountName = user.name && !user.name.includes("@") ? user.name : "";
  return <BackgroundForm initial={profile?.facts ?? EMPTY_FACTS} initialName={profile?.displayName ?? accountName} />;
}
