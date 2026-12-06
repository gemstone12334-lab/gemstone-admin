
"use client";

import { useState } from "react";
import Link, { useLinkStatus } from "next/link";

export function PasswordInput() {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input
        id="password"
        name="password"
        type={visible ? "text" : "password"}
        autoComplete="current-password"
        maxLength={1024}
        required
        placeholder="Enter your password"
        className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-4 pr-14 text-slate-900 outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
      />

      <button
        type="button"
        onClick={() => setVisible((previous) => !previous)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-slate-500 transition hover:text-orange-600 active:scale-90"
      >
        <svg
          width="21"
          height="21"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          {visible ? (
            <>
              <path d="M3 3l18 18" />
              <path d="M10.6 10.7a2 2 0 0 0 2.7 2.7" />
              <path d="M9.9 5.2A11 11 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-2.1 2.8" />
              <path d="M6.2 6.2C3.6 8.1 2 12 2 12s4 7 10 7a10 10 0 0 0 4.8-1.2" />
            </>
          ) : (
            <>
              <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
              <circle cx="12" cy="12" r="3" />
            </>
          )}
        </svg>
      </button>
    </div>
  );
}

function LoadingIndicator() {
  const { pending } = useLinkStatus();

  return (
    <span
      className="flex h-4 w-4 shrink-0 items-center justify-center"
    >
      {pending && (
        <span
          role="status"
          aria-label="Loading"
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent"
        />
      )}
    </span>
  );
}

export function DashboardTabs({
  activeTab,
}: {
  activeTab: string;
}) {
  const tabs = [
    { id: "admissions", label: "Admissions" },
    { id: "contact", label: "Contact messages" },
    { id: "newsletter", label: "Newsletter" }, { id: "chatbot", label: "Manage Chatbot" },
  ];

  return (
    <nav
      aria-label="Dashboard sections"
      className="sticky top-0 z-20 mb-7 grid grid-cols-1 gap-2 bg-[#f3f5f8] py-3 sm:grid-cols-2 lg:grid-cols-4"
    >
      {tabs.map((tab) => {
        const active = activeTab === tab.id;

        return (
          <Link
            key={tab.id}
            href={tab.id === "chatbot" ? "/chatbot" : `/?tab=${tab.id}`}
            prefetch={false}
            scroll={false}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-12 items-center justify-between gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition-all duration-200 active:scale-[0.98] motion-reduce:transition-none ${
              active
                ? "bg-[#13283d] text-white shadow-md"
                : "border border-slate-200 bg-white text-slate-700 hover:border-orange-300 hover:bg-orange-50"
            }`}
          >
            <span>{tab.label}</span>

            <LoadingIndicator />
          </Link>
        );
      })}
    </nav>
  );
}
