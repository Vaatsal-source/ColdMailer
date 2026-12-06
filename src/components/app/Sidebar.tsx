"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRouter } from "next/navigation";
import { FileText, Users, Send, BarChart3, CalendarDays, UserRound, LogOut } from "lucide-react";
import { authClient } from "@/lib/auth/client";
import Logo from "@/components/Logo";

const STEPS = [
  { href: "/app/background", label: "Background", icon: FileText },
  { href: "/app/people", label: "People", icon: Users },
  { href: "/app/review", label: "Review & send", icon: Send },
  { href: "/app/outreach", label: "Outreach", icon: BarChart3 },
];

const TOOLS = [
  { href: "/app/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/app/profile", label: "Profile", icon: UserRound },
];

export default function Sidebar({ email }: { email?: string }) {
  const path = usePathname();
  const router = useRouter();

  async function signOut() {
    await authClient.signOut();
    router.push("/");
    router.refresh();
  }

  const isActive = (href: string) =>
    path === href || path.startsWith(`${href}/`) || (href === "/app/people" && path.startsWith("/app/people"));

  return (
    <aside className="flex shrink-0 flex-col border-b border-line md:w-64 md:border-b-0 md:border-r">
      <Link href="/" className="px-6 py-6" aria-label="Back to home">
        <Logo />
      </Link>
      <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:pb-0" aria-label="Steps">
        {STEPS.map(({ href, label, icon: Icon }, i) => (
          <Link
            key={href}
            href={href}
            aria-current={isActive(href) ? "page" : undefined}
            className={`flex items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm transition ${
              isActive(href) ? "bg-white/10 text-white" : "text-white/55 hover:bg-white/5 hover:text-white"
            }`}
          >
            <span className="serif w-5 text-ember">{i + 1}</span>
            <Icon className="size-4" />
            {label}
          </Link>
        ))}
      </nav>
      <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:pt-3" aria-label="Calendar and profile">
        {TOOLS.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={isActive(href) ? "page" : undefined}
            className={`flex items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm transition ${
              isActive(href) ? "bg-white/10 text-white" : "text-white/55 hover:bg-white/5 hover:text-white"
            }`}
          >
            <span className="w-5" aria-hidden />
            <Icon className="size-4" />
            {label}
          </Link>
        ))}
      </nav>
      <div className="mt-auto hidden space-y-3 p-4 md:block">
        <div className="glass rounded-2xl p-4 text-xs leading-relaxed text-white/60">
          <p className="eyebrow mb-1 text-glow">Safe mode</p>
          Emails can only be sent to your own signed-in address.
        </div>
        {email && (
          <button onClick={signOut} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs text-white/50 transition hover:bg-white/5 hover:text-white">
            <LogOut className="size-3.5 shrink-0" />
            <span className="truncate">Sign out · {email}</span>
          </button>
        )}
      </div>
    </aside>
  );
}
