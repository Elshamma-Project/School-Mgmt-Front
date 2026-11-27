"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { FeesPolicyView } from "@/components/fees/fees-policy-view";
import { FeesSchedulesView } from "@/components/fees/fees-schedules-view";
import { HubToolbar } from "@/components/workspace/hub-chrome";

type FeesTab = "schedules" | "policy";

const TABS: FeesTab[] = ["schedules", "policy"];

/**
 * Hub Scolarité (Direction) — Barèmes + Politique (Q-66 / Q-77…Q-80).
 * Droits et contenu des onglets : docs/10-scolarite-solvabilite.md § 6.3.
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
