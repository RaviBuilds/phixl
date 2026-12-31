"use server";

import { createClient } from "@/utils/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { revalidatePath } from "next/cache";

/**
 * Delete one of the caller's restored photos.
 *
 * The storage path is read from the database row, never from the browser, so a
 * caller cannot use this to delete somebody else's file.
 */
export async function deleteImageAction({ id }: { id: string }) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("Unauthorized");

    const admin = getSupabaseAdmin();

    const { data: row, error: findError } = await admin
      .from("restorations")
      .select("id, image_url")
      .eq("id", String(id))
      .eq("user_id", user.id)
      .maybeSingle();
    if (findError || !row) throw new Error("Not found");

    const { error: storageError } = await admin.storage
      .from("restored_images")
      .remove([row.image_url]);
    if (storageError) throw new Error(storageError.message);

    const { error: deleteError } = await admin
      .from("restorations")
      .delete()
      .eq("id", row.id)
      .eq("user_id", user.id);
    if (deleteError) throw new Error(deleteError.message);

    revalidatePath("/dashboard", "layout");
    return { success: true };
  } catch (error) {
    console.error("Delete Action Error:", error instanceof Error ? error.message : error);
    return { success: false };
  }
}
