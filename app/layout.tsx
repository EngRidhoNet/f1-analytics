import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "F1 Race Analyst | Data-Grounded Race Analysis",
  description: "Interactive Formula 1 race analysis platform powered by OpenF1 API. Explore, analyze, and understand race outcomes with real data.",
  keywords: "Formula 1, F1, race analysis, OpenF1, motorsport, data analysis",
  openGraph: {
    title: "F1 Race Analyst",
    description: "Data-grounded Formula 1 race analysis platform",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        {children}
      </body>
    </html>
  );
}
