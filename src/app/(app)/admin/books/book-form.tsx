"use client";
/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, LoaderCircle, ImagePlus, Check } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { useAction } from "@/lib/use-action";
import { Modal } from "@/components/ui/modal";
import { createBook, updateBook } from "@/actions/books";
import { compressBookCover, uploadBookCover } from "./image-upload";

type Book = {
  id: string;
  title: string;
  description: string | null;
  linkUrl: string;
  imageUrl: string | null;
  imageKey: string | null;
  order: number;
  visible: boolean;
  featured: boolean;
};

export function BookFormButton({ book }: { book?: Book }) {
  const toast = useToast();
  const router = useRouter();
  const { exec, pending } = useAction();
  const fileRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string | null>(book?.imageUrl ?? null);
  const [imageKey, setImageKey] = useState<string | null>(book?.imageKey ?? null);
  const [f, setF] = useState({
    title: book?.title ?? "",
    description: book?.description ?? "",
    linkUrl: book?.linkUrl ?? "",
    order: book?.order ?? 0,
    visible: book?.visible ?? true,
    featured: book?.featured ?? false,
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));

  const pick = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 25 * 1024 * 1024) return toast("error", "Ảnh quá lớn hoặc không hợp lệ.");
    setBusy(true);
    try {
      const blob = await compressBookCover(file);
      setPreview(URL.createObjectURL(blob));
      const up = await uploadBookCover(blob);
      if (!up.ok) throw new Error(up.error);
      setImageKey(up.key);
    } catch {
      setPreview(book?.imageUrl ?? null);
      toast("error", "Tải ảnh thất bại, thử lại nhé.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = { title: f.title, description: f.description, linkUrl: f.linkUrl, imageKey, order: f.order, visible: f.visible, featured: f.featured };
    exec(() => (book ? updateBook(book.id, payload) : createBook(payload)), {
      success: "Đã lưu",
      onSuccess: () => {
        setOpen(false);
        router.refresh();
      },
    });
  };

  return (
    <>
      {book ? (
        <button type="button" className="icon-btn" aria-label="Sửa" onClick={() => setOpen(true)}>
          <Pencil className="size-4" aria-hidden />
        </button>
      ) : (
        <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>
          <Plus className="size-4" aria-hidden /> Thêm sách
        </button>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title={book ? "Sửa sách" : "Thêm sách"}>
        <form className="grid gap-4" onSubmit={submit}>
          <div className="flex items-center gap-4">
            <div className="relative grid h-28 w-20 shrink-0 place-items-center overflow-hidden rounded-lg bg-surface-2">
              {preview ? <img src={preview} alt="" className="h-full w-full object-cover" /> : <ImagePlus className="size-6 text-muted" aria-hidden />}
              {busy && (
                <div className="absolute inset-0 grid place-items-center bg-black/40">
                  <LoaderCircle className="size-5 animate-spin text-white" aria-hidden />
                </div>
              )}
            </div>
            <div>
              <input ref={fileRef} id="book-cover" type="file" accept="image/*" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
              <label htmlFor="book-cover" className="btn btn-soft btn-sm w-fit cursor-pointer">
                {preview ? "Đổi ảnh bìa" : "Tải ảnh bìa"}
              </label>
              <p className="mt-1.5 text-xs text-muted">Ảnh bìa sách (không bắt buộc).</p>
            </div>
          </div>

          <label className="field">
            <span className="label">Tên sách</span>
            <input className="input" required maxLength={160} value={f.title} onChange={(e) => set("title", e.target.value)} autoFocus />
          </label>
          <label className="field">
            <span className="label">Mô tả ngắn</span>
            <textarea className="input" maxLength={500} rows={3} value={f.description} onChange={(e) => set("description", e.target.value)} />
          </label>
          <label className="field">
            <span className="label">Link bán sách</span>
            <input className="input" type="url" required maxLength={500} placeholder="https://..." value={f.linkUrl} onChange={(e) => set("linkUrl", e.target.value)} />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="field">
              <span className="label">Thứ tự hiển thị</span>
              <input className="input" type="number" value={f.order} onChange={(e) => set("order", Number(e.target.value) || 0)} />
            </label>
            <div className="field flex-row items-center gap-2.5 self-end pb-2.5">
              <button
                type="button"
                role="checkbox"
                aria-checked={f.visible}
                aria-label="Hiển thị trên landing page"
                className="check"
                onClick={() => set("visible", !f.visible)}
              >
                <Check className="size-4" strokeWidth={3} aria-hidden />
              </button>
              <span className="label !mb-0">Hiển thị trên landing page</span>
            </div>
          </div>

          <div className="field flex-row items-center gap-2.5">
            <button
              type="button"
              role="checkbox"
              aria-checked={f.featured}
              aria-label="Sách tiêu biểu"
              className="check"
              onClick={() => set("featured", !f.featured)}
            >
              <Check className="size-4" strokeWidth={3} aria-hidden />
            </button>
            <span className="label !mb-0">Sách tiêu biểu (hiện nổi bật ở đầu mục Sách)</span>
          </div>

          <div className="mt-2 flex justify-end gap-2.5">
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
              Hủy
            </button>
            <button type="submit" className="btn btn-primary" disabled={pending || busy}>
              {pending ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : "Lưu"}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
