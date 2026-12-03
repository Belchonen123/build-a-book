import type { Metadata } from "next";
import { Geist, Geist_Mono, Fraunces } from "next/font/google";
import "./globals.css";
import { ConvexClientProvider } from "./ConvexClientProvider";
import { TopNav } from "./components/TopNav";
import { Footer } from "./components/Footer";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const fraunces = Fraunces({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

function safeSiteUrl(): URL {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim() ?? "";
  if (raw) {
    try {
      return new URL(raw);
    } catch {
      // .env had a malformed value — fall through to default below
    }
  }
  return new URL("http://localhost:3006");
}

export const metadata: Metadata = {
  metadataBase: safeSiteUrl(),
  title: {
    default: "Kids Book Generator - AI-illustrated picture books, KDP-ready",
    template: "%s - Kids Book Generator",
  },
  description:
    "Turn a one-line idea into a children's book ready to publish on Amazon KDP. Story, illustrations, cover, and print-ready PDFs from a single prompt.",
  applicationName: "Kids Book Generator",
  keywords: [
    "children's book generator",
    "AI children's book",
    "KDP self-publishing",
    "AI picture book",
    "Nano Banana Pro",
  ],
  openGraph: {
    title: "Kids Book Generator - AI-illustrated picture books, KDP-ready",
    description:
      "Story, illustrations, cover, and print-ready PDFs from a single prompt.",
    url: "/",
    siteName: "Kids Book Generator",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Kids Book Generator",
    description:
      "Turn a one-line idea into a children's book ready to publish on Amazon KDP.",
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${fraunces.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ConvexClientProvider>
          <TopNav />
          {children}
          <Footer />
        </ConvexClientProvider>
      </body>
    </html>
  );
}
