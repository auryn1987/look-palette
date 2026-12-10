import type { Metadata } from "next";
import { StaticLegacyPage } from "@/components/static-legacy-page";
import { loadLegacyPage } from "@/lib/legacy-content";

export async function generateMetadata(): Promise<Metadata> {
  const page = await loadLegacyPage(["about"]);
  return { title: { absolute: page.title }, description: page.description };
}

export default function AboutPage() {
  return (
    <StaticLegacyPage
      routeSegments={["about"]}
      layout="wide"
      hero={{
        title: "About",
        description:
          "We're passionate about helping you discover the colors that suit you through seasonal color analysis.",
      }}
      transformHtml={(html) =>
        html
          .replace(
            'class="text-center bg-gray-900 text-white rounded-2xl p-12"',
            'class="text-center rounded-[1.25rem] border border-black/10 bg-stone-100 p-6 sm:p-12 text-stone-950"',
          )
          .replace(
            'class="text-xl text-gray-300 mb-8"',
            'class="mb-8 text-xl text-stone-600"',
          )
          .replace(
            'class="btn btn-outline btn-lg"',
            'class="inline-flex min-h-12 items-center justify-center rounded-full border border-black bg-white px-6 py-3 text-sm font-semibold uppercase tracking-[0.18em] text-stone-950! no-underline! transition hover:border-black! hover:bg-black! hover:text-white!"',
          )
          .replace(
            'class="btn btn-primary btn-md md:btn-lg"',
            'class="inline-flex min-h-12 items-center justify-center rounded-full border border-black bg-white px-6 py-3 text-sm font-semibold uppercase tracking-[0.18em] text-stone-950! no-underline! transition hover:border-black! hover:bg-black! hover:text-white!"',
          )
          .replace(
            'class="btn btn-primary btn-lg"',
            'class="inline-flex min-h-12 items-center justify-center rounded-full border border-black bg-white px-6 py-3 text-sm font-semibold uppercase tracking-[0.18em] text-stone-950! no-underline! transition hover:border-black! hover:bg-black! hover:text-white!"',
          )
      }
    />
  );
}
