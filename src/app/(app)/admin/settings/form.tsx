"use client";
import { useState } from "react";
import { useAction } from "@/lib/use-action";
import { adminUpdateSupportUrl } from "@/actions/admin";

export function SupportUrlForm({ initial }: { initial: string }) {
  const { exec, pending } = useAction();
  const [url, setUrl] = useState(initial);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    exec(() => adminUpdateSupportUrl(url), { success: "Đã lưu link Hỗ trợ" });
  };

  return (
    <form onSubmit={submit} className="grid gap-5">
      <label className="grid gap-1.5">
        <span className="label">URL</span>
        <input
          type="url"
          className="input"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://www.facebook.com/..."
          required
        />
      </label>
      <button type="submit" className="btn btn-primary w-fit" disabled={pending}>
        {pending ? "Đang lưu…" : "Lưu"}
      </button>
    </form>
  );
}
