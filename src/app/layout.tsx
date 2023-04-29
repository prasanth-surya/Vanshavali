import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Vanshavali",
  description: "Who ruled, who they came from, who they fought, and what happened when.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
