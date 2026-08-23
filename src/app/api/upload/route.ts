import { NextResponse } from "next/server";
import { uploadImage, deleteImage, ImageDecodeError } from "@/lib/storage";
import { uploadFileSchema, deleteImageSchema } from "@/schemas/upload.schema";
import { requireAdmin } from "@/lib/api-guard";
import { RATE_LIMITS } from "@/constants/rate-limit";
import { ERROR_MESSAGES } from "@/constants/error";
import type { ApiResponse } from "@/types";
import type { StoredImage, DeleteImageResult } from "@/types";

// ─── POST /api/upload ────────────────────────────────────

export async function POST(request: Request) {
  const guard = await requireAdmin({
    policy: RATE_LIMITS.UPLOAD,
    message: ERROR_MESSAGES.TOO_MANY_UPLOADS,
  });
  if (!guard.ok) return guard.response;

  const formData = await request.formData();
  const file = formData.get("image");

  if (!(file instanceof File)) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.IMAGE_FIELD_REQUIRED },
      { status: 400 }
    );
  }

  const parsed = uploadFileSchema.safeParse(file);
  if (!parsed.success) {
    return NextResponse.json<ApiResponse<never>>(
      {
        success: false,
        error: parsed.error.issues[0]?.message ?? ERROR_MESSAGES.INVALID_FILE,
      },
      { status: 400 }
    );
  }

  const buffer = Buffer.from(await parsed.data.arrayBuffer());

  // The schema checked the *declared* MIME type, which the client controls.
  // The re-encode below is the real check: anything sharp cannot decode is
  // not an image, whatever the request claimed.
  //
  // Both branches log. This catch used to swallow the error entirely and
  // answer 400 "not a valid image" for every failure, storage included — so a
  // server-side fault was reported to the operator as a corrupt file, and the
  // only copy of the real cause was discarded on the way out.
  let result: StoredImage;
  try {
    result = await uploadImage(buffer);
  } catch (error) {
    if (error instanceof ImageDecodeError) {
      console.warn("[upload] could not re-encode the submitted file", error.cause);
      return NextResponse.json<ApiResponse<never>>(
        { success: false, error: ERROR_MESSAGES.IMAGE_NOT_DECODABLE },
        { status: 400 }
      );
    }

    console.error("[upload] could not store the image", error);
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.IMAGE_STORAGE_FAILED },
      { status: 500 }
    );
  }

  return NextResponse.json<ApiResponse<Pick<StoredImage, "url" | "publicId">>>(
    { success: true, data: { url: result.url, publicId: result.publicId } },
    { status: 201 }
  );
}

// ─── DELETE /api/upload ──────────────────────────────────

export async function DELETE(request: Request) {
  const guard = await requireAdmin({
    policy: RATE_LIMITS.UPLOAD,
    message: ERROR_MESSAGES.TOO_MANY_UPLOADS,
  });
  if (!guard.ok) return guard.response;

  const body: unknown = await request.json();
  const parsed = deleteImageSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json<ApiResponse<never>>(
      {
        success: false,
        error: parsed.error.issues[0]?.message ?? ERROR_MESSAGES.INVALID_DATA,
      },
      { status: 400 }
    );
  }

  const result = await deleteImage(parsed.data.publicId);

  if (result.result === "not found") {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.IMAGE_NOT_FOUND_STORAGE },
      { status: 404 }
    );
  }

  return NextResponse.json<ApiResponse<DeleteImageResult>>({
    success: true,
    data: result,
  });
}
