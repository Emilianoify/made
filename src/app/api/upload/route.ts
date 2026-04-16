import { NextResponse } from "next/server";
import { uploadImage, deleteImage } from "@/lib/cloudinary";
import { uploadFileSchema, deleteImageSchema } from "@/schemas/upload.schema";
import { getAuthUser } from "@/lib/auth";
import { UPLOAD_FOLDER } from "@/constants/upload";
import { ERROR_MESSAGES } from "@/constants/error";
import type { ApiResponse } from "@/types";
import type { CloudinaryUploadResult, CloudinaryDeleteResult } from "@/types";

// ─── POST /api/upload ────────────────────────────────────

export async function POST(request: Request) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.UNAUTHORIZED },
      { status: 401 }
    );
  }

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

  const bytes = await parsed.data.arrayBuffer();
  const base64 = `data:${parsed.data.type};base64,${Buffer.from(bytes).toString("base64")}`;

  const result = await uploadImage(base64, UPLOAD_FOLDER);

  return NextResponse.json<ApiResponse<Pick<CloudinaryUploadResult, "url" | "publicId">>>(
    { success: true, data: { url: result.secureUrl, publicId: result.publicId } },
    { status: 201 }
  );
}

// ─── DELETE /api/upload ──────────────────────────────────

export async function DELETE(request: Request) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.UNAUTHORIZED },
      { status: 401 }
    );
  }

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
      { success: false, error: ERROR_MESSAGES.IMAGE_NOT_FOUND_CLOUDINARY },
      { status: 404 }
    );
  }

  return NextResponse.json<ApiResponse<CloudinaryDeleteResult>>(
    { success: true, data: result }
  );
}
