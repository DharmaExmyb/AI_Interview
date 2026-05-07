"use client";

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import {
  HelpCircle,
  LayoutDashboard,
  type LucideIcon,
  PlayCircleIcon,
  Settings,
  SpeechIcon,
} from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import React from "react";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  isActive: (path: string) => boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/dashboard",
    label: "Interviews",
    icon: PlayCircleIcon,
    isActive: (p) => p.endsWith("/dashboard") || p.includes("/interviews"),
  },
  {
    href: "/dashboard/interviewers",
    label: "Interviewers",
    icon: SpeechIcon,
    isActive: (p) => p.endsWith("/interviewers"),
  },
];

function NavButton({
  item,
  active,
  onClick,
}: {
  item: NavItem;
  active: boolean;
  onClick: () => void;
}) {
  const Icon = item.icon;

  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label={item.label}
            aria-current={active ? "page" : undefined}
            onClick={onClick}
            className={cn(
              "group relative w-10 h-10 inline-flex items-center justify-center rounded-lg",
              "transition-all duration-base ease-out-expo",
              active
                ? "bg-accent text-primary"
                : "text-muted-foreground hover:text-foreground hover:bg-surface-elevated",
            )}
          >
            {active && (
              <span
                aria-hidden
                className="absolute -left-2 top-1/2 -translate-y-1/2 w-0.5 h-5 rounded-full bg-primary"
              />
            )}
            <Icon size={18} strokeWidth={1.8} />
          </button>
        </TooltipTrigger>
        <TooltipContent
          side="right"
          sideOffset={10}
          className="bg-popover text-popover-foreground border border-border-subtle text-xs"
        >
          {item.label}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

function SideMenu() {
  const pathname = usePathname();
  const router = useRouter();

  return (
    <nav
      aria-label="Primary"
      className="z-[10] bg-surface border-r border-border-subtle w-16 fixed top-[64px] left-0 bottom-0 flex flex-col items-center py-4"
    >
      <div className="flex flex-col items-center gap-1">
        <div className="mb-3 w-9 h-9 rounded-lg bg-primary flex items-center justify-center text-primary-foreground">
          <LayoutDashboard size={16} strokeWidth={2} />
        </div>
        <div aria-hidden className="w-6 h-px bg-border-subtle mb-2" />
        {NAV_ITEMS.map((item) => (
          <NavButton
            key={item.href}
            item={item}
            active={item.isActive(pathname)}
            onClick={() => router.push(item.href)}
          />
        ))}
      </div>

      <div className="mt-auto flex flex-col items-center gap-1">
        <TooltipProvider delayDuration={150}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label="Help"
                className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-elevated transition-all duration-base ease-out-expo"
              >
                <HelpCircle size={18} strokeWidth={1.8} />
              </button>
            </TooltipTrigger>
            <TooltipContent
              side="right"
              sideOffset={10}
              className="bg-popover text-popover-foreground border border-border-subtle text-xs"
            >
              Help
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <TooltipProvider delayDuration={150}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label="Settings"
                className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-elevated transition-all duration-base ease-out-expo"
              >
                <Settings size={18} strokeWidth={1.8} />
              </button>
            </TooltipTrigger>
            <TooltipContent
              side="right"
              sideOffset={10}
              className="bg-popover text-popover-foreground border border-border-subtle text-xs"
            >
              Settings
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
    </nav>
  );
}

export default SideMenu;
