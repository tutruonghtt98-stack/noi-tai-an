"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { run, UserError } from "@/lib/action";
import { ALLOWED_TYPES, deleteObject, MAX_UPLOAD_BYTES, newKey, ownsKey, presignPut, publicUrlFor, storageMode, verifyUploaded } from "@/lib/storage";

/** Xin quyền tải ảnh bìa sách — chỉ admin. */
export async function requestBookUpload(input: { contentType: string; size: number }) {
  return run(async () => {
    const admin = await requireAdmin();
    const contentType = z.enum(ALLOWED_TYPES).parse(input.contentType);
    const size = z.number().int().min(1).max(MAX_UPLOAD_BYTES).parse(input.size);
    const key = newKey(admin.id, contentType, "books");
    if (storageMode() === "local") return { key, url: `/api/uploads/${key}`, mode: "local" as const };
    return { key, url: await presignPut(key, contentType, size), mode: "r2" as const };
  });
}

const bookSchema = z.object({
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(500).optional().transform((v) => v || null),
  linkUrl: z.url().max(500),
  imageKey: z.string().max(200).nullable().optional(),
  order: z.number().int().default(0),
  visible: z.boolean().default(true),
  featured: z.boolean().default(false),
});

export async function createBook(input: z.input<typeof bookSchema>) {
  return run(async () => {
    const admin = await requireAdmin();
    const d = bookSchema.parse(input);
    let imageUrl: string | null = null;
    if (d.imageKey) {
      if (!ownsKey(admin.id, d.imageKey, "books") || !(await verifyUploaded(d.imageKey))) throw new UserError("BAD_IMAGE");
      imageUrl = publicUrlFor(d.imageKey);
    }
    await db.$transaction(async (tx) => {
      if (d.featured) await tx.book.updateMany({ where: { featured: true }, data: { featured: false } });
      await tx.book.create({
        data: { title: d.title, description: d.description, linkUrl: d.linkUrl, imageKey: d.imageKey ?? null, imageUrl, order: d.order, visible: d.visible, featured: d.featured },
      });
    });
    revalidatePath("/admin/books");
    revalidatePath("/");
  });
}

export async function updateBook(id: string, input: z.input<typeof bookSchema>) {
  return run(async () => {
    const admin = await requireAdmin();
    const d = bookSchema.parse(input);
    const existing = await db.book.findUnique({ where: { id } });
    if (!existing) throw new UserError("NOT_FOUND");

    let imageKey = existing.imageKey;
    let imageUrl = existing.imageUrl;
    if (d.imageKey && d.imageKey !== existing.imageKey) {
      if (!ownsKey(admin.id, d.imageKey, "books") || !(await verifyUploaded(d.imageKey))) throw new UserError("BAD_IMAGE");
      if (existing.imageKey) await deleteObject(existing.imageKey);
      imageKey = d.imageKey;
      imageUrl = publicUrlFor(d.imageKey);
    }

    await db.$transaction(async (tx) => {
      if (d.featured) await tx.book.updateMany({ where: { featured: true, id: { not: id } }, data: { featured: false } });
      await tx.book.update({
        where: { id },
        data: { title: d.title, description: d.description, linkUrl: d.linkUrl, imageKey, imageUrl, order: d.order, visible: d.visible, featured: d.featured },
      });
    });
    revalidatePath("/admin/books");
    revalidatePath("/");
  });
}

export async function deleteBook(id: string) {
  return run(async () => {
    await requireAdmin();
    const existing = await db.book.findUnique({ where: { id } });
    if (!existing) return;
    if (existing.imageKey) await deleteObject(existing.imageKey);
    await db.book.delete({ where: { id } });
    revalidatePath("/admin/books");
    revalidatePath("/");
  });
}
