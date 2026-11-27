"use client";

import { useMemo, useState } from "react";
import { Wallet } from "lucide-react";
import { useTranslations } from "next-intl";
import { FeesPolicyView } from "@/components/fees/fees-policy-view";
import { FeesSchedulesView } from "@/components/fees/fees-schedules-view";
import { HubToolbar } from "@/components/workspace/hub-chrome";

type FeesTab = "schedules" | "policy";

const TABS: FeesTab[] = ["schedules", "policy"];

/**
 * Hub Scolarité (Direction) — Barèmes + Politique (Q-66 / Q-77…Q-80).
 */
export function FeesHubView() {
  const t = useTranslations("fees");
  const [tab, setTab] = useState<FeesTab>("schedules");

  const tabs = useMemo(
    () => TABS.map((key) => ({ key, label: t(`tabs.${key}`) })),
    [t],
  );

  return (
    <div className="space-y-5 slide-up md:space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-[var(--ios-label)]">
            {t("title")}
          </h1>
          <p className="mt-1 max-w-2xl text-[13px] text-[var(--ios-secondary-label)]">
            {t("description")}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--ios-fill)] px-3 py-1 text-[11px] font-medium text-[var(--ios-secondary-label)]">
          <Wallet className="size-3.5 stroke-[1.75]" aria-hidden />
          {t("badge")}
        </span>
      </div>

      <HubToolbar
        tabs={tabs}
        activeTab={tab}
        onTabChange={(key) => setTab(key as FeesTab)}
        tabsAriaLabel={t("tabsNav")}
        searchValue=""
        onSearchChange={() => undefined}
        searchPlaceholder=""
        hideSearch
      />

      {tab === "schedules" ? (
        <FeesSchedulesView embedded />
      ) : (
        <FeesPolicyView />
      )}
    </div>
  );
}
