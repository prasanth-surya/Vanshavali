import type { Metadata } from "next";
import "./globals.css";

const site = "https://prasanth-surya.github.io/Vanshavali";
const description = "Who ruled, who they came from, who they fought, and what happened when. Every ruler on one family tree and every war on one timeline, from the Harappan cities to 1947.";

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: "Vanshavali", template: "%s · Vanshavali" },
  description,
  openGraph: { type: "website", siteName: "Vanshavali", title: "Vanshavali: the history of India", description, images: [{ url: "/og.png", width: 1200, height: 630, alt: "Vanshavali: who ruled, who they fought" }] },
  twitter: { card: "summary_large_image", title: "Vanshavali: the history of India", description, images: ["/og.png"] },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
