import { useState } from "react";
import { EmailAuthProvider, browserPopupRedirectResolver, linkWithCredential, linkWithPopup } from "firebase/auth";
import GoogleLogo from "@/components/icons/GoogleLogo";
import { CenterMorphModal, CenterMorphModalContent } from "@/components/motion/center-morph-modal";
import { Input } from "@/components/motion/input";
import { toast } from "@/components/motion/animated-toast-stack/toast-store";
import { googleProvider } from "@/firebase";
import { useAuth } from "@/hooks/useAuth";
import { authMessage } from "@/lib/auth-messages";

/** A guest is only known to this browser. Adding a way to sign in keeps the same player, with everything they did. */
export function KeepProgress() {
  const { state: { currentUser } } = useAuth();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(null);
  const [error, setError] = useState(null);

  const keep = async (name, link) => {
    setPending(name);
    setError(null);
    try {
      await link();
      await currentUser.getIdToken(true); // the page finds out they are no longer a guest from the new token
      toast.success("Saved. You can sign in anywhere now.");
    } catch (cause) {
      setError(authMessage(cause));
      setPending(null);
    }
  };
  const withEmail = (event) => {
    event.preventDefault();
    keep("email", () => linkWithCredential(currentUser, EmailAuthProvider.credential(email, password)));
  };

  return (
    <section className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-card/95 p-6">
      <div>
        <h2 className="text-lg font-medium">You are playing as a guest</h2>
        <p className="mt-1 text-pretty text-foreground/75">Your rating and races are lost when this browser forgets you.</p>
      </div>
      <button type="button" className="race-btn" onClick={() => setOpen(true)}>Keep them</button>
      <CenterMorphModal open={open} onOpenChange={setOpen}>
        <CenterMorphModalContent ariaLabel="Keep your progress">
          <div className="grid gap-5 p-6">
            <h2 className="pr-10 text-xl font-medium">Keep your progress</h2>
            <button type="button" className="race-btn" data-quiet disabled={Boolean(pending)} onClick={() => keep("google", () => linkWithPopup(currentUser, googleProvider, browserPopupRedirectResolver))}>
              <GoogleLogo className="size-5" />{pending === "google" ? "Opening Google" : "Use Google"}
            </button>
            <form onSubmit={withEmail} className="grid gap-4">
              <Input label="Or use your email" type="email" name="email" autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={email} onChange={setEmail} required />
              <Input label="Choose a password" type="password" name="password" autoComplete="new-password" minLength={6} value={password} onChange={setPassword} required />
              <p role="alert" className="min-h-6 text-pretty text-destructive">{error}</p>
              <button type="submit" className="race-btn" disabled={Boolean(pending)}>{pending === "email" ? "Saving" : "Save"}</button>
            </form>
          </div>
        </CenterMorphModalContent>
      </CenterMorphModal>
    </section>
  );
}
