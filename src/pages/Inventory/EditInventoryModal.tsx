import { useEffect, useState } from "react";
import { ModalShell } from "@/components/dialogs/ModalShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/forms/form-field";
import { inventoryService } from "@/services/inventory.service";
import { getApiErrorMessage } from "@/lib/apiError";
import { toast } from "sonner";
import type { InventoryItemResponse } from "@/types";

type Props = {
  item: InventoryItemResponse | null;
  onClose: () => void;
  onUpdated: () => void;
};

type EditForm = {
  name: string;
  description: string;
  unit: string;
  reorderPoint: string;
  reorderQuantity: string;
};

const toForm = (item: InventoryItemResponse): EditForm => ({
  name: item.name ?? "",
  description: item.description ?? "",
  unit: item.unit ?? "unit",
  reorderPoint: String(item.reorderPoint ?? 0),
  reorderQuantity: String(item.reorderQuantity ?? 0),
});

/**
 * Corrects item DETAILS only (name/unit/reorder/description). Stock changes
 * go through Adjust so the inventory ledger stays complete.
 */
export function EditInventoryModal({ item, onClose, onUpdated }: Props) {
  const [form, setForm] = useState<EditForm | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(item ? toForm(item) : null);
  }, [item]);

  if (!item || !form) return null;

  const update = (patch: Partial<EditForm>) =>
    setForm((prev) => (prev ? { ...prev, ...patch } : prev));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!form.name.trim()) {
      toast.error("Name is required");
      return;
    }
    const reorderPoint = Number(form.reorderPoint);
    const reorderQuantity = Number(form.reorderQuantity);
    if (!Number.isFinite(reorderPoint) || reorderPoint < 0) {
      toast.error("Reorder point must be zero or more");
      return;
    }
    if (!Number.isFinite(reorderQuantity) || reorderQuantity <= 0) {
      toast.error("Reorder quantity must be greater than zero");
      return;
    }

    try {
      setSaving(true);
      await inventoryService.updateInventoryItem(item.id, {
        name: form.name.trim(),
        description: form.description.trim() || null,
        unit: form.unit.trim() || "unit",
        reorderPoint,
        reorderQuantity,
      });
      toast.success("Inventory item updated");
      onUpdated();
      onClose();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to update inventory item"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open={!!item}
      title={`Edit ${item.name}`}
      description="Correct the item details. Stock changes go through Adjust so they're logged."
      onClose={onClose}
      className="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField label="Name">
          <Input
            value={form.name}
            onChange={(e) => update({ name: e.target.value })}
            required
          />
        </FormField>

        <FormField label="Description (optional)">
          <Input
            value={form.description}
            onChange={(e) => update({ description: e.target.value })}
          />
        </FormField>

        <div className="grid gap-4 sm:grid-cols-3">
          <FormField label="Unit">
            <Input
              value={form.unit}
              onChange={(e) => update({ unit: e.target.value })}
            />
          </FormField>
          <FormField label="Reorder point">
            <Input
              type="number"
              min={0}
              step="any"
              value={form.reorderPoint}
              onChange={(e) => update({ reorderPoint: e.target.value })}
            />
          </FormField>
          <FormField label="Reorder quantity">
            <Input
              type="number"
              min={0}
              step="any"
              value={form.reorderQuantity}
              onChange={(e) => update({ reorderQuantity: e.target.value })}
            />
          </FormField>
        </div>

        <div className="flex gap-3 pt-1">
          <Button type="submit" className="flex-1" disabled={saving}>
            {saving ? "Saving…" : "Save changes"}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </Button>
        </div>
      </form>
    </ModalShell>
  );
}
