import Image from "next/image";
import type { ReactNode } from "react";

interface MarketingHeroProps {
  title: string;
  description: string;
  image: string;
  eyebrow?: string;
  id?: string;
  /** Calls to action, shown below the description. */
  children?: ReactNode;
}

export function MarketingHero({
  title,
  description,
  image,
  eyebrow,
  id,
  children,
}: MarketingHeroProps) {
  return (
    <section
      id={id}
      className="relative overflow-hidden border-b border-black/10 bg-paper"
    >
      <div className="absolute inset-0">
        <Image
          src={image}
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-white/28" />
      </div>
      <div className="shell relative py-4 sm:py-14 lg:py-20">
        <div className="max-w-4xl rounded-3xl bg-paper/82 p-4 shadow-[0_24px_60px_rgba(51,38,22,0.1)] backdrop-blur-sm sm:rounded-4xl sm:p-8 lg:p-10">
          {eyebrow ? (
            <p className="eyebrow text-stone-950">{eyebrow}</p>
          ) : null}
          <h1
            className={`${eyebrow ? "mt-3 sm:mt-5" : ""} max-w-3xl text-balance text-[2.125rem] max-[22rem]:text-[1.75rem] font-semibold leading-[1.2] text-stone-950 sm:text-5xl sm:leading-[1.1] lg:text-7xl`}
          >
            {title}
          </h1>
          <p className="mt-3 max-w-3xl text-base leading-7 text-stone-700 sm:mt-6 sm:text-lg sm:leading-8 lg:text-xl">
            {description}
          </p>
          {children}
        </div>
      </div>
    </section>
  );
}
