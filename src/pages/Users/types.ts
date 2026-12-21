import type { User } from "@/types";

export type StaffRole = "Admin" | "Manager" | "Cashier";

export type StaffFormData = {
  fullName: string;
  email: string;
  phoneNumber: string;
  role: StaffRole;
  password: string;
};

export type StaffFormErrors = {
  fullName: string;
  email: string;
  password: string;
};

export const ROLE_OPTIONS: StaffRole[] = ["Cashier", "Manager", "Admin"];

export const emptyStaffForm: StaffFormData = {
  fullName: "",
  email: "",
  phoneNumber: "",
  role: "Cashier",
  password: "",
};

export const emptyStaffErrors: StaffFormErrors = {
  fullName: "",
  email: "",
  password: "",
};

export function formFromUser(user: User): StaffFormData {
  return {
    fullName: user.fullName,
    email: user.email,
    phoneNumber: user.phoneNumber || "",
    role: user.role,
    password: "",
  };
}

// Password policy lives in the shared lib (used by auth pages too).
export { validatePassword } from "@/lib/validation";
