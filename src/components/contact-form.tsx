"use client";

import Link from "next/link";
import type { ChangeEvent, FormEvent } from "react";
import { useState } from "react";

const MAX_MESSAGE_LENGTH = 1000;

interface ContactState {
  firstName: string;
  lastName: string;
  email: string;
  message: string;
}

const initialState: ContactState = {
  firstName: "",
  lastName: "",
  email: "",
  message: "",
};

export function ContactForm() {
  const [form, setForm] = useState(initialState);
  const [status, setStatus] = useState<"idle" | "saving" | "success" | "error">(
    "idle",
  );
  const [message, setMessage] = useState("");

  function updateField(
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("saving");
    setMessage("");

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await response.json()) as { error?: string; message?: string };

      if (!response.ok) {
        throw new Error(data.error ?? "Unable to send your message.");
      }

      setStatus("success");
      setMessage(data.message ?? "Thanks, your message has been sent.");
      setForm(initialState);
    } catch (error) {
      setStatus("error");
      setMessage(
        error instanceof Error && error.message
          ? error.message
          : "Unable to send your message.",
      );
    }
  }

  return (
    <form className="space-y-6" onSubmit={handleSubmit}>
      <div className="grid gap-6 sm:grid-cols-2">
        <label className="space-y-2">
          <span className="text-sm font-semibold text-stone-800">First name</span>
          <input
            name="firstName"
            autoComplete="given-name"
            value={form.firstName}
            onChange={updateField}
            required
            maxLength={50}
            className="w-full rounded-2xl border border-stone-500 bg-white px-4 py-3 outline-none transition focus:border-ink focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2"
            placeholder="Enter your first name"
          />
        </label>
        <label className="space-y-2">
          <span className="text-sm font-semibold text-stone-800">Last name</span>
          <input
            name="lastName"
            autoComplete="family-name"
            value={form.lastName}
            onChange={updateField}
            required
            maxLength={50}
            className="w-full rounded-2xl border border-stone-500 bg-white px-4 py-3 outline-none transition focus:border-ink focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2"
            placeholder="Enter your last name"
          />
        </label>
      </div>

      <label className="block space-y-2">
        <span className="text-sm font-semibold text-stone-800">Email</span>
        <input
          type="email"
          name="email"
          autoComplete="email"
          value={form.email}
          onChange={updateField}
          required
          className="w-full rounded-2xl border border-stone-500 bg-white px-4 py-3 outline-none transition focus:border-ink focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2"
          placeholder="Enter your email"
        />
      </label>

      <label className="block space-y-2">
        <span className="text-sm font-semibold text-stone-800">Message</span>
        <textarea
          name="message"
          rows={6}
          value={form.message}
          onChange={updateField}
          required
          maxLength={MAX_MESSAGE_LENGTH}
          className="w-full rounded-3xl border border-stone-500 bg-white px-4 py-3 outline-none transition focus:border-ink focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2"
          placeholder="Tell us what you need help with."
        />
        <p className="text-right text-xs text-stone-500">
          {form.message.length}/{MAX_MESSAGE_LENGTH}
        </p>
      </label>

      {/* Collection notice (T14.5). */}
      <p className="text-sm leading-6 text-stone-600">
        We use your name, email and message only to read and reply to your
        message.{" "}
        <Link href="/privacy-policy" className="font-semibold underline underline-offset-4">
          Privacy Policy
        </Link>
      </p>

      {/* Always present, so the result is announced when it appears. */}
      <p role="status" className={status === "error" ? "text-red-600" : "text-emerald-700"}>
        {message}
      </p>

      <button
        type="submit"
        disabled={status === "saving"}
        className="button-primary min-h-12 w-full disabled:opacity-60 sm:w-auto"
      >
        {status === "saving" ? "Sending..." : "Send message"}
      </button>
    </form>
  );
}
