import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "leaflet/dist/leaflet.css";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const themeInitializationScript = `
(() => {
  try {
    const storageKey = "simon-theme";
    const storedValue = window.localStorage.getItem(storageKey);

    const preference =
      storedValue === "light" ||
      storedValue === "dark" ||
      storedValue === "system"
        ? storedValue
        : "system";

    const systemPrefersDark = window.matchMedia(
      "(prefers-color-scheme: dark)"
    ).matches;

    const resolvedTheme =
      preference === "dark" ||
      (preference === "system" && systemPrefersDark)
        ? "dark"
        : "light";

    const root = document.documentElement;

    root.classList.toggle(
      "dark",
      resolvedTheme === "dark"
    );

    root.dataset.themePreference = preference;
    root.style.colorScheme = resolvedTheme;
  } catch {
    // Conserva el tema definido por CSS si el almacenamiento
    // local no está disponible.
  }
})();
`;

export const metadata: Metadata = {
  title: {
    default: "SIMON Control",
    template: "%s · SIMON Control",
  },
  description: "Monitor operacional de vehículos en tiempo real.",
  icons: {
    icon: "/brand/simon-favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: themeInitializationScript,
          }}
        />
      </head>

      <body className={`${inter.variable} font-sans antialiased`}>
        {children}
      </body>
    </html>
  );
}
