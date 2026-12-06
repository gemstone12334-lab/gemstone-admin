
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Gemstone School | Staff Portal",
  description: "Private school administration portal",
  robots: {
    index: false,
    follow: false,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        {children}
      </body>
    </html>
  );
}
