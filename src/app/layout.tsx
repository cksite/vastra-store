import BanGuard from "@/components/BanGuard";
import type { Metadata } from "next";
import { Assistant } from "next/font/google";
import "./globals.css";
import { StoreProvider } from "@/context/StoreContext";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { STORE_NAME } from "@/lib/utils";

const assistant = Assistant({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-assistant",
});

export const metadata: Metadata = {
  title: `${STORE_NAME} — Online Fashion & Lifestyle Store India`,
  description:
    "Shop trending fashion for Men, Women, Kids, Ethnic wear, Footwear, and Accessories at the best prices in India.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={assistant.variable}>
      <body className="min-h-screen flex flex-col bg-white text-[#282C3F] antialiased">
        <StoreProvider>
          <BanGuard/>
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
        </StoreProvider>
      </body>
    </html>
  );
}