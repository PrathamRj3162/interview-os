import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import { Sprite } from "@/components/pixel/sprite";

export default function NotFound() {
  return (
    <main className="lcd grid min-h-dvh place-items-center px-4 text-center">
      <div>
        <Sprite name="ghost" size={72} className="mx-auto text-accent" />
        <p className="counter mt-6 text-2xl text-accent">404</p>
        <h1 className="page-title mt-2">Page not found</h1>
        <p className="mt-2 text-muted">This level doesn&apos;t exist, or it was moved.</p>
        <Link href="/" className={buttonClasses("secondary", "md", "mt-6")}>Go home</Link>
      </div>
    </main>
  );
}
