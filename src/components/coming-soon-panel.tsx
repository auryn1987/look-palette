import Link from "next/link";

export function ComingSoonPanel({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="shell section-space">
      <div className="surface p-8 max-[19rem]:p-3 text-center sm:p-12">
        <p className="eyebrow text-accent">Accounts</p>
        <h1 className="mt-3 display-title">{title}</h1>
        <p className="mx-auto mt-4 max-w-2xl leading-8 text-stone-600">
          {description}
        </p>
        <div className="mt-8 flex flex-col justify-center gap-4 sm:flex-row">
          <Link className="button-primary" href="/palettes">
            Explore the palettes
          </Link>
          <Link
            className="button-outline"
            href="/contact"
          >
            Contact us
          </Link>
        </div>
      </div>
    </div>
  );
}
