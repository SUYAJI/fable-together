"use client";
import { isDemoMode } from "@/lib/app-mode";
import { getClientServices } from "@/lib/services/client";

export function SignOutButton() {
  if (isDemoMode()) {
    return (
      <span className="pill border text-muted-foreground">
        Demo Mode
      </span>
    );
  }

  return (
    <button
      onClick={async () => {
        await getClientServices().auth.signOut();
        window.location.href = "/";
      }}
      className="pill border"
    >
      Sign out
    </button>
  );
}
