import { PasswordInput, DashboardTabs } from "./InteractiveControls";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { z } from "zod";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Gemstone | Staff Administration",
  description: "Private Gemstone School staff portal",
  robots: { index: false, follow: false },
};

const field =
  "w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100";

const button =
  "rounded-xl bg-[#13283d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#244963]";

const panel =
  "rounded-2xl border border-slate-200 bg-white p-6 shadow-sm";

const statuses = [
  "new",
  "contacted",
  "visit_booked",
  "closed",
] as const;

async function getClient() {
  const store = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return store.getAll();
        },
        setAll(items) {
          try {
            items.forEach(({ name, value, options }) =>
              store.set(name, value, options)
            );
          } catch {
            // Session refresh is handled by proxy.
          }
        },
      },
    }
  );
}

async function getStaff() {
  const db = await getClient();

  const {
    data: { user },
    error,
  } = await db.auth.getUser();

  if (error || !user) return null;

  const { data, error: roleError } = await db
    .from("staff_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (
    roleError ||
    !data ||
    !["admin", "admissions", "viewer"].includes(data.role)
  ) {
    return null;
  }

  return { db, user, role: data.role };
}

async function login(formData: FormData) {
  "use server";

  const parsed = z.object({
    email: z.string().trim().email().max(254),
    password: z.string().min(1).max(1024),
  }).safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    redirect("/?result=login_error");
  }

  const db = await getClient();

  const { data, error } =
    await db.auth.signInWithPassword(parsed.data);

  if (error || !data.user) {
    redirect("/?result=login_error");
  }

  const { data: staff, error: roleError } = await db
    .from("staff_roles")
    .select("role")
    .eq("user_id", data.user.id)
    .maybeSingle();

  if (
    roleError ||
    !staff ||
    !["admin", "admissions", "viewer"].includes(staff.role)
  ) {
    await db.auth.signOut({ scope: "local" });
    redirect("/?result=access_denied");
  }

  redirect("/");
}

async function logout() {
  "use server";

  const db = await getClient();
  const { error } = await db.auth.signOut({
    scope: "local",
  });

  redirect(error ? "/?result=logout_error" : "/");
}

async function updateAdmission(formData: FormData) {
  "use server";

  const staff = await getStaff();

  if (!staff || staff.role === "viewer") {
    redirect("/?result=access_denied");
  }

  const parsed = z.object({
    id: z.string().uuid(),
    status: z.enum(statuses),
    notes: z.string().trim().max(2000),
  }).safeParse({
    id: formData.get("id"),
    status: formData.get("status"),
    notes: formData.get("notes"),
  });

  if (!parsed.success) {
    redirect("/?result=update_error");
  }

  const { data, error } = await staff.db
    .from("admission_inquiries")
    .update({
      status: parsed.data.status,
      staff_notes: parsed.data.notes || null,
    })
    .eq("id", parsed.data.id)
    .select("id")
    .maybeSingle();

  redirect(
    error || !data
      ? "/?result=update_error"
      : "/?result=saved"
  );
}

async function updateContact(formData: FormData) {
  "use server";

  const staff = await getStaff();

  if (!staff || staff.role === "viewer") {
    redirect("/?result=access_denied");
  }

  const parsed = z.object({
    id: z.string().uuid(),
    handled: z.enum(["true", "false"]),
  }).safeParse({
    id: formData.get("id"),
    handled: formData.get("handled"),
  });

  if (!parsed.success) {
    redirect("/?tab=contact&result=update_error");
  }

  const { data, error } = await staff.db
    .from("contact_messages")
    .update({
      handled: parsed.data.handled === "true",
    })
    .eq("id", parsed.data.id)
    .select("id")
    .maybeSingle();

  redirect(
    error || !data
      ? "/?tab=contact&result=update_error"
      : "/?tab=contact&result=saved"
  );
}

