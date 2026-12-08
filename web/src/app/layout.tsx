import type { Metadata, Viewport } from "next";
import { TabBar } from "@/features/nav/components/tab-bar";
import "./globals.css";

export const metadata: Metadata = {
  title: "ParkNark",
  description: "The chance of a parking ticket on a Chicago block, and when it is quiet.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        {children}
        <TabBar />
      </body>
    </html>
  );
}
