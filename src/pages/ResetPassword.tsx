import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authService } from "@/services/auth.service";
import { getApiErrorMessage } from "@/lib/apiError";
import { validatePassword } from "@/pages/Users/types";
import { ArrowLeft, KeyRound, Loader2 } from "lucide-react";

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const email = params.get("email") ?? "";
  const token = params.get("token") ?? "";

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const linkValid = useMemo(() => Boolean(email && token), [email, token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const policyError = validatePassword(password, true);
    if (policyError) {
      setError(policyError);
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      await authService.resetPassword(email, token, password);
      navigate("/login", { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, "Could not reset the password."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Reset password"
      description="Choose a new password for your staff account."
    >
      <div className="space-y-5">
        {!linkValid ? (
          <div
            role="alert"
            className="space-y-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            <p className="font-medium">This reset link is invalid.</p>
            <p>
              The link is missing its email or token. Ask your Manager or Admin
              to issue a new one from Staff Management.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Resetting for <span className="font-medium">{email}</span>
            </p>

            {error ? (
              <div
                role="alert"
                className="rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                {error}
              </div>
            ) : null}

            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="new-password">
                New password
              </label>
              <div className="relative rounded-2xl border border-border/70 bg-background shadow-sm transition-all focus-within:border-amber-300 focus-within:ring-2 focus-within:ring-amber-200/60">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="new-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-12 border-0 bg-transparent pl-10 shadow-none focus-visible:ring-0"
                  autoComplete="new-password"
                  required
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Minimum 8 characters and at least one lowercase letter.
              </p>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="confirm-password">
                Confirm new password
              </label>
              <Input
                id="confirm-password"
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="h-12 rounded-2xl"
                autoComplete="new-password"
                required
              />
            </div>

            <Button
              type="submit"
              className="h-12 w-full rounded-2xl text-base"
              disabled={loading}
            >
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {loading ? "Resetting..." : "Reset password"}
            </Button>
          </form>
        )}

        <Link
          to="/login"
          className="flex items-center justify-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to sign in
        </Link>
      </div>
    </AuthShell>
  );
}
