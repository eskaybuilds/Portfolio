"use client";

import { useState, type FormEvent } from "react";
import { booksFormKey } from "@/content/site";
import { button } from "../section";

const field = "mt-1 block w-full rounded-md border border-line bg-background px-3 py-2";
const label = "block text-sm font-semibold";

export function RecommendForm() {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    if (!String(data.get("name") ?? "").trim()) data.set("name", "Anonymous");
    setState("sending");
    try {
      const res = await fetch("https://api.web3forms.com/submit", { method: "POST", body: data });
      const json = await res.json();
      if (!json.success) throw new Error(json.message);
      form.reset();
      setState("sent");
    } catch {
      setState("error");
    }
  }

  return (
    <form onSubmit={submit} className="mt-6 grid max-w-xl gap-4">
      <input type="hidden" name="access_key" value={booksFormKey} />
      <input type="hidden" name="subject" value="New book recommendation" />
      {/* Honeypot: Web3Forms drops any submission where this box is ticked. */}
      <input type="checkbox" name="botcheck" className="hidden" tabIndex={-1} autoComplete="off" />

      <label className={label}>
        Book title
        <input name="book" required maxLength={200} className={field} />
      </label>
      <label className={label}>
        Author <span className="font-normal text-muted">(optional)</span>
        <input name="author" maxLength={200} className={field} />
      </label>
      <label className={label}>
        Why should I read it? <span className="font-normal text-muted">(optional)</span>
        <textarea name="why" maxLength={1000} rows={3} className={field} />
      </label>
      <label className={label}>
        Your name <span className="font-normal text-muted">(optional)</span>
        <input name="name" maxLength={100} placeholder="Leave blank to stay anonymous" className={field} />
      </label>

      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={state === "sending"} className={`${button} border-line disabled:opacity-60`}>
          {state === "sending" ? "Sending…" : "Send recommendation"}
        </button>
        <p aria-live="polite" className="text-sm text-muted">
          {state === "sent" && "Thanks! I'll take a look."}
          {state === "error" && "Something went wrong. Please try again, or email me instead."}
        </p>
      </div>
    </form>
  );
}
