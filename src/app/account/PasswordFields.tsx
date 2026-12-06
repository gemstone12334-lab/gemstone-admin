"use client";

import { useState } from "react";

export function PasswordFields() {
  const [visible, setVisible] = useState(false);

  const fields = [
    {
      name: "current",
      label: "Current password",
      autoComplete: "current-password",
    },
    {
      name: "password",
      label: "New password",
      autoComplete: "new-password",
    },
    {
      name: "confirm",
      label: "Confirm new password",
      autoComplete: "new-password",
    },
  ];

  return (
    <div className="space-y-5">

      {fields.map((field) => (
        <label
          key={field.name}
          className="block text-sm font-semibold"
        >
          {field.label}

          <input
            name={field.name}
            type={visible ? "text" : "password"}
            autoComplete={field.autoComplete}
            minLength={field.name === "current" ? 1 : 12}
            maxLength={field.name === "current" ? 1024 : 72}
            required
            className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
          />
        </label>
      ))}

      <button
        type="button"
        aria-pressed={visible}
        onClick={() => setVisible(!visible)}
        className="flex min-h-10 items-center gap-2 text-sm font-semibold text-slate-600 hover:text-orange-600"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" />
          <circle cx="12" cy="12" r="3" />
          {visible && <path d="M3 3l18 18" />}
        </svg>

        {visible ? "Hide passwords" : "Show passwords"}

      </button>
    </div>
  );
}