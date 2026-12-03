"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { Plus, Pencil, Trash2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { Badge } from "@/components/ui/badge";
import PageHeader from "@/components/admin/page-header";
import ImageUpload from "@/components/admin/ImageUpload";
import ActiveBadge from "@/components/admin/products/active-badge";
import ProductMobileCard from "@/components/admin/products/product-mobile-card";
import { useImageUpload } from "@/hooks/useImageUpload";
import api from "@/lib/axios";
import { formatPrice } from "@/lib/format";
import { getApiErrorMessage } from "@/lib/api-error";
import { ERROR_MESSAGES } from "@/constants/error";
import { SUCCESS_MESSAGES } from "@/constants/success";
import type { Product } from "@/types/product";
import type { Category } from "@/types/category";
import type { ApiResponse } from "@/types/api";

// imageUrl / imagePublicId are owned by the upload hook, not this form
interface ProductForm {
  categoryId: string;
  name: string;
  description: string;
  price: string;
  discount: string;
  active: boolean;
  order: number;
}

/** Category filter value meaning "no filter". */
const ALL_CATEGORIES = "all";

const EMPTY_FORM: ProductForm = {
  categoryId: "",
  name: "",
  description: "",
  price: "",
  discount: "",
  active: true,
  order: 0,
};

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductForm>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState(ALL_CATEGORIES);

  const imageUpload = useImageUpload();

  const visibleProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return products.filter(
      (p) =>
        (categoryFilter === ALL_CATEGORIES || p.categoryId === categoryFilter) &&
        p.name.toLowerCase().includes(query)
    );
  }, [products, search, categoryFilter]);

  const fetchData = useCallback(async () => {
    try {
      const [prodRes, catRes] = await Promise.all([
        api.get<ApiResponse<Product[]>>("/products"),
        api.get<ApiResponse<Category[]>>("/categories"),
      ]);
      if (prodRes.data.success) setProducts(prodRes.data.data);
      if (catRes.data.success) setCategories(catRes.data.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  function openCreate() {
    setEditing(null);
    setForm({ ...EMPTY_FORM, order: products.length });
    imageUpload.resetImage(null, null);
    setError(null);
    setDialogOpen(true);
  }

  function openEdit(product: Product) {
    setEditing(product);
    setForm({
      categoryId: product.categoryId,
      name: product.name,
      description: product.description ?? "",
      price: String(product.price),
      discount: product.discount !== null ? String(product.discount) : "",
      active: product.active,
      order: product.order,
    });
    // Seed hook with the product's existing image — no re-upload needed
    imageUpload.resetImage(
      product.imageUrl ?? null,
      product.imagePublicId ?? null
    );
    setError(null);
    setDialogOpen(true);
  }

  function buildPayload() {
    return {
      categoryId: form.categoryId,
      name: form.name,
      description: form.description || undefined,
      price: Number(form.price),
      discount: form.discount ? Number(form.discount) : undefined,
      // Explicit null, never undefined: JSON.stringify drops undefined keys,
      // and an absent key means "leave the image alone" — so removing an image
      // would silently not persist.
      imageUrl: imageUpload.url,
      imagePublicId: imageUpload.publicId,
      active: form.active,
      order: form.order,
    };
  }

  async function handleSubmit() {
    setError(null);
    setSubmitting(true);

    try {
      const payload = buildPayload();

      if (editing) {
        const res = await api.patch<ApiResponse<Product>>(
          `/products/${editing.id}`,
          payload
        );
        if (!res.data.success) {
          setError(res.data.error);
          return;
        }
      } else {
        const res = await api.post<ApiResponse<Product>>("/products", payload);
        if (!res.data.success) {
          setError(res.data.error);
          return;
        }
      }
      // The record now owns whichever image is selected; anything this dialog
      // uploaded and then replaced, and the image it superseded, can go.
      await imageUpload.commit();

      setDialogOpen(false);
      fetchData();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  /**
   * Abandoning the form must not touch the record's own image — only the
   * uploads this dialog made and the record never adopted.
   */
  function closeDialog() {
    setDialogOpen(false);
    void imageUpload.discard();
  }

  async function handleDelete(id: string) {
    if (!confirm("¿Eliminar este producto?")) return;

    try {
      await api.delete(`/products/${id}`);
      fetchData();
    } catch {
      alert(ERROR_MESSAGES.DELETE_ERROR);
    }
  }

  function getCategoryName(categoryId: string): string {
    return categories.find((c) => c.id === categoryId)?.name ?? "—";
  }

  if (loading) {
    return <p className="text-muted-foreground">Cargando productos...</p>;
  }

  const emptyMessage =
    products.length === 0
      ? "No hay productos. Creá el primero."
      : "Ningún producto coincide con la búsqueda.";

  return (
    <div>
      <PageHeader
        title="Productos"
        description="Gestioná los productos del menú"
        action={
          <Button onClick={openCreate}>
            <Plus size={16} data-icon="inline-start" />
            Nuevo producto
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search
            size={16}
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre"
            aria-label="Buscar productos por nombre"
            className="pl-8"
          />
        </div>
        <Select
          value={categoryFilter}
          onValueChange={(val) => setCategoryFilter(val ?? ALL_CATEGORIES)}
        >
          <SelectTrigger
            aria-label="Filtrar por categoría"
            className="w-full sm:w-56"
          >
            <SelectValue>
              {categoryFilter === ALL_CATEGORIES
                ? "Todas las categorías"
                : getCategoryName(categoryFilter)}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_CATEGORIES}>Todas las categorías</SelectItem>
            {categories.map((cat) => (
              <SelectItem key={cat.id} value={cat.id}>
                {cat.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {visibleProducts.length === 0 && (
        <p className="md:hidden rounded-lg border border-border py-8 text-center text-sm text-muted-foreground">
          {emptyMessage}
        </p>
      )}

      {/* Below md: one card per product, actions visible without scrolling sideways */}
      <div className="flex flex-col gap-3 md:hidden">
        {visibleProducts.map((product) => (
          <ProductMobileCard
            key={product.id}
            product={product}
            categoryName={getCategoryName(product.categoryId)}
            onEdit={() => openEdit(product)}
            onDelete={() => handleDelete(product.id)}
          />
        ))}
      </div>

      <div className="hidden md:block border border-border rounded-lg overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead>Categoría</TableHead>
              <TableHead className="text-right">Precio</TableHead>
              <TableHead className="text-right">Desc.</TableHead>
              <TableHead className="w-24">Estado</TableHead>
              <TableHead className="w-16 text-right">Orden</TableHead>
              <TableHead className="w-24 text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibleProducts.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                  {emptyMessage}
                </TableCell>
              </TableRow>
            )}
            {visibleProducts.map((product) => (
              <TableRow key={product.id}>
                <TableCell className="font-medium">{product.name}</TableCell>
                <TableCell className="text-muted-foreground text-sm">
                  {getCategoryName(product.categoryId)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatPrice(product.price)}
                </TableCell>
                <TableCell className="text-right">
                  {product.discount ? (
                    <Badge variant="secondary">-{product.discount}%</Badge>
                  ) : (
                    "—"
                  )}
                </TableCell>
                <TableCell>
                  <ActiveBadge active={product.active} />
                </TableCell>
                <TableCell className="text-right font-mono text-sm text-muted-foreground">
                  {product.order}
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Editar ${product.name}`}
                      onClick={() => openEdit(product)}
                    >
                      <Pencil size={14} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Eliminar ${product.name}`}
                      onClick={() => handleDelete(product.id)}
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => (open ? setDialogOpen(true) : closeDialog())}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Editar producto" : "Nuevo producto"}
            </DialogTitle>
          </DialogHeader>

          <div className="flex flex-col gap-4 mt-2 max-h-[70vh] overflow-y-auto pr-1">
            {error && (
              <p className="text-sm text-destructive bg-destructive/10 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <div className="flex flex-col gap-2">
              <Label>Categoría</Label>
              <Select
                value={form.categoryId}
                onValueChange={(val) =>
                  setForm((prev) => ({ ...prev, categoryId: val ?? "" }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar categoría">
                    {form.categoryId
                      ? (categories.find((c) => c.id === form.categoryId)?.name ?? "")
                      : null}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {categories.map((cat) => (
                    <SelectItem key={cat.id} value={cat.id}>
                      {cat.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="prod-name">Nombre</Label>
              <Input
                id="prod-name"
                value={form.name}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, name: e.target.value }))
                }
                placeholder="Ej. Hamburguesa clásica"
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="prod-desc">Descripción</Label>
              <Textarea
                id="prod-desc"
                value={form.description}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, description: e.target.value }))
                }
                placeholder="Descripción opcional"
                rows={2}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="prod-price">Precio</Label>
                <Input
                  id="prod-price"
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.price}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, price: e.target.value }))
                  }
                  placeholder="0.00"
                />
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="prod-discount">Descuento (%)</Label>
                <Input
                  id="prod-discount"
                  type="number"
                  min={0}
                  max={100}
                  value={form.discount}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, discount: e.target.value }))
                  }
                  placeholder="0"
                />
              </div>
            </div>

            <ImageUpload hook={imageUpload} label="Imagen del producto" />

            <div className="flex flex-col gap-2">
              <Label htmlFor="prod-order">Orden</Label>
              <Input
                id="prod-order"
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
              <Label>Activo</Label>
            </div>

            <div className="flex justify-end gap-2 mt-2">
              <Button variant="outline" onClick={closeDialog}>
                Cancelar
              </Button>
              <Button onClick={handleSubmit} disabled={submitting || imageUpload.isUploading}>
                {submitting ? SUCCESS_MESSAGES.SAVING : "Guardar"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
