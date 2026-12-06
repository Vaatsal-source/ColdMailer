import { Suspense } from "react";
import Sidebar from "@/components/app/Sidebar";
import { requireUser } from "@/lib/data";

async function SidebarWithUser() {
  const user = await requireUser();
  return <Sidebar email={user.email} />;
}

export default function ToolLayout({ children }: LayoutProps<"/app">) {
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <Suspense fallback={<aside className="md:w-64" />}>
        <SidebarWithUser />
      </Suspense>
      <main className="flex-1 px-6 py-10 md:px-12">
        <div className="mx-auto max-w-5xl">{children}</div>
      </main>
    </div>
  );
}
