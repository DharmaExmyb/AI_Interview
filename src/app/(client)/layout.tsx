"use client";

import "../globals.css";
import Navbar from "@/components/navbar";
import Providers from "@/components/providers";
import SideMenu from "@/components/sideMenu";
import { cn } from "@/lib/utils";
import { ClerkProvider } from "@clerk/nextjs";
import { usePathname } from "next/navigation";
import { Toaster } from "sonner";

const metadata = {
  title: "Pramaan",
  description: "AI-powered Interviews",
  openGraph: {
    title: "Pramaan",
    description: "AI-powered Interviews",
    siteName: "Pramaan",
    images: [
      {
        url: "/pramaan.png",
        width: 800,
        height: 600,
      },
    ],
    locale: "en_US",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isAuthRoute = pathname.includes("/sign-in") || pathname.includes("/sign-up");

  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <title>{metadata.title}</title>
        <meta name="description" content={metadata.description} />
        <link rel="icon" href="/browser-client-icon.ico" />
        <link rel="preconnect" href="https://api.fontshare.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://api.fontshare.com/v2/css?f[]=switzer@400,500,600,700&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className={cn("font-sans antialiased overflow-hidden min-h-screen")}>
        <ClerkProvider
          dynamic
          signInFallbackRedirectUrl={"/dashboard"}
          afterSignOutUrl={"/sign-in"}
        >
          <Providers>
            {isAuthRoute ? (
              children
            ) : (
              <>
                <Navbar />
                <div className="flex flex-row h-screen">
                  <SideMenu />
                  <div className="ml-[200px] pt-[64px] h-full overflow-y-auto flex-grow">
                    {children}
                  </div>
                </div>
              </>
            )}
            <Toaster
              theme="dark"
              toastOptions={{
                classNames: {
                  toast: "bg-popover border border-border text-foreground",
                  title: "text-foreground",
                  description: "text-muted-foreground",
                  actionButton: "bg-primary text-primary-foreground",
                  cancelButton: "bg-secondary text-secondary-foreground",
                  closeButton: "bg-secondary text-foreground",
                },
              }}
            />
          </Providers>
        </ClerkProvider>
      </body>
    </html>
  );
}
