import { v2 as cloudinary } from "cloudinary";
import type { CloudinaryUploadResult, CloudinaryDeleteResult } from "@/types/cloudinary";

function getCloudinaryConfig() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error(
      "Missing Cloudinary env vars: CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET"
    );
  }

  return { cloudName, apiKey, apiSecret };
}

function getConfiguredCloudinary() {
  const { cloudName, apiKey, apiSecret } = getCloudinaryConfig();

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
  });

  return cloudinary;
}

// ─── Upload ──────────────────────────────────────────────

export async function uploadImage(
  base64Data: string,
  folder: string
): Promise<CloudinaryUploadResult> {
  const instance = getConfiguredCloudinary();

  const result = await instance.uploader.upload(base64Data, {
    folder,
    resource_type: "image",
  });

  return {
    publicId: result.public_id,
    url: result.url,
    secureUrl: result.secure_url,
    width: result.width,
    height: result.height,
    format: result.format,
    bytes: result.bytes,
  };
}

// ─── Delete ──────────────────────────────────────────────

export async function deleteImage(
  publicId: string
): Promise<CloudinaryDeleteResult> {
  const instance = getConfiguredCloudinary();

  const result = await instance.uploader.destroy(publicId, {
    resource_type: "image",
  });

  return {
    result: result.result as "ok" | "not found",
  };
}
