import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

/**
 * The static web export's root HTML (web only — never part of the native app).
 * Besides the usual viewport and scroll reset it carries what lets a phone
 * install the site like an app: the web manifest (Android Chrome's install
 * prompt, and iOS 16.4+), the home-screen icon iOS uses (it ignores the
 * manifest's icons), and the Safari "web app" settings so the installed copy
 * opens full-screen with a status bar that matches the app.
 */
const supabaseOrigin = (() => {
  try {
    return process.env.EXPO_PUBLIC_SUPABASE_URL ? new URL(process.env.EXPO_PUBLIC_SUPABASE_URL).origin : null;
  } catch {
    return null;
  }
})();

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="uz">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover" />

        <link rel="manifest" href="/manifest.webmanifest" />
        {/* Opens the connection to the backend while the app is still downloading, so
            the first request (sign-in / the library) doesn't pay for DNS + TLS then. */}
        {supabaseOrigin ? <link rel="preconnect" href={supabaseOrigin} crossOrigin="anonymous" /> : null}
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
        <meta name="theme-color" content="#213E33" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="Shelfiee" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />

        <ScrollViewStyleReset />
        {/* Keyboard users (Tab key) get a clear ring on whatever has focus;
            mouse clicks don't, because :focus-visible only matches keyboard focus. */}
        <style
          dangerouslySetInnerHTML={{
            __html: [
              '[role="button"]:focus-visible,[tabindex]:focus-visible,a:focus-visible{outline:2px solid #2F8F6F;outline-offset:2px}',
              // Chrome paints autofilled fields (a saved email and password) with its own light-blue
              // background and dark text, which shows as a white strip inside the app's dark field.
              // Delaying that colour change indefinitely keeps the field's own background, and the
              // text stays the colour the app set.
              'input:-webkit-autofill,input:-webkit-autofill:hover,input:-webkit-autofill:focus,textarea:-webkit-autofill{-webkit-text-fill-color:currentColor!important;caret-color:currentColor;transition:background-color 600000s 0s,color 600000s 0s}',
            ].join(''),
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
