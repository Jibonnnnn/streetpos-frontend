/** Matches Identity rules in Program.cs: min 8 chars, at least one lowercase. */
export function validatePassword(value: string, required: boolean): string {
  if (!value) {
    return required ? "Password is required" : "";
  }
  if (value.length < 8) {
    return "Password must be at least 8 characters";
  }
  if (!/[a-z]/.test(value)) {
    return "Password must contain at least one lowercase letter";
  }
  return "";
}

/** Policy + confirmation check for "new password" forms. */
export function validateNewPassword(
  password: string,
  confirm: string,
): string {
  const policyError = validatePassword(password, true);
  if (policyError) return policyError;
  if (password !== confirm) return "Passwords do not match.";
  return "";
}
