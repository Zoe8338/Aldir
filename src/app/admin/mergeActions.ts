"use server";

import { revalidatePath } from "next/cache";
import { currentAdmin } from "@/lib/admin";
import { mergeProducts } from "@/lib/merge";
import { setFlash } from "./flash";

async function guard() {
  const admin = await currentAdmin();
  if (!admin) throw new Error("Forbidden — admin sign-in required");
  return admin;
}

/**
 * Merge from the suggestion cards: erpA/erpB hidden fields + a `keep` radio
 * ("a" or "b") choosing which ERP survives.
 */
export async function adminMergeSuggestion(formData: FormData) {
  await guard();
  const a = String(formData.get("erpA") || "").trim();
  const b = String(formData.get("erpB") || "").trim();
  const keep = String(formData.get("keep") || "a") === "b" ? b : a;
  const drop = keep === a ? b : a;
  const form = new FormData();
  form.set("keep", keep);
  form.set("drop", drop);
  await adminMergeProducts(form);
}

/**
 * Merge product `drop` into product `keep` (see src/lib/merge.ts).
 */
export async function adminMergeProducts(formData: FormData) {
  await guard();
  const keepErp = String(formData.get("keep") || "").trim();
  const dropErp = String(formData.get("drop") || "").trim();
  if (!keepErp || !dropErp) throw new Error("Both products are required");
  try {
    await mergeProducts(keepErp, dropErp);
    setFlash(`Merged ${dropErp} into ${keepErp}: listings, snapshots, trackings, notifications and offers now belong to ${keepErp}.`);
  } catch (e) {
    setFlash(`Merge failed: ${e instanceof Error ? e.message : String(e)}`, false);
  }
  revalidatePath("/admin");
  revalidatePath("/products");
  revalidatePath(`/products/${keepErp}`);
}
