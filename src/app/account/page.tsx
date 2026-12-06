import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { PasswordFields } from "./PasswordFields";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Change Password | Gemstone",
  robots: { index: false, follow: false },
};

async function getStaff() {
  const store = await cookies();

  const db = createServerClient(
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
            // Session refresh handled by proxy.
          }
        },
      },
    }
  );

  const {
    data: { user },
    error,
  } = await db.auth.getUser();

  if (error || !user?.email) return null;

  const { data: staff, error: roleError } = await db
    .from("staff_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (
    roleError ||
    !staff ||
    !["admin", "admissions", "viewer"].includes(staff.role)
  ) {
    return null;
  }

  return { db, user, email: user.email };
}

async function changePassword(formData: FormData) {
  "use server";

  const staff = await getStaff();

  if (!staff) redirect("/");

  const current = String(formData.get("current") || "");
  const password = String(formData.get("password") || "");
  const confirm = String(formData.get("confirm") || "");

  if (!current || current.length > 1024) {
    redirect("/account?result=incorrect");
  }

  if (
    password.length < 12 ||
    Buffer.byteLength(password, "utf8") > 72 ||
    !/[A-Z]/.test(password) ||
    !/[a-z]/.test(password) ||
    !/[0-9]/.test(password) ||
    !/[^A-Za-z0-9\s]/.test(password)
  ) {
    redirect("/account?result=weak");
  }

  if (password !== confirm) {
    redirect("/account?result=mismatch");
  }

  if (current === password) {
    redirect("/account?result=same");
  }

  const { data, error } =
    await staff.db.auth.signInWithPassword({
      email: staff.email,
      password: current,
    });

  if (error || data.user?.id !== staff.user.id) {
    redirect("/account?result=incorrect");
  }

  const { error: updateError } =
    await staff.db.auth.updateUser({
      password,
      current_password: current,
    });

  if (updateError) {
    redirect("/account?result=failed");
  }

  redirect("/account?result=success");
}

const errors: Record<string, string> = {
  incorrect: "Current password could not be verified.",
  weak: "Choose a strong password that meets all the requirements.",
  mismatch: "The new passwords do not match.",
  same: "Choose a password different from your current password.",
  failed: "Password could not be updated. Please try again.",
};

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ result?: string }>;
}) {
  const staff = await getStaff();

  if (!staff) redirect("/");

  const params = await searchParams;
  const error = errors[params.result || ""];

  return (
    <main className="min-h-screen bg-[#f3f5f8] text-slate-900">

      <header className="bg-[#0c2034] px-6 py-5 text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xl font-bold">GEMSTONE</p>
            <p className="text-xs uppercase tracking-widest text-orange-300">
              Account Security
            </p>
          </div>

          <Link
            href="/"
            className="rounded-xl border border-white/25 px-4 py-3 text-sm font-semibold hover:bg-white/10"
          >
            Back to dashboard
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-xl px-5 py-12">

        <p className="text-xs font-bold uppercase tracking-widest text-orange-700">
          Staff Account
        </p>

        <h1 className="mt-2 text-3xl font-bold text-[#13283d]">
          Change Password
        </h1>

        <p className="mt-3 text-sm text-slate-500">
          Update the password for your staff account.
        </p>

        <div className="mt-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">

          <p className="mb-6 break-all text-sm font-semibold text-slate-600">
            {staff.email}
          </p>

          {params.result === "success" && (
            <div
              role="status"
              className="mb-5 rounded-xl bg-green-100 p-4 text-sm text-green-800"
            >
              Password changed successfully.
              Use your new password the next time you sign in.
            </div>
          )}

          {error && (
            <p
              role="alert"
              className="mb-5 rounded-xl bg-red-100 p-4 text-sm text-red-800"
            >
              {error}
            </p>
          )}

          <form action={changePassword} className="space-y-5">

            <PasswordFields />

            <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
              <p className="mb-2 font-semibold">
                Password requirements
              </p>

              <ul className="list-inside list-disc space-y-1">
                <li>At least 12 characters</li>
                <li>Uppercase and lowercase letters</li>
                <li>At least one number</li>
                <li>At least one special character</li>
              </ul>
            </div>

            <button
              type="submit"
              className="min-h-12 w-full rounded-xl bg-[#13283d] px-5 py-3 font-semibold text-white transition hover:bg-[#244963] active:scale-[0.98]"
            >
              Update password
            </button>

          </form>
        </div>

        <p className="mt-6 text-center text-xs text-slate-500">
          Keep your staff credentials private.
        </p>

      </div>
    </main>
  );
}