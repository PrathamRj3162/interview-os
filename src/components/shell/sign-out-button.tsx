import { LogOut } from "lucide-react";
import { signOut } from "@/app/actions/auth";
import { buttonClasses } from "@/components/ui/button";

/** One sign-out control for every signed-in surface (landing, onboarding, legal pages, app shell). */
export function SignOutButton({ iconOnly = false }: { iconOnly?: boolean }) {
  return (
    <form action={signOut}>
      <button
        type="submit"
        aria-label="Sign out"
        className={iconOnly ? "grid size-9 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-text" : buttonClasses("ghost", "sm")}
      >
        <LogOut className="size-4" aria-hidden />
        {!iconOnly && <span>Sign out</span>}
      </button>
    </form>
  );
}
