import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { z } from "zod";
import { DashboardTabs } from "../InteractiveControls";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Manage Chatbot | Gemstone",
  robots: { index: false, follow: false },
};

const field =
  "mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100";

const button =
  "min-h-12 rounded-xl bg-[#13283d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#244963] active:scale-[0.98]";

const panel =
  "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7";

async function getAdmin() {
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

  if (error || !user) return null;

  const { data, error: roleError } = await db
    .from("staff_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (roleError || data?.role !== "admin") {
    return null;
  }

  return { db, user };
}

const schema = z.object({
  id: z.union([z.literal(""), z.string().uuid()]),
  question: z.string().trim().min(3).max(300),
  answer: z.string().trim().min(3).max(3000),
  keywords: z.array(
    z.string().trim().min(1).max(120)
  ).max(50),
  active: z.boolean(),
});

async function saveFaq(formData: FormData) {
  "use server";

  const admin = await getAdmin();

  if (!admin) {
    redirect("/");
  }

  const rawKeywords = String(
    formData.get("keywords") || ""
  );

  if (rawKeywords.length > 6000) {
    redirect("/chatbot?result=invalid");
  }

  const keywords = Array.from(
    new Set(
      rawKeywords
        .split(/[,\n]+/)
        .map((word) => word.trim().toLowerCase())
        .filter(Boolean)
    )
  );

  const parsed = schema.safeParse({
    id: formData.get("id") || "",
    question: formData.get("question"),
    answer: formData.get("answer"),
    keywords,
    active: formData.get("active") === "on",
  });

  if (!parsed.success) {
    redirect("/chatbot?result=invalid");
  }

  const { id, ...values } = parsed.data;

  const query = id
    ? admin.db
        .from("chatbot_faqs")
        .update(values)
        .eq("id", id)
    : admin.db
        .from("chatbot_faqs")
        .insert(values);

  const { data, error } = await query
    .select("id")
    .single();

  if (error || !data) {
    redirect("/chatbot?result=error");
  }

  redirect("/chatbot?result=saved");
}

async function deleteFaq(formData: FormData) {
  "use server";

  const admin = await getAdmin();

  if (!admin) {
    redirect("/");
  }

  const id = z.string().uuid().safeParse(
    formData.get("id")
  );

  if (
    !id.success ||
    formData.get("confirm") !== "yes"
  ) {
    redirect("/chatbot?result=invalid");
  }

  const { data, error } = await admin.db
    .from("chatbot_faqs")
    .delete()
    .eq("id", id.data)
    .select("id")
    .single();

  redirect(
    error || !data
      ? "/chatbot?result=error"
      : "/chatbot?result=deleted"
  );
}

type FAQ = {
  id: string;
  question: string;
  answer: string;
  keywords: string[];
  active: boolean;
};

function FaqForm({ faq }: { faq?: FAQ }) {
  return (
    <form action={saveFaq} className="space-y-5">

      <input
        type="hidden"
        name="id"
        value={faq?.id || ""}
      />

      <label className="block text-sm font-semibold">
        Question

        <input
          name="question"
          required
          minLength={3}
          maxLength={300}
          defaultValue={faq?.question || ""}
          placeholder="e.g. What are the school timings?"
          className={field}
        />
      </label>

      <label className="block text-sm font-semibold">
        Keywords and alternative questions

        <textarea
          name="keywords"
          rows={3}
          maxLength={6000}
          defaultValue={faq?.keywords.join(", ") || ""}
          placeholder="timings, school hours, school kab khulta hai"
          className={field}
        />

        <span className="mt-1 block text-xs font-normal text-slate-500">
          Separate phrases using commas or new lines.
          Include English and Roman Urdu variations.
        </span>
      </label>

      <label className="block text-sm font-semibold">
        Chatbot answer

        <textarea
          name="answer"
          rows={4}
          required
          minLength={3}
          maxLength={3000}
          defaultValue={faq?.answer || ""}
          placeholder="Enter the approved school information..."
          className={field}
        />
      </label>

      <label className="flex min-h-12 cursor-pointer items-center gap-3 text-sm">
        <input
          type="checkbox"
          name="active"
          defaultChecked={faq?.active ?? false}
          className="h-5 w-5 accent-[#13283d]"
        />

        Publish this answer on the public chatbot
      </label>

      <button
        type="submit"
        className={`${button} w-full sm:w-auto`}
      >
        {faq ? "Save changes" : "+ Add question"}
      </button>

    </form>
  );
}

