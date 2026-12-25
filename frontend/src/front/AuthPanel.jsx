import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import GoogleLogo from "@/components/icons/GoogleLogo";
import { Key } from "@/components/ui/key";

const COPY = {
  signin: { title: "Sign in", submit: "Sign in", busy: "Signing in" },
  signup: { title: "Create your account", submit: "Create account", busy: "Creating account" },
};

/** Sign in and sign up. Looks come from the --f-* vars on `.front`. */
export function AuthPanel({ mode, actions, username, onUsername }) {
  const { state } = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const { pending, error, clearError } = actions;
  const signup = mode === "signup";
  const copy = COPY[mode];

  const submit = (event) => {
    event.preventDefault();
    if (signup) actions.signUp({ email, password, username: username.trim() });
    else actions.signIn({ email, password });
  };
  const edit = (set) => (event) => {
    set(event.target.value);
    if (error) clearError();
  };

  return (
    <div className="front-auth">
      <h1 className="front-auth-title">{copy.title}</h1>
      <p className="front-swap">
        {signup ? "Already racing?" : "New here?"}{" "}
        <Link to={signup ? "/signin" : "/signup"} state={state}>
          {signup ? "Sign in" : "Create an account"} <Key k="N" />
        </Link>
      </p>

      <div className="front-quick">
        <button type="button" className="front-btn front-btn-soft" onClick={actions.google} disabled={Boolean(pending)} aria-label={pending === "google" ? undefined : "Continue with Google"}>
          <GoogleLogo />
          {pending === "google" ? "Opening" : "Google"} <Key k="G" />
        </button>
        <button type="button" className="front-btn front-btn-soft" onClick={actions.guest} disabled={Boolean(pending)}>
          {pending === "guest" ? "Getting you in" : "Play as guest"} <Key k="P" />
        </button>
      </div>

      <form onSubmit={submit} className="front-form">
        {signup ? (
          <label className="front-field">
            <span>Username</span>
            <input
              type="text"
              name="username"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              minLength={3}
              maxLength={24}
              value={username}
              onChange={edit(onUsername)}
              required
            />
          </label>
        ) : null}
        <label className="front-field">
          <span>Email</span>
          <input
            type="email"
            name="email"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={email}
            onChange={edit(setEmail)}
            required
          />
        </label>
        <div className="front-field">
          <div className="front-field-row">
            <label htmlFor="front-password">Password</label>
            {signup ? null : <Link to="/forgot-password">Forgot it? <Key k="F" /></Link>}
          </div>
          <div className="front-password">
            <input
              id="front-password"
              type={visible ? "text" : "password"}
              name="password"
              autoComplete={signup ? "new-password" : "current-password"}
              minLength={signup ? 6 : undefined}
              value={password}
              onChange={edit(setPassword)}
              required
            />
            <button type="button" aria-pressed={visible} onClick={() => setVisible((v) => !v)}>
              {visible ? "Hide" : "Show"} <Key k="S" />
            </button>
          </div>
        </div>
        <button type="submit" className="front-btn front-btn-main" disabled={Boolean(pending)}>
          {pending === mode ? copy.busy : copy.submit} <Key k="Enter" />
        </button>
        {/* space is reserved, so an error never moves the button */}
        <p role="alert" className="front-error">{error}</p>
      </form>
    </div>
  );
}
