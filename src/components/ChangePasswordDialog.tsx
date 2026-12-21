import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ModalShell } from "@/components/dialogs/ModalShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/forms/form-field";
import { authService } from "@/services/auth.service";
import { getApiErrorMessage } from "@/lib/apiError";
import { validatePassword } from "@/pages/Users/types";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

type Props = {
  open: boolean;
  onClose: () => void;
};

export function ChangePasswordDialog({ open, onClose }: Props) {
  const navigate = useNavigate();
  const { logout } = useAuth();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const reset = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirm("");
    setError("");
  };

  const close = () => {
    if (saving) return;
    reset();
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const policyError = validatePassword(newPassword, true);
    if (policyError) {
      setError(policyError);
      return;
    }
    if (newPassword !== confirm) {
      setError("New passwords do not match.");
      return;
    }

    setSaving(true);
    try {
      await authService.changePassword(currentPassword, newPassword);
      toast.success("Password changed. Please sign in again.");
      // All sessions were revoked server-side - re-login is required.
      logout();
      navigate("/login", { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, "Could not change the password."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open={open}
      title="Change password"
      description="Enter your current password, then choose a new one."
      onClose={close}
      className="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error ? (
          <div
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </div>
        ) : null}

        <FormField label="Current password">
          <Input
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </FormField>

        <FormField
          label="New password"
          description="Minimum 8 characters and at least one lowercase letter."
        >
          <Input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            autoComplete="new-password"
            required
          />
        </FormField>

        <FormField label="Confirm new password">
          <Input
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
            required
          />
        </FormField>

        <div className="flex gap-3 pt-1">
          <Button type="submit" className="flex-1" disabled={saving}>
            {saving ? "Saving…" : "Change password"}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            onClick={close}
            disabled={saving}
          >
            Cancel
          </Button>
        </div>
      </form>
    </ModalShell>
  );
}
