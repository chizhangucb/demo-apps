import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Score Centering Lab",
  description: "Watch a toy model drift when every answer scores the same, then turn score centering on and see it hold.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
