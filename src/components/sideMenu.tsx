"use client";

import { PlayCircleIcon, SpeechIcon } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import React from "react";

function SideMenu() {
  const pathname = usePathname();
  const router = useRouter();

  return (
    <div className="z-[10] bg-surface border-r border-border-subtle p-6 w-[200px] fixed top-[64px] left-0 h-full">
      <div className="flex flex-col gap-1">
        <div className="flex flex-col justify-between gap-2">
          <button
            type="button"
            className={`flex flex-row p-3 rounded-lg transition-colors duration-base ease-out-expo cursor-pointer ${
              pathname.endsWith("/dashboard") || pathname.includes("/interviews")
                ? "bg-accent text-foreground"
                : "text-secondary hover:bg-surface-elevated hover:text-foreground"
            }`}
            onClick={() => router.push("/dashboard")}
          >
            <PlayCircleIcon className="font-thin mr-2" />
            <p className="font-medium">Interviews</p>
          </button>
          <button
            type="button"
            className={`flex flex-row p-3 rounded-lg transition-colors duration-base ease-out-expo cursor-pointer ${
              pathname.endsWith("/interviewers")
                ? "bg-accent text-foreground"
                : "text-secondary hover:bg-surface-elevated hover:text-foreground"
            }`}
            onClick={() => router.push("/dashboard/interviewers")}
          >
            <SpeechIcon className="font-thin mr-2" />
            <p className="font-medium">Interviewers</p>
          </button>
        </div>
      </div>
    </div>
  );
}

export default SideMenu;