export default async function ChatbotPage({
  searchParams,
}: {
  searchParams: Promise<{ result?: string }>;
}) {
  const admin = await getAdmin();

  if (!admin) {
    redirect("/");
  }

  const params = await searchParams;

  const { data, error } = await admin.db
    .from("chatbot_faqs")
    .select("id,question,answer,keywords,active")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });

  const faqs: FAQ[] = data ?? [];

  return (
    <main className="min-h-screen bg-[#f3f5f8] font-sans text-slate-900">

      <header className="bg-[#0c2034] px-6 py-5 text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">

          <div>
            <p className="text-xl font-bold">GEMSTONE</p>

            <p className="text-xs uppercase tracking-widest text-orange-300">
              Staff Administration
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

      <div className="mx-auto max-w-7xl px-5 py-10">

        <p className="text-xs font-bold uppercase tracking-widest text-orange-700">
          Shah Jamal Campus
        </p>

        <h1 className="mt-2 text-3xl font-bold text-[#13283d] sm:text-4xl">
          Manage Chatbot
        </h1>

        <p className="mb-7 mt-3 text-sm leading-relaxed text-slate-600">
          Manage the questions and approved answers used
          by the Gemstone Virtual Assistant.
        </p>

        <DashboardTabs activeTab="chatbot" />

        {params.result === "saved" && (
          <p role="status" className="mb-5 rounded-xl bg-green-100 p-4 text-green-800">
            Question saved successfully.
          </p>
        )}

        {params.result === "deleted" && (
          <p role="status" className="mb-5 rounded-xl bg-green-100 p-4 text-green-800">
            Question deleted successfully.
          </p>
        )}

        {["error", "invalid"].includes(params.result || "") && (
          <p role="alert" className="mb-5 rounded-xl bg-red-100 p-4 text-red-800">
            Unable to complete the request.
            Please check the details and try again.
          </p>
        )}

        <div className="mb-7 grid grid-cols-2 gap-4">

          <div className={panel}>
            <p className="text-sm text-slate-500">
              Total questions
            </p>

            <p className="mt-3 text-3xl font-bold text-[#13283d]">
              {error ? "-" : faqs.length}
            </p>
          </div>

          <div className={panel}>
            <p className="text-sm text-slate-500">
              Published questions
            </p>

            <p className="mt-3 text-3xl font-bold text-[#13283d]">
              {error ? "-" : faqs.filter((faq) => faq.active).length}
            </p>
          </div>

        </div>

        <details className={`${panel} group mb-8`}>

          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 font-bold text-[#13283d]">
            + Add a new question
            <span className="text-xl transition-transform group-open:rotate-180">
              &#8964;
            </span>
          </summary>

          <div className="mt-5 border-t border-slate-200 pt-5">
            <FaqForm />
          </div>

        </details>

        <h2 className="mb-5 text-xl font-bold">
          Existing questions
        </h2>

        {error && (
          <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-800">
            Questions could not be loaded.
            Please refresh or contact your administrator.
          </p>
        )}

        {!error && faqs.length === 0 && (
          <div className={panel}>
            No custom questions added yet.
            Use the form above to add your first question.
          </div>
        )}

        <div className="space-y-4">

          {faqs.map((faq) => (
            <article key={faq.id} className={panel}>

              <div className="flex flex-wrap items-start justify-between gap-3">

                <h3 className="min-w-0 break-words text-lg font-bold">
                  {faq.question}
                </h3>

                <span className={`rounded-full px-3 py-1 text-xs font-bold ${
                  faq.active
                    ? "bg-green-100 text-green-800"
                    : "bg-slate-100 text-slate-600"
                }`}>
                  {faq.active ? "Published" : "Disabled"}
                </span>

              </div>

              <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-600">
                {faq.answer}
              </p>

              <details className="group mt-5 rounded-xl border border-slate-200">

                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between bg-slate-50 px-4 py-3 text-sm font-semibold">
                  Edit question
                  <span className="transition-transform group-open:rotate-180">
                    &#8964;
                  </span>
                </summary>

                <div className="p-4">
                  <FaqForm faq={faq} />
                </div>

              </details>

              <details className="mt-4">
                <summary className="cursor-pointer text-sm text-red-700">
                  Delete question
                </summary>

                <form action={deleteFaq} className="mt-3 space-y-3 rounded-xl bg-red-50 p-4">

                  <input
                    type="hidden"
                    name="id"
                    value={faq.id}
                  />

                  <label className="flex items-center gap-3 text-sm text-red-800">
                    <input
                      type="checkbox"
                      name="confirm"
                      value="yes"
                      required
                    />

                    I want to permanently delete this question.
                  </label>

                  <button
                    type="submit"
                    className="rounded-xl bg-red-700 px-5 py-3 text-sm font-semibold text-white hover:bg-red-800"
                  >
                    Confirm deletion
                  </button>

                </form>

              </details>

            </article>
          ))}

        </div>

        <p className="mt-10 text-center text-xs text-slate-500">
          Only publish verified school information.
          Never include confidential student or staff information.
        </p>

      </div>
    </main>
  );
}