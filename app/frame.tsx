"use client";
import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Navigation } from "./discover";
import type { User } from "./models";
import { act } from "./actions";

export function AppFrame({
  user,
  children,
}: {
  user: User;
  children: ReactNode;
}) {
  const page = usePathname().split("/")[1];
  const [compact, setCompact] = useState(false);
  if (!page || page === "singularity-hack") return <>{children}</>;
  return (
    <div className={"app-frame" + (compact ? " compact" : "")}>
      <div className="portal navigation">
        <Navigation
          user={user}
          page={page}
          compact={compact}
          toggle={() => setCompact((v) => !v)}
          logout={async () => {
            const res = await act("logout", {});
            if (res.to) location.assign(res.to);
          }}
        />
      </div>
      {children}
    </div>
  );
}
