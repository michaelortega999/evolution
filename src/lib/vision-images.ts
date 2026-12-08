// Private Vision pictures: bucket "vision-images", path "<user id>/<item id>/<random>.<ext>".
// Storage policies only let a signed-in user touch their own folder; the app shows short-lived signed links.
import { supabase } from "@/integrations/supabase/client";
import { isOwnImagePath } from "./vision";

export const VISION_BUCKET = "vision-images";
/** Signed picture links expire quickly so a copied link stops working soon after sign-out. */
export const VISION_LINK_SECONDS = 300;
export const VISION_MAX_BYTES = 5 * 1024 * 1024;
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };

export function checkVisionImage(file: { type: string; size: number }): string | null {
  if (!TYPES[file.type]) return "Use a JPG, PNG, WebP or GIF picture.";
  if (file.size > VISION_MAX_BYTES) return "Pictures can be up to 5 MB.";
  return null;
}

export async function uploadVisionImage(userId: string, itemId: string, file: File): Promise<string> {
  const problem = checkVisionImage(file);
  if (problem) throw new Error(problem);
  const path = `${userId}/${itemId}/${crypto.randomUUID()}.${TYPES[file.type]}`;
  const { error } = await supabase.storage.from(VISION_BUCKET).upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error("The picture could not be uploaded. Try again.");
  return path;
}

export async function signedVisionUrl(path: string, userId: string | null): Promise<string | null> {
  if (!isOwnImagePath(path, userId)) return null;
  const { data, error } = await supabase.storage.from(VISION_BUCKET).createSignedUrl(path, VISION_LINK_SECONDS);
  return error ? null : data.signedUrl;
}

export async function deleteVisionImage(path: string | undefined, userId: string | null): Promise<void> {
  if (!path || !isOwnImagePath(path, userId)) return;
  await supabase.storage.from(VISION_BUCKET).remove([path]);
}
