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
  /** Drops the image locally. Nothing is deleted from storage until `commit`. */
  clearImage: () => void;
  /** Seed the hook with an already-uploaded image (e.g. when opening an edit dialog). */
  resetImage: (url: string | null, publicId: string | null) => void;
  /** Call after the form saved: deletes the images the record no longer uses. */
  commit: () => Promise<void>;
  /** Call when the form is abandoned: deletes uploads the record never adopted. */
  discard: () => Promise<void>;
}

async function deleteFromStorage(publicId: string): Promise<void> {
  try {
    await api.delete<ApiResponse<{ result: string }>>("/upload", {
      data: { publicId },
    });
  } catch {
    // Best effort. An image left behind is swept up by `pnpm cleanup:orphans`;
    // failing the user's save over it would be far worse.
  }
}

/**
 * Upload lifecycle for a single image field.
 *
 * Storage deletions are deferred to `commit`/`discard` rather than run when the
 * file picker changes. Deleting on pick meant that choosing a replacement and
 * then cancelling destroyed the record's existing image while the record went
 * on pointing at it — a broken image on the public menu, and the original gone
 * for good. Nothing is destroyed here until the form says the change is real.
 */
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

  /** What the record already had when this form opened. Never uploaded by us. */
  const originalPublicIdRef = useRef<string | null>(null);
  /** Everything uploaded while this form has been open, adopted or not. */
  const uploadedIdsRef = useRef<Set<string>>(new Set());

  const resetImage = useCallback(
    (url: string | null, publicId: string | null) => {
      originalPublicIdRef.current = publicId;
      uploadedIdsRef.current = new Set();
      setState({
        preview: url, // existing URL doubles as preview src
        url,
        publicId,
        isUploading: false,
        error: null,
      });
    },
    []
  );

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

    // Revoke the previous object URL if it was a local blob (not a remote URL).
    // The image it pointed at is NOT deleted here — see the note above.
    const oldPreview = stateRef.current.preview;
    if (oldPreview?.startsWith("blob:")) {
      URL.revokeObjectURL(oldPreview);
    }

    const preview = URL.createObjectURL(file);
    setState({ ...BLANK, preview, isUploading: true });

    try {
      const formData = new FormData();
      formData.append("image", file);

      const res = await api.post<ApiResponse<UploadResponse>>(
        "/upload",
        formData,
        { headers: { "Content-Type": "multipart/form-data" } }
      );

      if (!res.data.success) {
        // Read the message out here: the narrowing does not survive into the
        // setState callback.
        const message = res.data.error;
        setState((prev) => ({ ...prev, isUploading: false, error: message }));
        return;
      }

      uploadedIdsRef.current.add(res.data.data.publicId);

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

  const clearImage = useCallback(() => {
    const { preview } = stateRef.current;

    if (preview?.startsWith("blob:")) {
      URL.revokeObjectURL(preview);
    }

    // Local only. If the form is saved without an image, `commit` deletes the
    // original; if the form is abandoned, the original must survive.
    setState(BLANK);
  }, []);

  const commit = useCallback(async () => {
    const kept = stateRef.current.publicId;
    const original = originalPublicIdRef.current;

    const doomed = new Set(uploadedIdsRef.current);
    if (original) doomed.add(original);
    if (kept) doomed.delete(kept);

    await Promise.all([...doomed].map(deleteFromStorage));

    originalPublicIdRef.current = kept;
    uploadedIdsRef.current = new Set();
  }, []);

  const discard = useCallback(async () => {
    // Only what we uploaded. The original belongs to the record and the record
    // was not changed.
    const doomed = [...uploadedIdsRef.current];

    uploadedIdsRef.current = new Set();

    await Promise.all(doomed.map(deleteFromStorage));
  }, []);

  return {
    ...state,
    handleFileChange,
    clearImage,
    resetImage,
    commit,
    discard,
  };
}
