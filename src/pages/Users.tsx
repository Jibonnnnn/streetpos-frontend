import { useState, useEffect } from "react";
import { usersService } from "@/services/users.service";
import type { User } from "@/types";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout";
import { StaffTable, StaffFormModal } from "./Users/index";
import {
  ADMIN_ACCOUNT_DEACTIVATE_BLOCKED_MESSAGE,
  ADMIN_ACCOUNT_EDIT_BLOCKED_MESSAGE,
  STAFF_NOT_FOUND_MESSAGE,
  canDeactivateStaff,
  getStoredRole,
  isCurrentAdmin,
} from "@/lib/roles";
import { getApiErrorMessage } from "@/lib/apiError";
import { authService } from "@/services/auth.service";

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const res = await usersService.getUsers();
      const list = (res.data ?? []) as any[];
      setUsers(
        list.map((u) => ({
          ...u,
          id: Number(u.id ?? u.Id ?? u.userId ?? 0),
          fullName: u.fullName ?? u.FullName ?? "",
          email: u.email ?? u.Email ?? "",
          role: u.role ?? u.Role ?? "Cashier",
          isActive: u.isActive ?? u.IsActive ?? true,
          employeeId: u.employeeId ?? u.EmployeeId,
          phoneNumber: u.phoneNumber ?? u.PhoneNumber,
        })),
      );
    } catch (err) {
      console.error(err);
      toast.error("Failed to load staff");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const openCreate = () => {
    setEditingUser(null);
    setShowModal(true);
  };

  const openEdit = (user: User) => {
    setEditingUser(user);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingUser(null);
  };

  const handleResetLink = async (user: User) => {
    // Fail closed: same policy as the table (Admin-only credential action).
    if (!isCurrentAdmin()) {
      toast.error(ADMIN_ACCOUNT_EDIT_BLOCKED_MESSAGE);
      return;
    }
    try {
      const res = await authService.createResetLink(user.id);
      const url = res.data.resetUrl;
      try {
        await navigator.clipboard.writeText(url);
        toast.success(
          "Reset link copied to clipboard. Send it to the staff member.",
        );
      } catch {
        // Clipboard may be unavailable (permissions/insecure context).
        window.prompt("Copy this reset link and send it to the staff member:", url);
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to create reset link."));
    }
  };

  const handleDeactivate = async (id: number) => {
    // Defense-in-depth: non-Admins cannot deactivate Admin accounts.
    // Fail closed: if the target isn't in the local list (stale/tampered
    // call), don't hit the API at all.
    const target = users.find((u) => u.id === id);
    if (!target) {
      toast.error(STAFF_NOT_FOUND_MESSAGE);
      return;
    }
    if (!canDeactivateStaff(getStoredRole(), target.role)) {
      toast.error(ADMIN_ACCOUNT_DEACTIVATE_BLOCKED_MESSAGE);
      return;
    }

    if (!confirm("Are you sure you want to deactivate this staff member?"))
      return;

    try {
      await usersService.deactivateUser(id);
      toast.success("Staff member has been deactivated.");
      fetchUsers();
    } catch (err) {
      toast.error(
        getApiErrorMessage(err, "Failed to deactivate staff member."),
      );
    }
  };

  return (
    <div className="space-y-6 p-4 md:p-6">
      <PageHeader
        title="Staff Management"
        description="Create and manage staff accounts, roles, and passwords."
        actions={
          <Button onClick={openCreate}>
            <Plus className="mr-2 h-4 w-4" /> Add New Staff
          </Button>
        }
      />

      <StaffTable
        users={users}
        loading={loading}
        onEdit={openEdit}
        onDeactivate={handleDeactivate}
        onResetLink={handleResetLink}
      />

      <StaffFormModal
        open={showModal}
        user={editingUser}
        onClose={closeModal}
        onSaved={fetchUsers}
      />
    </div>
  );
}