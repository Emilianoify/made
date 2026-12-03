"use client";

import { useState, useEffect, useCallback } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import PageHeader from "@/components/admin/page-header";
import ActiveBadge from "@/components/admin/products/active-badge";
import api from "@/lib/axios";
import { getApiErrorMessage } from "@/lib/api-error";
import { ERROR_MESSAGES } from "@/constants/error";
import { SUCCESS_MESSAGES } from "@/constants/success";
import type { Category } from "@/types/category";
import type { ApiResponse } from "@/types/api";

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [form, setForm] = useState({ name: "", slug: "", order: 0, active: true });
  const [autoSlug, setAutoSlug] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchCategories = useCallback(async () => {
    try {
      const res = await api.get<ApiResponse<Category[]>>("/categories");
      if (res.data.success) {
        setCategories(res.data.data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  function openCreate() {
    setEditing(null);
    setForm({ name: "", slug: "", order: categories.length, active: true });
    setAutoSlug(true);
    setError(null);
    setDialogOpen(true);
  }

  function openEdit(cat: Category) {
    setEditing(cat);
    setForm({ name: cat.name, slug: cat.slug, order: cat.order, active: cat.active });
    setAutoSlug(false);
    setError(null);
    setDialogOpen(true);
  }

  function handleNameChange(name: string) {
    setForm((prev) => ({
      ...prev,
      name,
      slug: autoSlug ? slugify(name) : prev.slug,
    }));
  }

  async function handleSubmit() {
    setError(null);
    setSubmitting(true);

    try {
      if (editing) {
        const res = await api.patch<ApiResponse<Category>>(
          `/categories/${editing.id}`,
          form
        );
        if (!res.data.success) {
          setError(res.data.error);
          return;
        }
      } else {
        const res = await api.post<ApiResponse<Category>>("/categories", form);
        if (!res.data.success) {
          setError(res.data.error);
          return;
        }
      }
      setDialogOpen(false);
      fetchCategories();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("¿Eliminar esta categoría? Se eliminarán todos sus productos.")) return;

    try {
      await api.delete(`/categories/${id}`);
      fetchCategories();
    } catch {
      alert(ERROR_MESSAGES.DELETE_ERROR);
    }
  }

  if (loading) {
    return <p className="text-muted-foreground">Cargando categorías...</p>;
  }

  return (
    <div>
      <PageHeader
        title="Categorías"
        description="Organizá el menú en categorías"
        action={
          <Button onClick={openCreate}>
            <Plus size={16} data-icon="inline-start" />
            Nueva categoría
          </Button>
        }
      />

      {/* Below md: one card per category; the table would scroll sideways */}
      <div className="flex flex-col gap-3 md:hidden">
        {categories.length === 0 && (
          <p className="rounded-lg border border-border py-8 text-center text-sm text-muted-foreground">
            No hay categorías. Creá la primera.
          </p>
        )}
        {categories.map((cat) => (
          <div
            key={cat.id}
            className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card p-4"
          >
            <div className="min-w-0">
              <p className="font-medium text-foreground">{cat.name}</p>
              <p className="truncate text-sm text-muted-foreground">{cat.slug}</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <ActiveBadge active={cat.active} activeLabel="Activa" inactiveLabel="Inactiva" />
              <Button
                variant="outline"
                size="icon-sm"
                aria-label={`Editar ${cat.name}`}
                onClick={() => openEdit(cat)}
              >
                <Pencil />
              </Button>
              <Button
                variant="destructive"
                size="icon-sm"
                aria-label={`Eliminar ${cat.name}`}
                onClick={() => handleDelete(cat.id)}
              >
                <Trash2 />
              </Button>
            </div>
          </div>
        ))}
      </div>

      <div className="hidden md:block border border-border rounded-lg overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16">Orden</TableHead>
              <TableHead>Nombre</TableHead>
              <TableHead>Slug</TableHead>
              <TableHead className="w-24">Estado</TableHead>
              <TableHead className="w-24 text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {categories.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                  No hay categorías. Creá la primera.
                </TableCell>
              </TableRow>
            )}
            {categories.map((cat) => (
              <TableRow key={cat.id}>
                <TableCell className="font-mono text-sm">{cat.order}</TableCell>
                <TableCell className="font-medium">{cat.name}</TableCell>
                <TableCell className="text-muted-foreground text-sm">{cat.slug}</TableCell>
                <TableCell>
                  <ActiveBadge active={cat.active} activeLabel="Activa" inactiveLabel="Inactiva" />
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-1">
                    <Button variant="ghost" size="icon-xs" onClick={() => openEdit(cat)}>
                      <Pencil size={14} />
                    </Button>
                    <Button variant="ghost" size="icon-xs" onClick={() => handleDelete(cat.id)}>
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing ? "Editar categoría" : "Nueva categoría"}
            </DialogTitle>
          </DialogHeader>

          <div className="flex flex-col gap-4 mt-2">
            {error && (
              <p className="text-sm text-destructive bg-destructive/10 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <div className="flex flex-col gap-2">
              <Label htmlFor="cat-name">Nombre</Label>
              <Input
                id="cat-name"
                value={form.name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="Ej. Hamburguesas"
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="cat-slug">Slug</Label>
              <Input
                id="cat-slug"
                value={form.slug}
                onChange={(e) => {
                  setAutoSlug(false);
                  setForm((prev) => ({ ...prev, slug: e.target.value }));
                }}
                placeholder="ej-hamburguesas"
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="cat-order">Orden</Label>
              <Input
                id="cat-order"
                type="number"
                min={0}
                value={form.order}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, order: Number(e.target.value) }))
                }
              />
            </div>

            <div className="flex items-center gap-3">
              <Switch
                checked={form.active}
                onCheckedChange={(active) =>
                  setForm((prev) => ({ ...prev, active }))
                }
              />
              <Label>Activa</Label>
            </div>

            <div className="flex justify-end gap-2 mt-2">
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={handleSubmit} disabled={submitting}>
                {submitting ? SUCCESS_MESSAGES.SAVING : "Guardar"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
