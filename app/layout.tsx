import type { Metadata } from "next";
import { Archivo_Narrow, IBM_Plex_Sans, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";

const archivoNarrow = Archivo_Narrow({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  variable: "--font-archivo-narrow",
  display: "swap",
});

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-ibm-plex-sans",
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-ibm-plex-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Mission Control — Earthquake Response",
  description:
    "Mission Control: a live multi-agent earthquake response operations console.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${archivoNarrow.variable} ${ibmPlexSans.variable} ${ibmPlexMono.variable} mc-grid-bg h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-command-black text-bone">
        {children}
      </body>
    </html>
  );
}