function formatDate(value: string) {
  return new Date(value).toLocaleString("en-PK", {
    timeZone: "Asia/Karachi",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function LoginPage({ result }: { result: unknown }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0c2034] px-5 py-12 font-sans">

      <div className="w-full max-w-md">

        <div className="mb-8 text-center text-white">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-3xl font-bold text-orange-400">
            G
          </div>

          <p className="text-xs font-bold uppercase tracking-[0.25em] text-orange-400">
            Gemstone School System
          </p>

          <h1 className="mt-3 text-4xl font-bold">
            Staff Portal
          </h1>

          <p className="mt-3 text-sm text-slate-300">
            Shah Jamal Campus - Administration
          </p>
        </div>

        <form
          action={login}
          className="space-y-5 rounded-3xl bg-white p-8 text-slate-900 shadow-2xl"
        >
          <div>
            <h2 className="text-xl font-bold">
              Welcome back
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Sign in with your authorized staff account.
            </p>
          </div>

          <div>
            <label
              htmlFor="email"
              className="mb-2 block text-sm font-semibold"
            >
              Email address
            </label>

            <input
              id="email"
              name="email"
              type="email"
              autoComplete="username"
              maxLength={254}
              required
              placeholder="Enter your staff email"
              className={field}
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-2 block text-sm font-semibold"
            >
              Password
            </label>

            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              maxLength={1024}
              required
              placeholder="Enter your password"
              className={field}
            />
          </div>

          {result === "login_error" && (
            <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
              Unable to sign in. Check your credentials
              and email confirmation.
            </p>
          )}

          {result === "access_denied" && (
            <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
              This account is not authorized for staff access.
            </p>
          )}

          <button
            type="submit"
            className={`${button} w-full`}
          >
            Sign in
          </button>

          <p className="text-center text-xs text-slate-500">
            Restricted to authorized school personnel.
          </p>
        </form>

        <p className="mt-8 text-center text-xs text-slate-400">
          Gemstone School System Â· Private Administration
        </p>

      </div>
    </main>
  );
}

type Params = {
  tab?: string;
  page?: string;
  result?: string;
};

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const params = await searchParams;
  const staff = await getStaff();

  if (!staff) {
    return <LoginPage result={params.result} />;
  }

  const tab =
    params.tab === "contact"
      ? "contact"
      : params.tab === "newsletter"
        ? "newsletter"
        : "admissions";

  const rawPage = Number(params.page || 1);

  const page =
    Number.isSafeInteger(rawPage) &&
    rawPage >= 1 &&
    rawPage <= 10000
      ? rawPage
      : 1;

  const size = 20;
  const start = (page - 1) * size;
  const end = start + size - 1;

  const canEdit = staff.role !== "viewer";

  const [
    admissionCount,
    newCount,
    contactCount,
    newsletterCount,
    admissions,
    contacts,
    newsletters,
  ] = await Promise.all([
    staff.db
      .from("admission_inquiries")
      .select("id", { count: "exact", head: true }),

    staff.db
      .from("admission_inquiries")
      .select("id", { count: "exact", head: true })
      .eq("status", "new"),

    staff.db
      .from("contact_messages")
      .select("id", { count: "exact", head: true }),

    staff.db
      .from("newsletter_subscriptions")
      .select("id", { count: "exact", head: true })
      .eq("status", "subscribed"),

    staff.db
      .from("admission_inquiries")
      .select(
        "id,created_at,parent_name,phone,email,class_sought,area,message,contact_by,status,staff_notes",
        { count: "exact" }
      )
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(tab === "admissions" ? start : 0,
        tab === "admissions" ? end : 0),

    staff.db
      .from("contact_messages")
      .select(
        "id,created_at,name,phone,email,contact_by,message,handled",
        { count: "exact" }
      )
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(tab === "contact" ? start : 0,
        tab === "contact" ? end : 0),

    staff.db
      .from("newsletter_subscriptions")
      .select(
        "id,created_at,email,status,consent",
        { count: "exact" }
      )
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(tab === "newsletter" ? start : 0,
        tab === "newsletter" ? end : 0),
  ]);

  const failed = [
    admissionCount,
    newCount,
    contactCount,
    newsletterCount,
    admissions,
    contacts,
    newsletters,
  ].some((r) => !!r.error);

  const total =
    tab === "admissions"
      ? admissions.count
      : tab === "contact"
        ? contacts.count
        : newsletters.count;

  const totalPages = Math.max(
    1,
    Math.ceil((total ?? 0) / size)
  );

  const stats = [
    { label: "Admission enquiries", value: admissionCount.count },
    { label: "New enquiries", value: newCount.count },
    { label: "Contact messages", value: contactCount.count },
    { label: "Active subscribers", value: newsletterCount.count },
  ];

  return (
    <main className="min-h-screen bg-[#f3f5f8] font-sans text-slate-900">

      <header className="border-b border-white/10 bg-[#0c2034] px-6 py-5 text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">

          <div>
            <p className="text-xl font-bold">
              GEMSTONE
            </p>

            <p className="text-xs uppercase tracking-widest text-orange-300">
              Staff Administration
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="text-right">
              <p className="break-all text-sm font-medium">
                {staff.user.email}
              </p>

              <p className="text-xs capitalize text-slate-300">
                {staff.role}
              </p>
            </div>

            <Link
  href="/account"
  className="rounded-xl border border-white/25 px-4 py-2 text-sm font-semibold transition hover:bg-white/10"
>
  Change password
</Link>
<form action={logout}>
              <button
                type="submit"
                className="rounded-xl border border-white/25 px-4 py-2 text-sm hover:bg-white/10"
              >
                Sign out
              </button>
            </form>
          </div>

        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 py-10">

        <p className="text-xs font-bold uppercase tracking-widest text-orange-700">
          Shah Jamal Campus
        </p>

        <h1 className="mt-2 text-3xl font-bold text-[#13283d] sm:text-4xl">
          Administration Dashboard
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          Manage enquiries and school communication.
        </p>

        <div className="my-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className={panel}>
              <p className="text-sm text-slate-500">
                {stat.label}
              </p>

              <p className="mt-3 text-4xl font-bold text-[#13283d]">
                {stat.value ?? "-"}
              </p>
            </div>
          ))}
        </div>

        <DashboardTabs activeTab={tab} />

        {params.result === "saved" && (
          <p role="status" className="mb-5 rounded-xl bg-green-100 p-4 text-green-800">
            Changes saved successfully.
          </p>
        )}

        {["update_error", "access_denied", "logout_error"]
          .includes(params.result || "") && (
          <p role="alert" className="mb-5 rounded-xl bg-red-100 p-4 text-red-800">
            The requested action could not be completed.
          </p>
        )}

        {failed && (
          <p role="alert" className="mb-5 rounded-xl bg-red-100 p-4 text-red-800">
            Some records could not be loaded.
            Please refresh or contact your administrator.
          </p>
        )}

        {tab === "admissions" && (
          <section className="space-y-4">

            <h2 className="text-xl font-bold">
              Admission enquiries
            </h2>

            {!admissions.error &&
              !admissions.data?.length && (
                <div className={panel}>
                  No enquiries on this page.
                </div>
              )}

            {admissions.data?.map((item) => (
              <article key={item.id} className={panel}>

                <div className="flex flex-wrap justify-between gap-3">
                  <div>
                    <h3 className="text-xl font-bold">
                      {item.parent_name}
                    </h3>

                    <p className="mt-1 text-xs text-slate-500">
                      {formatDate(item.created_at)}
                    </p>
                  </div>

                  <span className="h-fit rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold capitalize text-orange-800">
                    {item.status.replace(/_/g, " ")}
                  </span>
                </div>

                <div className="mt-5 grid gap-3 break-words text-sm sm:grid-cols-2">
                  <p><strong>Class:</strong> {item.class_sought}</p>
                  <p><strong>Phone:</strong> {item.phone || "-"}</p>
                  <p><strong>Email:</strong> {item.email || "-"}</p>
                  <p><strong>Area:</strong> {item.area || "-"}</p>
                  <p><strong>Reply via:</strong> {item.contact_by}</p>
                </div>

                {item.message && (
                  <p className="mt-4 whitespace-pre-wrap break-words rounded-xl bg-slate-50 p-4 text-sm">
                    {item.message}
                  </p>
                )}

                <details className="group mt-5 rounded-xl border border-slate-200">
<summary className="flex min-h-12 cursor-pointer items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm font-semibold">
View or update enquiry
<span className="transition-transform group-open:rotate-180">⌄</span>
</summary>
<div className="px-4 pb-4">
{canEdit ? (
                  <form
                    action={updateAdmission}
                    className="mt-6 grid gap-4 border-t border-slate-200 pt-5"
                  >
                    <input
                      type="hidden"
                      name="id"
                      value={item.id}
                    />

                    <label className="text-sm font-semibold">
                      Enquiry status

                      <select
                        name="status"
                        defaultValue={item.status}
                        className={`${field} mt-2 capitalize`}
                      >
                        {statuses.map((status) => (
                          <option key={status} value={status}>
                            {status.replace(/_/g, " ")}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="text-sm font-semibold">
                      Internal staff notes

                      <textarea
                        name="notes"
                        rows={2}
                        maxLength={2000}
                        defaultValue={item.staff_notes || ""}
                        placeholder="Add follow-up details..."
                        className={`${field} mt-2`}
                      />
                    </label>

                    <button
                      type="submit"
                      className={`${button} w-fit`}
                    >
                      Save changes
                    </button>
                  </form>
                ) : (
                  <p className="mt-4 whitespace-pre-wrap break-words text-sm">
                    Staff notes: {item.staff_notes || "None"}
                  </p>
                )}
</div>
</details>


              </article>
            ))}
          </section>
        )}

        {tab === "contact" && (
          <section className="space-y-4">

            <h2 className="text-xl font-bold">
              Contact messages
            </h2>

            {!contacts.error &&
              !contacts.data?.length && (
                <div className={panel}>
                  No messages on this page.
                </div>
              )}

            {contacts.data?.map((item) => (
              <article key={item.id} className={panel}>

                <div className="flex flex-wrap justify-between gap-3">
                  <div>
                    <h3 className="text-xl font-bold">
                      {item.name}
                    </h3>

                    <p className="mt-1 text-xs text-slate-500">
                      {formatDate(item.created_at)}
                    </p>
                  </div>

                  <span className={`h-fit rounded-full px-3 py-1 text-xs font-semibold ${
                    item.handled
                      ? "bg-green-100 text-green-800"
                      : "bg-orange-100 text-orange-800"
                  }`}>
                    {item.handled ? "Handled" : "Pending"}
                  </span>
                </div>

                <div className="mt-4 space-y-2 break-words text-sm">
                  <p><strong>Phone:</strong> {item.phone || "-"}</p>
                  <p><strong>Email:</strong> {item.email || "-"}</p>
                  <p><strong>Reply via:</strong> {item.contact_by}</p>
                </div>

                <p className="mt-4 whitespace-pre-wrap break-words rounded-xl bg-slate-50 p-4 text-sm">
                  {item.message}
                </p>

                {canEdit && (
                  <form action={updateContact} className="mt-5">
                    <input
                      type="hidden"
                      name="id"
                      value={item.id}
                    />

                    <input
                      type="hidden"
                      name="handled"
                      value={String(!item.handled)}
                    />

                    <button type="submit" className={button}>
                      {item.handled
                        ? "Mark as pending"
                        : "Mark as handled"}
                    </button>
                  </form>
                )}

              </article>
            ))}
          </section>
        )}

        {tab === "newsletter" && (
          <section className="space-y-4">

            <h2 className="text-xl font-bold">
              Newsletter subscribers
            </h2>

            {!newsletters.error &&
              !newsletters.data?.length && (
                <div className={panel}>
                  No subscribers on this page.
                </div>
              )}

            {newsletters.data?.map((item) => (
              <article
                key={item.id}
                className={`${panel} flex flex-wrap items-center justify-between gap-4`}
              >
                <div>
                  <p className="break-all font-semibold">
                    {item.email}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    {formatDate(item.created_at)}
                  </p>
                </div>

                <div>
                  <p className="text-sm font-semibold capitalize">
                    {item.status}
                  </p>

                  <p className="text-xs text-slate-500">
                    Consent: {item.consent ? "Yes" : "No"}
                  </p>
                </div>
              </article>
            ))}
          </section>
        )}

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-slate-500">
            Page {page} of {totalPages}
          </p>

          <div className="flex gap-2">

            {page > 1 && (
              <Link
                href={`/?tab=${tab}&page=${page - 1}`}
                prefetch={false}
                className="rounded-lg border bg-white px-4 py-2 text-sm"
              >
                Previous
              </Link>
            )}

            {page < totalPages && (
              <Link
                href={`/?tab=${tab}&page=${page + 1}`}
                prefetch={false}
                className="rounded-lg border bg-white px-4 py-2 text-sm"
              >
                Next
              </Link>
            )}

          </div>
        </div>

        <footer className="mt-12 border-t border-slate-200 pt-6 text-center text-xs text-slate-500">
          Gemstone School System - Confidential staff portal.
          Handle all parent information responsibly.
        </footer>

      </div>
    </main>
  );
}


