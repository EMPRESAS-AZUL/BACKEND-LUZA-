"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { handleActionResult } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Textarea } from "@/components/ui/input";
import { formatDateTime } from "@/lib/format";
import { createNoteAction, deleteNoteAction } from "../actions";

type Note = { id: string; body: string; createdAt: Date; authorId: string; author: { name: string } };

export function NotesPanel({
  target,
  notes,
  currentUserId,
  canCreate,
  canDeleteAny,
}: {
  target: { leadId?: string; clientId?: string; dealId?: string };
  notes: Note[];
  currentUserId: string;
  canCreate: boolean;
  canDeleteAny: boolean;
}) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!body.trim()) {
      setError("Escreva a anotação.");
      return;
    }
    setError(undefined);
    startTransition(async () => {
      const result = await createNoteAction({ ...target, body });
      if (handleActionResult(result)) {
        setBody("");
        router.refresh();
      } else {
        setError(result.error.fieldErrors?.body?.[0]);
      }
    });
  }

  return (
    <div className="flex flex-col">
      {canCreate ? (
        <form onSubmit={submit} noValidate className="flex flex-col gap-2 border-b border-line-soft px-5 py-3">
          <label htmlFor="nova-anotacao" className="sr-only">
            Nova anotação
          </label>
          <Textarea
            id="nova-anotacao"
            rows={2}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder="Registrar uma anotação…"
            maxLength={5000}
            aria-invalid={error ? true : undefined}
          />
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-danger">{error}</p>
            <Button type="submit" size="sm" variant="secondary" loading={pending}>
              Adicionar
            </Button>
          </div>
        </form>
      ) : null}
      {notes.length === 0 ? (
        <p className="px-5 py-4 text-sm text-ink-3">Nenhuma anotação.</p>
      ) : (
        <ul className="divide-y divide-line-soft">
          {notes.map((note) => (
            <li key={note.id} className="group flex gap-3 px-5 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm whitespace-pre-line text-ink">{note.body}</p>
                <p className="mt-1 text-xs text-ink-3">
                  {note.author.name} · {formatDateTime(note.createdAt)}
                </p>
              </div>
              {note.authorId === currentUserId || canDeleteAny ? (
                <ConfirmDialog
                  trigger={
                    <Button size="icon-sm" variant="ghost" aria-label="Excluir anotação">
                      <Trash2 />
                    </Button>
                  }
                  title="Excluir anotação?"
                  description="A anotação será removida definitivamente."
                  confirmLabel="Excluir"
                  onConfirm={async () => {
                    const result = await deleteNoteAction(note.id);
                    if (handleActionResult(result)) {
                      router.refresh();
                      return true;
                    }
                    return false;
                  }}
                />
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
