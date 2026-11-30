"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlignLeft, Calendar, Check, ChevronDown, Columns3, Flag, GripVertical, ListChecks, MessageSquare, Paperclip, Users, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";
import { useAction } from "@/lib/use-action";
import { cn } from "@/lib/cn";
import {
  addWorkCardAttachment,
  addWorkCardComment,
  deleteWorkCard,
  deleteWorkCardAttachment,
  listWorkCardAttachments,
  listWorkCardComments,
  moveWorkCard,
  updateWorkCard,
  updateWorkCardChecklist,
} from "@/actions/work";
import { Avatar } from "@/components/ui/avatar";
import { AssigneePicker, AssigneesPicker, type AssigneesPickerHandle, type MemberOption } from "./assignee-picker";
import { PRIORITY_ICON, PRIORITY_TEXT_CLASS, STATUS_ICON, STATUS_TEXT_CLASS, type WorkCardPriority } from "./kanban-board";
import { utcToZonedDateTimeInput } from "@/lib/dates";
import { reorderIds } from "@/lib/work-view";
import type { ChecklistItem, CardAssignee } from "@/lib/work-types";

type CardComment = { id: string; content: string; createdAt: string; userName: string | null; userImage: string | null };
type CardAttachment = { id: string; url: string; label: string | null };

export type SerializedCard = {
  id: string;
  boardId: string;
  listId: string;
  label: string | null;
  title: string;
  description: string | null;
  assignees: CardAssignee[];
  teamId: string | null;
  reviewerEmail: string | null;
  /** Chủ bảng VÀ người duyệt đều được duyệt thẻ vào/ra Hoàn thành — tính sẵn server-side vì phụ
   * thuộc identity người xem (không thể suy ra thuần từ dữ liệu thẻ ở client). */
  canApprove: boolean;
  dueDate: string | null;
  startDate: string | null;
  priority: WorkCardPriority;
  sortOrder: number;
  checklist: ChecklistItem[];
};

