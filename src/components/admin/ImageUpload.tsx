"use client";

import { useRef, useState, useCallback } from "react";
import { ImagePlus, X, Loader2, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { UseImageUploadReturn } from "@/hooks/useImageUpload";
import Image from "next/image";

interface ImageUploadProps {
  hook: UseImageUploadReturn;
  label?: string;
  className?: string;
}

export default function ImageUpload({
  hook,
  label = "Imagen",
  className,
}: ImageUploadProps) {
  const { preview, isUploading, error, handleFileChange, clearImage } = hook;
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const openPicker = useCallback(() => {
    inputRef.current?.click();
  }, []);

  const onInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0] ?? null;
      handleFileChange(file);
      // Reset so the same file can be re-selected after clearing
      e.target.value = "";
    },
    [handleFileChange],
  );

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const onDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files[0] ?? null;
      handleFileChange(file);
    },
    [handleFileChange],
  );

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {label && (
        <span className="text-sm font-medium text-foreground">{label}</span>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/jpg,image/png,image/webp"
        className="hidden"
        onChange={onInputChange}
      />

      {preview ? (
        // ── Preview state ──────────────────────────────
        <div className="relative w-full rounded-lg overflow-hidden border border-border bg-muted aspect-video">
          {/*
            `fill` rather than width/height: the preview source is either a
            `blob:` URL from the file picker or an already-stored image, so the
            intrinsic dimensions are not known at render time. The parent is
            `relative` with a fixed aspect ratio, which is what fill needs.
          */}
          <Image
            src={preview}
            fill
            sizes="(max-width: 640px) 100vw, 480px"
            loading="eager"
            alt="Vista previa"
            className="object-cover"
          />

          {isUploading && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-background/70 backdrop-blur-sm">
              <Loader2 size={24} className="animate-spin text-primary" />
              <span className="text-xs text-muted-foreground">Subiendo...</span>
            </div>
          )}

          {!isUploading && (
            <Button
              type="button"
              variant="destructive"
              size="icon-xs"
              className="absolute top-2 right-2"
              onClick={() => clearImage()}
              aria-label="Quitar imagen"
            >
              <X size={12} />
            </Button>
          )}
        </div>
      ) : (
        // ── Drop zone ──────────────────────────────────
        <button
          type="button"
          onClick={openPicker}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
          className={cn(
            "flex flex-col items-center justify-center gap-3 w-full rounded-lg border-2 border-dashed border-border bg-muted/40 py-10 transition-colors cursor-pointer",
            "hover:border-primary/60 hover:bg-muted/70",
            "focus-visible:outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
            isDragging && "border-primary bg-primary/5",
          )}
        >
          <UploadCloud
            size={32}
            className={cn(
              "text-muted-foreground transition-colors",
              isDragging && "text-primary",
            )}
          />
          <div className="flex flex-col items-center gap-1 text-center">
            <span className="text-sm font-medium text-foreground">
              <span className="text-primary">Seleccioná un archivo</span> o
              arrastralo acá
            </span>
            <span className="text-xs text-muted-foreground">
              JPG, PNG, WebP · máx. 10 MB
            </span>
          </div>
          <ImagePlus size={0} className="hidden" aria-hidden />
        </button>
      )}

      {error && (
        <p className="text-xs text-destructive bg-destructive/10 rounded-md px-3 py-1.5">
          {error}
        </p>
      )}
    </div>
  );
}
