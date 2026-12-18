"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2, LoaderCircle } from "lucide-react";
import { useAction } from "@/lib/use-action";
import { Modal } from "@/components/ui/modal";
import { deleteBook } from "@/actions/books";

export function DeleteBookButton({ id, title }: { id: string; title: string }) {
  const { exec, pending } = useAction();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const confirm = () => {
    exec(() => deleteBook(id), {
      success: "Đã xóa sách",
      onSuccess: () => {
        setOpen(false);
        router.refresh();
      },
    });
  };

  return (
    <>
      <button type="button" className="icon-btn text-rose" aria-label="Xóa" onClick={() => setOpen(true)}>
        <Trash2 className="size-4" aria-hidden />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Xóa sách">
        <p className="text-sm text-muted">
          Bạn chắc chắn muốn xóa <span className="font-medium text-ink">{title}</span>? Hành động này không thể hoàn tác.
        </p>
        <div className="mt-5 flex justify-end gap-2.5">
          <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
            Hủy
          </button>
          <button type="button" className="btn btn-primary !bg-rose" disabled={pending} onClick={confirm}>
            {pending ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : "Xóa"}
          </button>
        </div>
      </Modal>
    </>
  );
}
