'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  MessageCircle,
  MessageSquarePlus,
  Reply,
  Send,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  useCreatePersonComment,
  useDeletePersonComment,
  usePersonComments,
  useUpdatePersonComment,
} from '@/hooks/use-comments';
import type { CommentCategory, PersonComment } from '@/types/portal';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

const CATEGORY_META: Record<CommentCategory, { label: string; cls: string }> = {
  discussion: { label: 'Thảo luận', cls: 'bg-stone-100 text-stone-700 border-stone-200' },
  correction: { label: 'Góp ý đính chính', cls: 'bg-amber-100 text-amber-900 border-amber-200' },
};

function initialsFromName(name: string | null | undefined): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

interface PersonCommentsSectionProps {
  personId: number;
  variant?: 'full' | 'sidebar';
}

export function PersonCommentsSection({
  personId,
  variant = 'full',
}: PersonCommentsSectionProps) {
  const { data, isLoading } = usePersonComments(personId);
  const createMut = useCreatePersonComment(personId);
  const updateMut = useUpdatePersonComment(personId);
  const deleteMut = useDeletePersonComment(personId);

  const [sidebarExpanded, setSidebarExpanded] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [replyTo, setReplyTo] = useState<PersonComment | null>(null);
  const [category, setCategory] = useState<CommentCategory>('discussion');
  const [content, setContent] = useState('');

  const comments = useMemo(() => data?.comments ?? [], [data?.comments]);

  const { roots, repliesByParent } = useMemo(() => {
    const r: PersonComment[] = [];
    const map = new Map<number, PersonComment[]>();
    for (const c of comments) {
      if (c.parent_id) {
        const list = map.get(c.parent_id) ?? [];
        list.push(c);
        map.set(c.parent_id, list);
      } else {
        r.push(c);
      }
    }
    return { roots: r, repliesByParent: map };
  }, [comments]);

  async function handleSubmit() {
    if (!content.trim()) return;
    try {
      await createMut.mutateAsync({
        content: content.trim(),
        category: replyTo ? 'discussion' : category,
        parent_id: replyTo?.id ?? null,
      });
      setContent('');
      setReplyTo(null);
      setShowForm(false);
      toast.success('Đã gửi bình luận thảo luận');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Không thể gửi bình luận');
    }
  }

  function openComposer(parent?: PersonComment) {
    if (parent) {
      setReplyTo(parent);
      setCategory('discussion');
    } else {
      setReplyTo(null);
    }
    setShowForm(true);
  }

  if (variant === 'sidebar') {
    return (
      <div className="space-y-2 rounded-xl border border-border/80 bg-muted/30 p-2.5">
        <div className="flex items-center justify-between gap-1.5">
          <button
            type="button"
            onClick={() => setSidebarExpanded((v) => !v)}
            className="flex flex-1 items-center gap-1.5 text-left text-xs font-semibold text-foreground hover:text-primary"
          >
            <MessageCircle className="h-3.5 w-3.5 text-primary" />
            <span>Thảo luận &amp; Góp ý ({comments.length})</span>
            {sidebarExpanded ? (
              <ChevronUp className="ml-auto h-3.5 w-3.5 text-muted-foreground" />
            ) : (
              <ChevronDown className="ml-auto h-3.5 w-3.5 text-muted-foreground" />
            )}
          </button>
          <Link
            href={`/person/${personId}`}
            className="inline-flex shrink-0 items-center gap-0.5 rounded-md border bg-background px-2 py-1 text-[10px] font-medium text-muted-foreground hover:border-primary/40 hover:text-primary"
            title="Mở trang hồ sơ riêng"
          >
            Trang riêng
            <ExternalLink className="h-2.5 w-2.5" />
          </Link>
        </div>

        {sidebarExpanded && (
          <div className="space-y-2.5 border-t pt-2">
            {!showForm ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 w-full gap-1.5 bg-background text-xs"
                onClick={() => openComposer()}
              >
                <MessageSquarePlus className="h-3.5 w-3.5 text-primary" />
                Viết bình luận / góp ý
              </Button>
            ) : (
              <div className="space-y-2 rounded-lg border bg-background p-2">
                {replyTo && (
                  <p className="text-[11px] text-muted-foreground">
                    Trả lời <strong>{replyTo.author_name || 'Thành viên'}</strong>
                  </p>
                )}
                {!replyTo && (
                  <div className="flex flex-wrap gap-1">
                    {(Object.entries(CATEGORY_META) as [CommentCategory, { label: string; cls: string }][]).map(
                      ([key, meta]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setCategory(key)}
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-medium transition-colors ${
                            category === key
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'border-border bg-muted/40 text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {meta.label}
                        </button>
                      ),
                    )}
                  </div>
                )}
                <Textarea
                  rows={2}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Nhắn góp ý, hỏi lại năm sinh hoặc chia sẻ kỷ niệm..."
                  className="text-xs"
                />
                <div className="flex justify-end gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-xs"
                    onClick={() => {
                      setShowForm(false);
                      setReplyTo(null);
                    }}
                  >
                    Hủy
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    className="h-7 gap-1 px-2.5 text-xs"
                    disabled={createMut.isPending || !content.trim()}
                    onClick={handleSubmit}
                  >
                    <Send className="h-3 w-3" />
                    Gửi
                  </Button>
                </div>
              </div>
            )}

            {isLoading ? (
              <p className="text-[11px] text-muted-foreground">Đang tải thảo luận...</p>
            ) : comments.length === 0 ? (
              <p className="text-[11px] text-muted-foreground">
                Chưa có bình luận nào. Nếu chưa chắc chắn để sửa trực tiếp, hãy để lại góp ý tại đây.
              </p>
            ) : (
              <ul className="max-h-52 space-y-2 overflow-y-auto pr-0.5">
                {roots.map((c) => {
                  const meta = CATEGORY_META[c.category] || CATEGORY_META.discussion;
                  const replies = repliesByParent.get(c.id) ?? [];
                  const commentText = c.content || c.body;
                  return (
                    <li key={c.id} className="rounded-lg border bg-background p-2 text-xs">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-semibold text-foreground">
                          {c.author_name || 'Thành viên'}
                        </span>
                        <Badge variant="outline" className={`h-4 px-1.5 text-[9px] ${meta.cls}`}>
                          {meta.label}
                        </Badge>
                      </div>
                      <p className="mt-1 whitespace-pre-line text-foreground/85">{commentText}</p>
                      <div className="mt-1 flex items-center gap-2 text-[10px] text-muted-foreground">
                        <span>{new Date(c.created_at).toLocaleDateString('vi-VN')}</span>
                        <button
                          type="button"
                          onClick={() => openComposer(c)}
                          className="hover:text-primary"
                        >
                          Trả lời
                        </button>
                        {c.can_delete !== false && (
                          <button
                            type="button"
                            onClick={() =>
                              deleteMut
                                .mutateAsync(c.id)
                                .then(() => toast.success('Đã xóa bình luận'))
                            }
                            className="hover:text-destructive"
                          >
                            Xóa
                          </button>
                        )}
                      </div>
                      {replies.length > 0 && (
                        <ul className="mt-1.5 space-y-1 border-l-2 border-primary/20 pl-2">
                          {replies.map((rep) => (
                            <li key={rep.id} className="text-[11px]">
                              <span className="font-semibold">
                                {rep.author_name || 'Thành viên'}:{' '}
                              </span>
                              <span className="text-foreground/85">{rep.content || rep.body}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <section className="rounded-2xl border bg-muted/20 p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold sm:text-base">
            <MessageCircle className="h-4.5 w-4.5 text-primary" />
            Thảo luận &amp; Góp ý ({comments.length})
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Dành cho con cháu trao đổi, góp ý đính chính thông tin hoặc chia sẻ kỷ niệm về thành viên này.
          </p>
        </div>

        {data?.can_comment !== false && !showForm && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="gap-1.5 bg-background"
            onClick={() => openComposer()}
          >
            <MessageSquarePlus className="h-4 w-4 text-primary" />
            Viết bình luận / góp ý
          </Button>
        )}
      </div>

      {showForm && (
        <div className="mt-4 space-y-3 rounded-xl border border-primary/25 bg-background p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {replyTo ? (
              <p className="text-xs text-muted-foreground">
                Đang trả lời bình luận của <strong>{replyTo.author_name || 'Thành viên'}</strong>
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {(Object.entries(CATEGORY_META) as [CommentCategory, { label: string; cls: string }][]).map(
                  ([key, meta]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setCategory(key)}
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                        category === key
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-muted/40 text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {meta.label}
                    </button>
                  ),
                )}
              </div>
            )}
          </div>

          <Textarea
            rows={3}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="VD: Hình như cụ mất ngày 12/5 âm lịch, các bác ở quê kiểm tra giúp cháu với ạ..."
            className="text-sm"
            autoFocus
          />

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setShowForm(false);
                setReplyTo(null);
              }}
            >
              Hủy
            </Button>
            <Button
              type="button"
              size="sm"
              className="gap-1.5"
              disabled={createMut.isPending || !content.trim()}
              onClick={handleSubmit}
            >
              <Send className="h-3.5 w-3.5" />
              {createMut.isPending ? 'Đang gửi...' : 'Đăng bình luận'}
            </Button>
          </div>
        </div>
      )}

      <div className="mt-4">
        {isLoading ? (
          <p className="text-xs text-muted-foreground">Đang tải thảo luận...</p>
        ) : roots.length === 0 ? (
          <div className="rounded-xl border border-dashed bg-background/70 p-5 text-center">
            <p className="text-sm text-muted-foreground">Chưa có thảo luận hay góp ý nào.</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Nếu bạn chưa chắc chắn để sửa trực tiếp, hãy bấm nút &ldquo;Viết bình luận / góp
              ý&rdquo; để cả nhà cùng đối chiếu.
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {roots.map((c) => {
              const meta = CATEGORY_META[c.category] || CATEGORY_META.discussion;
              const replies = repliesByParent.get(c.id) ?? [];
              const isResolved = Boolean(c.is_resolved ?? c.resolved);
              const commentText = c.content || c.body;
              const canResolve = c.can_resolve ?? data?.can_moderate ?? true;
              const canDelete = c.can_delete ?? true;

              return (
                <li
                  key={c.id}
                  className={`rounded-xl border p-3.5 ${
                    isResolved
                      ? 'border-emerald-200 bg-emerald-50/35 dark:bg-emerald-950/20'
                      : 'bg-background'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <Avatar className="h-8 w-8 shrink-0">
                      <AvatarFallback className="text-xs font-semibold">
                        {initialsFromName(c.author_name)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold">
                          {c.author_name || 'Thành viên'}
                        </span>
                        <Badge variant="outline" className={`h-5 px-2 text-[10px] ${meta.cls}`}>
                          {meta.label}
                        </Badge>
                        {isResolved && (
                          <Badge className="h-5 gap-1 bg-emerald-100 px-2 text-[10px] text-emerald-800 hover:bg-emerald-100">
                            <CheckCircle2 className="h-3 w-3" />
                            Đã đối chiếu
                          </Badge>
                        )}
                        <span className="ml-auto text-[11px] text-muted-foreground">
                          {new Date(c.created_at).toLocaleString('vi-VN')}
                        </span>
                      </div>

                      <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-foreground/85">
                        {commentText}
                      </p>

                      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                        {data?.can_comment !== false && (
                          <button
                            type="button"
                            onClick={() => openComposer(c)}
                            className="inline-flex items-center gap-1 font-medium hover:text-primary"
                          >
                            <Reply className="h-3.5 w-3.5" />
                            Trả lời
                          </button>
                        )}
                        {canResolve && (
                          <button
                            type="button"
                            disabled={updateMut.isPending}
                            onClick={() =>
                              updateMut
                                .mutateAsync({ commentId: c.id, is_resolved: !isResolved })
                                .then(() =>
                                  toast.success(
                                    isResolved ? 'Đã mở lại góp ý' : 'Đã đánh dấu đã đối chiếu',
                                  ),
                                )
                                .catch((err) =>
                                  toast.error(
                                    err instanceof Error ? err.message : 'Không thể cập nhật',
                                  ),
                                )
                            }
                            className="inline-flex items-center gap-1 font-medium hover:text-emerald-700"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {isResolved ? 'Mở lại' : 'Đánh dấu đã xử lý'}
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            disabled={deleteMut.isPending}
                            onClick={() =>
                              deleteMut
                                .mutateAsync(c.id)
                                .then(() => toast.success('Đã xóa bình luận'))
                                .catch((err) =>
                                  toast.error(
                                    err instanceof Error ? err.message : 'Không thể xóa',
                                  ),
                                )
                            }
                            className="inline-flex items-center gap-1 hover:text-destructive"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Xóa
                          </button>
                        )}
                      </div>

                      {replies.length > 0 && (
                        <ul className="mt-3 space-y-2 border-l-2 border-primary/20 pl-3">
                          {replies.map((rep) => (
                            <li key={rep.id} className="rounded-lg bg-muted/50 p-2.5 text-xs">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold">
                                  {rep.author_name || 'Thành viên'}
                                </span>
                                <div className="flex items-center gap-2">
                                  <span className="text-[10px] text-muted-foreground">
                                    {new Date(rep.created_at).toLocaleString('vi-VN')}
                                  </span>
                                  {rep.can_delete !== false && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        deleteMut
                                          .mutateAsync(rep.id)
                                          .then(() => toast.success('Đã xóa phản hồi'))
                                      }
                                      className="text-muted-foreground hover:text-destructive"
                                      title="Xóa phản hồi"
                                    >
                                      <Trash2 className="h-3 w-3" />
                                    </button>
                                  )}
                                </div>
                              </div>
                              <p className="mt-1 whitespace-pre-line text-foreground/85">
                                {rep.content || rep.body}
                              </p>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
