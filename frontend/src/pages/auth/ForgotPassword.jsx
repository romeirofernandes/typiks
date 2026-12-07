import { useState } from "react";
import { sendPasswordResetEmail } from "firebase/auth";
import { useNavigate } from "react-router-dom";
import { auth } from "@/firebase";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import AuthPageLayout from "@/components/layout/auth-page-layout";

const ForgotPassword = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  const handleSendReset = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      await sendPasswordResetEmail(auth, email, {
        url: `${window.location.origin}/signin`,
      });
      setSent(true);
    } catch (sendError) {
      if (sendError?.code === "auth/invalid-email") {
        setError("Please enter a valid email address.");
      } else if (sendError?.code === "auth/too-many-requests") {
        setError("Too many requests. Please wait a bit and try again.");
      } else {
        console.error("Password reset request failed:", sendError);
        setError(
          "Something went wrong sending the reset link. Please try again."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthPageLayout backTo={-1}>
            <Card>
              <CardHeader>
                <CardTitle>Forgot your password?</CardTitle>
                <CardDescription>
                  {sent
                    ? "Check your inbox for the reset link"
                    : "Enter your email and we'll send you a link to reset your password"}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {sent ? (
                  <div className="space-y-4">
                    <p className="text-sm text-muted-foreground">
                      If an account exists for{" "}
                      <span className="font-semibold text-foreground">
                        {email}
                      </span>
                      , a password reset link is on its way. Click the link in
                      the email to set a new password, then sign in.
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Didn&apos;t see it? Check your spam or junk folder too.
                    </p>
                    <Button
                      type="button"
                      className="w-full"
                      onClick={() => navigate("/signin")}
                    >
                      Back to login
                    </Button>
                  </div>
                ) : (
                  <form onSubmit={handleSendReset} className="space-y-4">
                    <div className="grid gap-3">
                      <Label htmlFor="forgot-email">Email</Label>
                      <Input
                        id="forgot-email"
                        type="email"
                        autoComplete="email"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        placeholder="m@example.com"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          setError("");
                        }}
                        required
                      />
                      {/* reserved line: an error landing after submit doesn't push the button */}
                      <p role="alert" className="min-h-4 text-xs text-destructive">
                        {error}
                      </p>
                    </div>
                    <Button
                      type="submit"
                      className="w-full"
                      disabled={loading}
                    >
                      {loading ? <Spinner className="size-4" /> : null}
                      {loading ? "Sending..." : "Send reset link"}
                    </Button>
                  </form>
                )}
              </CardContent>
            </Card>
    </AuthPageLayout>
  );
};

export default ForgotPassword;
