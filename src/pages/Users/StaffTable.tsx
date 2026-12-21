import { Button } from "@/components/ui/button";
import { BadgePill } from "@/components/common/BadgePill";
import { DataTable } from "@/components/common/DataTable";
import { Edit, KeyRound, Trash2 } from "lucide-react";
import type { User } from "@/types";
import {
  ADMIN_ACCOUNT_DEACTIVATE_BLOCKED_MESSAGE,
  ADMIN_ACCOUNT_EDIT_BLOCKED_MESSAGE,
  canDeactivateStaff,
  canEditStaff,
  getStoredRole,
} from "@/lib/roles";

type StaffTableProps = {
  users: User[];
  loading: boolean;
  onEdit: (user: User) => void;
  onDeactivate: (id: number) => void;
  onResetLink: (user: User) => void;
};

export function StaffTable({
  users,
  loading,
  onEdit,
  onDeactivate,
  onResetLink,
}: StaffTableProps) {
  const currentRole = getStoredRole();
  const columns = [
    {
      key: "fullName",
      accessor: "fullName" as keyof User,
      header: "Name",
      render: (u: User) => (
        <div>
          <p className="font-medium">{u.fullName}</p>
          <p className="text-xs text-muted-foreground">{u.email}</p>
        </div>
      ),
    },
    {
      key: "role",
      accessor: "role" as keyof User,
      header: "Role",
      render: (u: User) => (
        <BadgePill
          tone={
            u.role === "Admin"
              ? "danger"
              : u.role === "Manager"
                ? "info"
                : "success"
          }
        >
          {u.role}
        </BadgePill>
      ),
    },
    {
      key: "employeeId",
      accessor: "employeeId" as keyof User,
      header: "Employee ID",
      render: (u: User) => (
        <span className="text-sm text-muted-foreground">
          {u.employeeId || "—"}
        </span>
      ),
    },
    {
      key: "status",
      accessor: "isActive" as keyof User,
      header: "Status",
      render: (u: User) =>
        u.isActive ? (
          <BadgePill tone="success">Active</BadgePill>
        ) : (
          <BadgePill tone="neutral">Inactive</BadgePill>
        ),
    },
    {
      key: "actions",
      accessor: "id" as keyof User,
      header: "",
      render: (user: User) => {
        // BUG-01 defense-in-depth: non-Admins cannot edit/deactivate Admin
        // accounts (role/password changes are Admin-only; backend also rejects).
        const editDisabled = !canEditStaff(currentRole, user.role);
        const deactivateDisabled = !canDeactivateStaff(currentRole, user.role);
        return (
        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onEdit(user)}
            disabled={editDisabled}
            title={
              editDisabled
                ? ADMIN_ACCOUNT_EDIT_BLOCKED_MESSAGE
                : undefined
            }
            aria-label={
              editDisabled ? ADMIN_ACCOUNT_EDIT_BLOCKED_MESSAGE : "Edit staff"
            }
          >
            <Edit className="h-4 w-4" />
          </Button>
          {user.isActive && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onResetLink(user)}
              disabled={editDisabled}
              title={
                editDisabled
                  ? ADMIN_ACCOUNT_EDIT_BLOCKED_MESSAGE
                  : "Copy password reset link"
              }
              aria-label={
                editDisabled
                  ? ADMIN_ACCOUNT_EDIT_BLOCKED_MESSAGE
                  : "Copy password reset link"
              }
            >
              <KeyRound className="h-4 w-4" />
            </Button>
          )}
          {user.isActive && (
            <Button
              variant="outline"
              size="sm"
              className="text-red-500"
              onClick={() => onDeactivate(user.id)}
              disabled={deactivateDisabled}
              title={
                deactivateDisabled
                  ? ADMIN_ACCOUNT_DEACTIVATE_BLOCKED_MESSAGE
                  : undefined
              }
              aria-label={
                deactivateDisabled
                  ? ADMIN_ACCOUNT_DEACTIVATE_BLOCKED_MESSAGE
                  : "Deactivate staff"
              }
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
        </div>
        );
      },
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={users}
      loading={loading}
      emptyMessage="No staff accounts found."
    />
  );
}