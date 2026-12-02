"use client";

import { usePathname } from "next/navigation";
import Script from "next/script";
import { isTrackerFreePath } from "@/lib/analytics-routes";

/**
 * GA4, Microsoft Clarity and the Meta Pixel. Rendered by the root layout only
 * when `shouldLoadAnalytics()` is true, i.e. on the production deployment,
 * and never on tracker-free pages. This is a client component so the
 * snippets are not serialised into a tracker-free page's HTML.
 *
 * Meta's automatic configuration is off: it sent a `SubscribedButtonClick`
 * event with the surrounding form's field ids for every button click.
 */
export function AnalyticsScripts() {
  if (isTrackerFreePath(usePathname())) {
    return null;
  }

  return (
    <>
      <Script
        src="https://www.googletagmanager.com/gtag/js?id=G-VH7XSDP7VY"
        strategy="afterInteractive"
      />
      <Script id="google-analytics" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', 'G-VH7XSDP7VY');`}
      </Script>
      <Script id="microsoft-clarity" strategy="afterInteractive">
        {`(function(c,l,a,r,i,t,y){
  c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
  t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
  y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
})(window, document, "clarity", "script", "yb7mjs8mzh");`}
      </Script>
      <Script id="meta-pixel" strategy="afterInteractive">
        {`!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('set', 'autoConfig', false, '930663906200948');
fbq('init', '930663906200948');
fbq('track', 'PageView');`}
      </Script>
      <noscript>
        {/* Tracking pixel fallback; next/image is not applicable here. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          alt=""
          height="1"
          width="1"
          style={{ display: "none" }}
          src="https://www.facebook.com/tr?id=930663906200948&ev=PageView&noscript=1"
        />
      </noscript>
    </>
  );
}
