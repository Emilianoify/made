"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import api from "@/lib/axios";
import { ALLOWED_MIME_TYPES, MAX_FILE_SIZE_BYTES } from "@/constants/upload";
import { ERROR_MESSAGES } from "@/constants/error";
import type { ApiResponse } from "@/types";

interface UploadResponse {
  url: string;
  publicId: string;
}

interface ImageUploadState {
  preview: string | null;
  publicId: string | null;
  url: string | null;
  isUploading: boolean;
  error: string | null;
}

const BLANK: ImageUploadState = {
  preview: null,
  publicId: null,
  url: null,
  isUploading: false,
  error: null,
};

export interface UseImageUploadReturn extends ImageUploadState {
  handleFileChange: (file: File | null) => Promise<void>;
  clearImage: (opts?: { deleteFromStorage?: boolean }) => Promise<void>;
  /** Seed the hook with an already-uploaded image (e.g. when opening an edit dialog). */
  resetImage: (url: string | null, publicId: string | null) => void;
}

export function useImageUpload(): UseImageUploadReturn {
  const [state, setState] = useState<ImageUploadState>(BLANK);

  // Ref so handleFileChange always sees the latest publicId without being
  // re-created on every state update (avoids stale-closure bugs). Synced in an
  // effect rather than during render: React may discard a render before it
  // commits, and a ref written in that render would then hold state the user
  // never saw.
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const resetImage = useCallback((url: string | null, publicId: string | null) => {
    setState({
      preview: url,       // existing URL doubles as preview src
      url,
      publicId,
      isUploading: false,
      error: null,
    });
  }, []);

  const handleFileChange = useCallback(async (file: File | null) => {
    if (!file) return;

    // Client-side validation — mirrors server schema for fast feedback
    if (!(ALLOWED_MIME_TYPES as readonly string[]).includes(file.type)) {
      setState((prev) => ({
        ...prev,
        error: ERROR_MESSAGES.UPLOAD_INVALID_TYPE,
      }));
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setState((prev) => ({
        ...prev,
        error: ERROR_MESSAGES.UPLOAD_FILE_TOO_LARGE,
      }));
      return;
    }

    // If replacing an existing image, delete the old one from storage first
    const oldPublicId = stateRef.current.publicId;
    const oldPreview = stateRef.current.preview;

    if (oldPublicId) {
      try {
        await api.delete<ApiResponse<{ result: string }>>("/upload", {
          data: { publicId: oldPublicId },
        });
      } catch {
        // Best-effort — proceed with new upload regardless
      }
    }

    // Revoke previous object URL if it was a local blob (not a remote URL)
    if (oldPreview?.startsWith("blob:")) {
      URL.revokeObjectURL(oldPreview);
    }

    const preview = URL.createObjectURL(file);
    setState({ ...BLANK, preview, isUploading: true });

    try {
      const formData = new FormData();
      formData.append("image", file);

      const res = await api.post<ApiResponse<UploadResponse>>("/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      if (!res.data.success) {
        const msg = !res.data.success ? res.data.error : "Error al subir la imagen.";
        setState((prev) => ({ ...prev, isUploading: false, error: msg }));
        return;
      }

      setState({
        preview,
        publicId: res.data.data.publicId,
        url: res.data.data.url,
        isUploading: false,
        error: null,
      });
    } catch {
      setState((prev) => ({
        ...prev,
        isUploading: false,
        error: ERROR_MESSAGES.UPLOAD_FAILED,
      }));
    }
  }, []);

  const clearImage = useCallback(
    async (opts: { deleteFromStorage?: boolean } = { deleteFromStorage: true }) => {
      const { publicId, preview } = stateRef.current;

      if (preview?.startsWith("blob:")) {
        URL.revokeObjectURL(preview);
      }

      if (opts.deleteFromStorage && publicId) {
        try {
          await api.delete<ApiResponse<{ result: string }>>("/upload", {
            data: { publicId },
          });
        } catch {
          // Best-effort — clear local state regardless
        }
      }

      setState(BLANK);
    },
    []
  );

  return {
    ...state,
    handleFileChange,
    clearImage,
    resetImage,
  };
}
