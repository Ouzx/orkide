import { m } from "@orkide/i18n/messages";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@orkide/ui/kit/alert-dialog";
import { Button } from "@orkide/ui/kit/button";
import { useBlocker } from "@tanstack/react-router";
import { History } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";

import { useAdmin } from "../context.tsx";

interface Kept<T> {
  readonly savedAt: number;
  readonly value: T;
}

/** Storage can be full, disabled or private; a draft is a convenience, never a failure. */
const read = <T,>(key: string): Kept<T> | undefined => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as Kept<T>) : undefined;
  } catch {
    return undefined;
  }
};

const write = (key: string, kept?: Kept<unknown>) => {
  try {
    if (kept) {
      localStorage.setItem(key, JSON.stringify(kept));
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // Nothing to keep it in: the leave guard still protects the edits.
  }
};

/**
 * Keeps an editor's unsaved work: while `value` differs from `saved`, leaving asks first (the
 * browser's prompt when the tab closes, a dialog for an in-app link) and a copy is kept in this
 * browser's localStorage under `key`. A copy an earlier visit left behind is offered with a
 * restore or discard choice; it is dropped once `value` matches `saved` again (saved, or undone).
 */
export const useKeptDraft = <T,>({
  key,
  value,
  saved,
  onRestore,
}: {
  readonly key: string;
  readonly value: T;
  readonly saved: T;
  readonly onRestore: (value: T) => void;
}): {
  /** The restore offer and the leave dialog, to render once. */
  readonly ui: ReactNode;
  readonly whileSaving: (save: () => Promise<unknown>) => Promise<boolean>;
} => {
  const { locale, options } = useAdmin();
  const storageKey = `orkide:draft:${key}`;
  const dirty = JSON.stringify(value) !== JSON.stringify(saved);
  const [offered, setOffered] = useState(() => {
    const kept = read<T>(storageKey);
    return kept && JSON.stringify(kept.value) !== JSON.stringify(saved)
      ? kept
      : undefined;
  });
  // A save in flight may navigate (a new document moves to its own URL); that is no leaving.
  const saving = useRef(false);

  const blocker = useBlocker({
    disabled: !dirty,
    enableBeforeUnload: () => dirty && !saving.current,
    shouldBlockFn: () => !saving.current,
    withResolver: true,
  });
  const dates = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        dateStyle: "medium",
        timeStyle: "short",
      }),
    [locale]
  );

  useEffect(() => {
    // Until the earlier copy is restored or discarded, it is what storage keeps.
    if (offered) {
      return;
    }
    const timer = setTimeout(
      () =>
        write(storageKey, dirty ? { savedAt: Date.now(), value } : undefined),
      400
    );
    return () => clearTimeout(timer);
  }, [storageKey, value, dirty, offered]);

  const ui = (
    <>
      {offered ? (
        <output className="o-card mb-6 flex flex-wrap items-center gap-3 border-warn p-4">
          <History aria-hidden="true" className="size-5 text-warn" />
          <span className="min-w-48 flex-1 text-sm">
            {m.admin_draft_found(
              { date: dates.format(offered.savedAt) },
              options
            )}
          </span>
          <Button
            type="button"
            onClick={() => {
              onRestore(offered.value);
              setOffered(undefined);
            }}
          >
            {m.admin_draft_restore({}, options)}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              write(storageKey);
              setOffered(undefined);
            }}
          >
            {m.admin_draft_discard({}, options)}
          </Button>
        </output>
      ) : null}
      <AlertDialog
        open={blocker.status === "blocked"}
        onOpenChange={(open) => (open ? undefined : blocker.reset?.())}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {m.admin_draft_leave_title({}, options)}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {m.admin_draft_leave({}, options)}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              {m.admin_draft_stay({}, options)}
            </AlertDialogCancel>
            <AlertDialogAction onClick={() => blocker.proceed?.()}>
              {m.admin_draft_leave_confirm({}, options)}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );

  /** Runs a save with the guard off (it may navigate); whether it succeeded. */
  const whileSaving = async (save: () => Promise<unknown>) => {
    saving.current = true;
    try {
      await save();
      saving.current = false;
      // Saved: the copy goes now, even if the save moved the form off the page (a new document).
      write(storageKey);
      return true;
    } catch {
      // The page shows the problem; the work stays unsaved.
      saving.current = false;
      return false;
    }
  };

  return { ui, whileSaving };
};
