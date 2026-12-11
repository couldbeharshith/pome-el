"use client";

import { startTransition, useActionState, type ReactNode } from "react";
import type { FormState } from "./actions";

export function ActionForm({ action, label, children, className = "" }: {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  label: string;
  children: ReactNode;
  className?: string;
}) {
  const [state, submit, isPending] = useActionState(action, {});
  return <form action={submit} className={"action-form " + className} onSubmit={(event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => submit(data));
  }}>
    <fieldset disabled={isPending}>
      {children}
      <div className="form-footer">
        <button className="visualize" type="submit">{isPending ? "Saving…" : label}</button>
        {state.error && <p className="form-error" role="alert">{state.error}</p>}
        {state.message && <p className="form-success" role="status">{state.message}</p>}
      </div>
    </fieldset>
  </form>;
}
