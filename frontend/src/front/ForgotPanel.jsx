import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Key } from "@/components/ui/key";

/** Asks for the address and sends the link. Says the same thing whether or not anyone uses that address. */
export function ForgotPanel({ actions }) {
  const { state } = useLocation();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const { pending, error, clearError } = actions;
  const submit = async (event) => {
    event.preventDefault();
    setSent(await actions.forgot({ email }));
  };

  return (
    <div className="front-auth">
      <h1 className="front-auth-title">{sent ? "Check your email" : "Get a new password"}</h1>
      <p className="front-swap">
        {sent ? `If ${email} plays here, a link to choose a new password is on its way. It can end up in spam.` : "We send you a link to choose a new one."}
      </p>
      {sent ? (
        <div className="front-form">
          <Link className="front-btn front-btn-main" to="/signin" state={state}>Back to sign in <Key k="Enter" /></Link>
          <button type="button" className="front-btn front-btn-soft" onClick={() => setSent(false)}>Use another email <Key k="E" /></button>
        </div>
      ) : (
        <form onSubmit={submit} className="front-form">
          <label className="front-field">
            <span>Email</span>
            <input type="email" name="email" autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={email} onChange={(event) => { setEmail(event.target.value); if (error) clearError(); }} required />
          </label>
          <button type="submit" className="front-btn front-btn-main" disabled={Boolean(pending)}>{pending === "forgot" ? "Sending" : "Send the link"} <Key k="Enter" /></button>
          <p role="alert" className="front-error">{error}</p>
        </form>
      )}
    </div>
  );
}