export function CardModal({
  open,
  card,
  listId,
  lists,
  teams = [],
  members = [],
  reviewListId,
  doneListId,
  onClose,
  canDelete = true,
  timezone,
}: {
  open: boolean;
  card: SerializedCard | null;
  listId: string;
  lists: { id: string; name: string; rawName: string }[];
  teams?: { id: string; name: string }[];
  members?: MemberOption[];
  reviewListId?: string;
  doneListId?: string;
  onClose: () => void;
  canDelete?: boolean;
  timezone: string;
}) {
  // Chủ bảng VÀ người duyệt (card.reviewerEmail) đều được duyệt thẻ vào/ra Hoàn thành — đã tính sẵn
  // server-side trên chính object thẻ (phụ thuộc identity người xem). Không có thẻ (chưa mở) → coi
  // như canDelete để không chặn nhầm UI lúc chưa có dữ liệu.
  const canApproveNow = card?.canApprove ?? canDelete;
  const { t } = useI18n();
  const w = t.work.workspace;
  const { exec, pending } = useAction();
  const ref = useRef<HTMLDialogElement>(null);
  // Portal ra document.body: nếu nơi gọi CardModal nằm trong 1 container có transform (vd dải
  // giờ trong Lịch trình), trình duyệt coi đó là containing block của cả dialog lẫn ::backdrop,
  // khiến panel/lớp phủ bị giam trong khung nhỏ đó thay vì phủ kín màn hình (trông như 1 mảng
  // trắng mờ che 1 góc) thay vì trượt vào từ bên phải toàn màn hình như thiết kế.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [label, setLabel] = useState("");
  const [assignees, setAssignees] = useState<string[]>([]);
  const assigneesRef = useRef<AssigneesPickerHandle>(null);
  const [teamId, setTeamId] = useState("");
  const [reviewerEmail, setReviewerEmail] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [startDate, setStartDate] = useState("");
  const [priority, setPriority] = useState<WorkCardPriority>("NORMAL");
  const [column, setColumn] = useState("");
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [newItem, setNewItem] = useState("");
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);
  const [comments, setComments] = useState<CardComment[]>([]);
  const [newComment, setNewComment] = useState("");
  const [attachments, setAttachments] = useState<CardAttachment[]>([]);
  const [newAttachmentUrl, setNewAttachmentUrl] = useState("");
  const [newAttachmentLabel, setNewAttachmentLabel] = useState("");

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
    // mounted: khi gọi từ WorkCardTrigger, CardModal mount lần đầu với open đã sẵn true (data và
    // open được set cùng lúc) — ref chỉ thật sự gắn vào DOM ở lần render SAU (sau khi cổng portal
    // vào document.body xong), nhưng hiệu ứng này chỉ phụ thuộc [open] nên không chạy lại ở lần
    // render đó vì open không đổi. Thêm mounted vào dependency để buộc chạy lại đúng lúc ref có
    // giá trị, nếu không showModal() sẽ không bao giờ được gọi (dialog hiện ra nhờ CSS display:flex
    // không điều kiện, nhưng không có backdrop/top-layer thật, và bấm ra ngoài đóng lại như click
    // thường vì không có ::backdrop chắn).
  }, [open, mounted]);

  useEffect(() => {
    if (!card) return;
    setTitle(card.title);
    setDescription(card.description ?? "");
    setLabel(card.label ?? "");
    setAssignees(card.assignees.map((a) => a.email));
    setTeamId(card.teamId ?? "");
    setReviewerEmail(card.reviewerEmail ?? "");
    setDueDate(card.dueDate ? utcToZonedDateTimeInput(new Date(card.dueDate), timezone) : "");
    setStartDate(card.startDate ? utcToZonedDateTimeInput(new Date(card.startDate), timezone) : "");
    setPriority(card.priority);
    setColumn(listId);
    setChecklist(card.checklist);
    setComments([]);
    setAttachments([]);
    listWorkCardComments(card.id).then((res) => {
      if (res.ok) setComments(res.data);
    });
    listWorkCardAttachments(card.id).then((res) => {
      if (res.ok) setAttachments(res.data);
    });
  }, [card, listId, timezone]);

  const postComment = () => {
    if (!card) return;
    const text = newComment.trim();
    if (!text) return;
    exec(() => addWorkCardComment(card.id, text), {
      success: w.commentSent,
      onSuccess: () => {
        setNewComment("");
        listWorkCardComments(card.id).then((res) => {
          if (res.ok) setComments(res.data);
        });
      },
    });
  };

  if (!card) return null;

  const persistChecklist = (next: ChecklistItem[]) => {
    setChecklist(next);
    exec(() => updateWorkCardChecklist(card.id, next));
  };

  const toggleItem = (id: string) => persistChecklist(checklist.map((i) => (i.id === id ? { ...i, done: !i.done } : i)));
  const removeItem = (id: string) => persistChecklist(checklist.filter((i) => i.id !== id));
  const addItem = () => {
    const text = newItem.trim();
    if (!text) return;
    persistChecklist([...checklist, { id: crypto.randomUUID(), text, done: false }]);
    setNewItem("");
  };
  const addAttachment = () => {
    const url = newAttachmentUrl.trim();
    if (!url) return;
    exec(() => addWorkCardAttachment(card.id, { url, label: newAttachmentLabel.trim() || undefined }), {
      success: w.attachmentAdded,
      onSuccess: () => {
        setNewAttachmentUrl("");
        setNewAttachmentLabel("");
        listWorkCardAttachments(card.id).then((res) => {
          if (res.ok) setAttachments(res.data);
        });
      },
    });
  };
  const removeAttachment = (id: string) => {
    exec(() => deleteWorkCardAttachment(id), {
      success: w.attachmentDeleted,
      onSuccess: () => setAttachments((prev) => prev.filter((a) => a.id !== id)),
    });
  };

  const saveInfo = () => {
    // Gom email đang gõ dở (chưa nhấn Enter) vào danh sách; null = sai định dạng, lỗi đã hiện ở ô nhập.
    const finalAssignees = assigneesRef.current ? assigneesRef.current.flush() : assignees;
    if (!finalAssignees) return;
    exec(
      () =>
        updateWorkCard(card.id, {
          listId: column,
          label: label || undefined,
          title,
          description: description || undefined,
          assignees: finalAssignees,
          teamId: teamId || undefined,
          reviewerEmail: reviewerEmail || undefined,
          dueDate: dueDate || undefined,
          startDate: startDate || undefined,
          priority,
        }),
      { success: w.cardUpdated, onSuccess: onClose },
    );
  };

  const approveCard = () => {
    if (!doneListId) return;
    exec(() => moveWorkCard(card.id, doneListId), { success: w.cardApproved, onSuccess: onClose });
  };

  const showApprove = canApproveNow && !!reviewListId && !!doneListId && column === reviewListId;
  // Thẻ đã được duyệt (nằm ở cột Hoàn thành) — chỉ chủ bảng mới được sửa, người khác chỉ xem.
  const locked = !canApproveNow && !!doneListId && column === doneListId;

  if (!mounted) return null;

  return createPortal(
    <dialog
      ref={ref}
      className="side-panel"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      {open && (
        <>
          <div className="flex shrink-0 items-center justify-between gap-4 border-b border-line p-5">
            <h2 className="text-lg font-semibold">{w.cardDetailTitle}</h2>
            <button type="button" className="icon-btn icon-btn-plain" onClick={onClose} aria-label={t.common.close}>
              <X className="size-5" aria-hidden />
            </button>
          </div>

          <div className="grid min-h-0 min-w-0 flex-1 gap-4 overflow-y-auto p-5">
            {locked && <p className="rounded-xl bg-surface-3 px-3 py-2 text-sm text-muted">{w.cardLocked}</p>}
            <label className="field">
              <span className="label">{w.cardTitle}</span>
              <input
                className="input !h-auto border-transparent bg-transparent !px-0 text-xl font-semibold shadow-none focus:border-line focus:bg-surface-2/60 focus:px-3"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={160}
                autoFocus
                disabled={locked}
              />
            </label>
            <div className="rounded-xl border border-line p-4">
              <label className="field">
                <span className="label inline-flex items-center gap-1.5"><AlignLeft className="size-3.5" aria-hidden /> {w.cardDescription}</span>
                <textarea
                  className="input"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={w.cardDescriptionPh}
                  maxLength={2000}
                  rows={3}
                  disabled={locked}
                />
              </label>
            </div>
            <div className="grid min-w-0 gap-4 rounded-xl border border-line p-4 sm:grid-cols-2">
              <label className="field">
                <span className="label inline-flex items-center gap-1.5"><Columns3 className="size-3.5" aria-hidden /> {w.fieldColumn}</span>
                <ColumnSelect lists={lists} value={column} onChange={setColumn} disabled={locked} />
              </label>
              <label className="field">
                <span className="label inline-flex items-center gap-1.5"><Flag className="size-3.5" aria-hidden /> {w.priorityTitle}</span>
                <PrioritySelect value={priority} onChange={setPriority} disabled={locked} />
              </label>
            </div>

            <div className="rounded-xl border border-line p-4">
              <p className="label mb-2 inline-flex items-center gap-1.5">
                <Users className="size-3.5" aria-hidden /> {w.peopleTitle}
              </p>
              <div className="grid gap-4">
                <label className="field">
                  <span className="label">{w.cardAssignee}</span>
                  <AssigneesPicker ref={assigneesRef} value={assignees} onChange={setAssignees} members={members} placeholder={w.cardAssigneesPh} disabled={!canDelete || locked} />
                  <span className="mt-1 block text-xs text-muted">{w.cardAssigneesHint}</span>
                </label>
                <label className="field">
                  <span className="label">{w.cardReviewer}</span>
                  <AssigneePicker value={reviewerEmail} onChange={setReviewerEmail} members={members} placeholder={w.cardReviewerPh} disabled={locked} />
                  <span className="mt-1 block text-xs text-muted">{w.cardReviewerHint}</span>
                </label>
                {canDelete && teams.length > 0 && (
                  <label className="field">
                    <span className="label">{w.cardTeam}</span>
                    <select className="input" value={teamId} onChange={(e) => setTeamId(e.target.value)} disabled={locked}>
                      <option value="">{w.cardTeamNone}</option>
                      {teams.map((team) => (
                        <option key={team.id} value={team.id}>
                          {team.name}
                        </option>
                      ))}
                    </select>
                    <span className="mt-1 block text-xs text-muted">{w.cardTeamHint}</span>
                  </label>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-line p-4">
              <p className="label mb-2 inline-flex items-center gap-1.5">
                <Calendar className="size-3.5" aria-hidden /> {w.timelineTitle}
              </p>
              <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                <label className="field min-w-0">
                  <span className="label">{w.startDateLabel}</span>
                  <input className="input w-full min-w-0" type="datetime-local" value={startDate} onChange={(e) => setStartDate(e.target.value)} disabled={locked} />
                </label>
                <label className="field min-w-0">
                  <span className="label">{w.cardDue}</span>
                  <input className="input w-full min-w-0" type="datetime-local" value={dueDate} onChange={(e) => setDueDate(e.target.value)} disabled={locked} />
                </label>
              </div>
            </div>

            <div className="rounded-xl border border-line p-4">
              <p className="label mb-2 inline-flex items-center gap-1.5">
                <ListChecks className="size-3.5" aria-hidden /> {w.checklistTitle}
                {checklist.length > 0 && <span className="tabular text-muted">({checklist.filter((i) => i.done).length}/{checklist.length})</span>}
              </p>
              {checklist.length === 0 ? (
                <p className="text-sm text-muted">{w.checklistEmpty}</p>
              ) : (
                <ul className="space-y-2">
                  {checklist.map((item) => (
                    <li
                      key={item.id}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        if (!draggedItemId || draggedItemId === item.id) return;
                        const rect = e.currentTarget.getBoundingClientRect();
                        const position = e.clientY > rect.top + rect.height / 2 ? "after" : "before";
                        const next = reorderIds(checklist.map((i) => i.id), draggedItemId, item.id, position).map(
                          (id) => checklist.find((i) => i.id === id)!,
                        );
                        persistChecklist(next);
                        setDraggedItemId(null);
                      }}
                    >
                      <div className="flex items-center gap-2">
                        {!locked && (
                          <span
                            draggable
                            onDragStart={() => setDraggedItemId(item.id)}
                            aria-label={w.dragHandleLabel}
                            className="inline-flex shrink-0 cursor-grab text-muted active:cursor-grabbing"
                          >
                            <GripVertical className="size-3.5" aria-hidden />
                          </span>
                        )}
                        <input
                          type="checkbox"
                          className="size-4 shrink-0 accent-[var(--ink)]"
                          checked={item.done}
                          onChange={() => toggleItem(item.id)}
                          disabled={locked}
                        />
                        <span className={cn("flex-1 text-sm", item.done && "text-muted line-through")}>{item.text}</span>
                        {!locked && (
                          <button type="button" className="icon-btn icon-btn-plain size-6 shrink-0" onClick={() => removeItem(item.id)} aria-label={w.deleteCardBtn}>
                            <X className="size-3.5" aria-hidden />
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {!locked && (
                <div className="mt-2 flex gap-2">
                  <input
                    className="input flex-1"
                    value={newItem}
                    onChange={(e) => setNewItem(e.target.value)}
                    placeholder={w.checklistAddPh}
                    maxLength={200}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addItem();
                      }
                    }}
                  />
                  <button type="button" className="btn btn-soft" onClick={addItem}>
                    {w.checklistAdd}
                  </button>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-line p-4">
              <p className="label mb-2 inline-flex items-center gap-1.5">
                <Paperclip className="size-3.5" aria-hidden /> {w.attachmentsTitle}
                {attachments.length > 0 && <span className="tabular text-muted">({attachments.length})</span>}
              </p>
              {attachments.length === 0 ? (
                <p className="text-sm text-muted">{w.attachmentsEmpty}</p>
              ) : (
                <ul className="space-y-1.5">
                  {attachments.map((a) => (
                    <li key={a.id} className="flex items-center gap-2 rounded-xl border border-line bg-surface-2/60 px-3 py-2">
                      <Paperclip className="size-4 shrink-0 text-muted" aria-hidden />
                      <a href={a.url} target="_blank" rel="noopener noreferrer" className="flex-1 truncate text-sm hover:underline">
                        {a.label || a.url}
                      </a>
                      {!locked && (
                        <button
                          type="button"
                          className="icon-btn icon-btn-plain size-6 shrink-0"
                          onClick={() => removeAttachment(a.id)}
                          aria-label={w.deleteCardBtn}
                        >
                          <X className="size-3.5" aria-hidden />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {!locked && (
                <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                  <input
                    className="input flex-1"
                    value={newAttachmentUrl}
                    onChange={(e) => setNewAttachmentUrl(e.target.value)}
                    placeholder={w.attachmentUrlPh}
                    maxLength={2000}
                  />
                  <input
                    className="input flex-1"
                    value={newAttachmentLabel}
                    onChange={(e) => setNewAttachmentLabel(e.target.value)}
                    placeholder={w.attachmentLabelPh}
                    maxLength={80}
                  />
                  <button type="button" className="btn btn-soft" onClick={addAttachment}>
                    {w.attachmentAdd}
                  </button>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-line p-4">
              <p className="label mb-2 inline-flex items-center gap-1.5">
                <MessageSquare className="size-3.5" aria-hidden /> {w.commentsTitle}
                {comments.length > 0 && <span className="tabular text-muted">({comments.length})</span>}
              </p>
              {comments.length === 0 ? (
                <p className="text-sm text-muted">{w.commentsEmpty}</p>
              ) : (
                <ul className="space-y-3">
                  {comments.map((c) => (
                    <li key={c.id} className="flex items-start gap-2">
                      <Avatar name={c.userName ?? "?"} image={c.userImage} size={24} />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-muted">{c.userName ?? "?"}</p>
                        <p className="text-sm">{c.content}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-2 flex gap-2">
                <input
                  className="input flex-1"
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder={w.commentPh}
                  maxLength={1000}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      postComment();
                    }
                  }}
                />
                <button type="button" className="btn btn-soft" disabled={pending} onClick={postComment}>
                  {w.commentSend}
                </button>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center justify-between gap-3 border-t border-line p-5">
            {canDelete ? (
              <button
                type="button"
                className="text-sm font-medium text-danger"
                disabled={pending}
                onClick={() => {
                  if (!window.confirm(w.deleteCard)) return;
                  exec(() => deleteWorkCard(card.id), { success: w.cardDeleted, onSuccess: onClose });
                }}
              >
                {w.deleteCardBtn}
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              {showApprove && (
                <button type="button" className="btn btn-soft text-jade-ink" disabled={pending} onClick={approveCard}>
                  {w.approveCard}
                </button>
              )}
              {locked ? (
                <button type="button" className="btn btn-soft" onClick={onClose}>
                  {t.common.close}
                </button>
              ) : (
                <button type="button" className="btn btn-primary" disabled={pending} onClick={saveInfo}>
                  {w.save}
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </dialog>,
    document.body,
  );
}

/** Dropdown tuỳ chỉnh cho mức độ ưu tiên — mỗi lựa chọn có icon + màu riêng, điều mà thẻ
 * <option> gốc của trình duyệt không hỗ trợ. */
export function PrioritySelect({
  value,
  onChange,
  disabled,
}: {
  value: WorkCardPriority;
  onChange: (v: WorkCardPriority) => void;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const w = t.work.workspace;
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const options: WorkCardPriority[] = ["LOW", "NORMAL", "URGENT"];
  const priorityLabel: Record<WorkCardPriority, string> = { LOW: w.priorityLow, NORMAL: w.priorityNormal, URGENT: w.priorityUrgent };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const Icon = PRIORITY_ICON[value];

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        className="input flex w-full items-center justify-between gap-2 text-left"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
      >
        <span className={cn("flex min-w-0 flex-1 items-center gap-1.5 font-medium", PRIORITY_TEXT_CLASS[value])}>
          <Icon className="size-4 shrink-0" aria-hidden /> <span className="truncate">{priorityLabel[value]}</span>
        </span>
        <ChevronDown className="size-4 shrink-0 text-muted" aria-hidden />
      </button>
      {open && (
        <ul role="listbox" className="rise absolute z-20 mt-1.5 w-full overflow-hidden rounded-2xl border border-line bg-surface p-1.5 shadow-pop">
          {options.map((p) => {
            const OptIcon = PRIORITY_ICON[p];
            const selected = p === value;
            return (
              <li key={p}>
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className={cn("flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left hover:bg-surface-2", PRIORITY_TEXT_CLASS[p])}
                  onClick={() => {
                    onChange(p);
                    setOpen(false);
                  }}
                >
                  <OptIcon className="size-4 shrink-0" aria-hidden />
                  <span className="flex-1 truncate font-medium">{priorityLabel[p]}</span>
                  {selected && <Check className="size-3.5 shrink-0" aria-hidden />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Dropdown tuỳ chỉnh cho cột (trạng thái) — mỗi cột có icon + màu riêng theo đúng quy ước
 * dùng chung với Kanban/Danh sách (STATUS_ICON/STATUS_TEXT_CLASS), điều <option> gốc không làm được. */
function ColumnSelect({
  lists,
  value,
  onChange,
  disabled,
}: {
  lists: { id: string; name: string; rawName: string }[];
  value: string;
  onChange: (id: string) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const current = lists.find((l) => l.id === value);
  const CurrentIcon = (current && STATUS_ICON[current.rawName]) || Columns3;
  const currentTextClass = (current && STATUS_TEXT_CLASS[current.rawName]) || "";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        className="input flex w-full items-center justify-between gap-2 text-left"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
      >
        <span className={cn("flex min-w-0 flex-1 items-center gap-1.5 font-medium", currentTextClass)}>
          <CurrentIcon className="size-4 shrink-0" aria-hidden /> <span className="truncate">{current?.name ?? ""}</span>
        </span>
        <ChevronDown className="size-4 shrink-0 text-muted" aria-hidden />
      </button>
      {open && (
        <ul role="listbox" className="rise absolute z-20 mt-1.5 w-full overflow-hidden rounded-2xl border border-line bg-surface p-1.5 shadow-pop">
          {lists.map((l) => {
            const Icon = STATUS_ICON[l.rawName] || Columns3;
            const textClass = STATUS_TEXT_CLASS[l.rawName] || "";
            const selected = l.id === value;
            return (
              <li key={l.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className={cn("flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left hover:bg-surface-2", textClass)}
                  onClick={() => {
                    onChange(l.id);
                    setOpen(false);
                  }}
                >
                  <Icon className="size-4 shrink-0" aria-hidden />
                  <span className="flex-1 truncate font-medium">{l.name}</span>
                  {selected && <Check className="size-3.5 shrink-0" aria-hidden />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
