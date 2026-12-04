import { Logo } from "@/components/logo";
import { HeroSkyline } from "@/components/marketing/hero-skyline";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative isolate flex min-h-dvh flex-col px-4">
      <div className="absolute inset-0 -z-10"><HeroSkyline /></div>
      <header className="mx-auto flex w-full max-w-6xl items-center py-5">
        <Logo />
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center pb-24">
        <div className="rounded-[var(--radius-xl)] border border-border-strong bg-surface p-6 shadow-[6px_6px_0_0_rgb(0_0_0/0.45)] sm:p-8">{children}</div>
      </main>
    </div>
  );
}
