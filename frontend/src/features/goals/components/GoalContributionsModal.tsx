import { X, Loader2, Receipt } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useLocale } from "@/hooks/useLocale";
import { useGoalContributions } from "../api/useGoals";
import type { GoalProgressResultDto } from "../types/goal.types";

interface GoalContributionsModalProps {
  goal: GoalProgressResultDto;
  onClose: () => void;
}

export default function GoalContributionsModal({
  goal,
  onClose,
}: GoalContributionsModalProps) {
  const { t } = useTranslation("goals");
  const { language, formatCurrency: fmt } = useLocale();
  const { data, isLoading } = useGoalContributions(goal.linkedCategoryId);

  const contributions = data?.items ?? [];

  return (
    <div className="fixed inset-0 z-50 flex justify-center p-4 !m-0 overflow-y-auto [align-items:safe_center] bg-[var(--ff-overlay)] backdrop-blur-sm">
      <div
        className="w-full max-w-lg rounded-2xl shadow-[var(--ff-shadow-pop)] max-h-[calc(100dvh-2rem)] flex flex-col"
        style={{
          background: "var(--ff-bg-card)",
          border: "1px solid var(--ff-border)",
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-6 py-4 flex-shrink-0"
          style={{ borderBottom: "1px solid var(--ff-border)" }}
        >
          <div className="flex items-center gap-3">
            <span className="text-2xl">{goal.emoji}</span>
            <div>
              <h2
                className="font-semibold text-base"
                style={{ color: "var(--ff-text-primary)" }}
              >
                {goal.name}
              </h2>
              <p
                className="text-xs mt-0.5"
                style={{ color: "var(--ff-text-muted)" }}
              >
                {t("contributions.title")}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg transition-all"
            style={{ color: "var(--ff-text-muted)" }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = "var(--ff-text-primary)";
              e.currentTarget.style.background = "var(--ff-bg-elevated)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = "var(--ff-text-muted)";
              e.currentTarget.style.background = "transparent";
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Resumo */}
        <div
          className="flex items-center justify-between px-6 py-3 flex-shrink-0"
          style={{
            borderBottom: "1px solid var(--ff-border)",
            background: "var(--ff-bg-elevated)",
          }}
        >
          <div>
            <p className="text-xs" style={{ color: "var(--ff-text-muted)" }}>
              {t("card.accumulated")}
            </p>
            <p
              className="text-sm font-semibold"
              style={{ color: "var(--ff-brand-ink)" }}
            >
              {fmt(goal.accumulatedAmount)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs" style={{ color: "var(--ff-text-muted)" }}>
              {t("contributions.target")}
            </p>
            <p
              className="text-sm font-semibold"
              style={{ color: "var(--ff-text-primary)" }}
            >
              {fmt(goal.targetAmount)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs" style={{ color: "var(--ff-text-muted)" }}>
              {t("contributions.progress")}
            </p>
            <p
              className="text-sm font-semibold"
              style={{ color: "var(--ff-text-primary)" }}
            >
              {Math.round(goal.progressPercentage)}%
            </p>
          </div>
        </div>

        {/* Lista de contribuições */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {isLoading && (
            <div className="flex items-center justify-center py-10">
              <Loader2
                size={20}
                className="animate-spin"
                style={{ color: "var(--ff-brand-ink)" }}
              />
            </div>
          )}

          {!isLoading && contributions.length === 0 && (
            <div className="flex flex-col items-center gap-3 py-10">
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center"
                style={{ background: "color-mix(in srgb, var(--ff-income) 10%, transparent)" }}
              >
                <Receipt size={20} style={{ color: "var(--ff-brand-ink)" }} />
              </div>
              <p
                className="text-sm text-center"
                style={{ color: "var(--ff-text-muted)" }}
              >
                {t("contributions.empty")}
                <br />
                {t("contributions.emptyHint")}{" "}
                <strong>
                  {goal.emoji} Meta: {goal.name}
                </strong>
                .
              </p>
            </div>
          )}

          {!isLoading && contributions.length > 0 && (
            <div className="space-y-2">
              {contributions.map((tx) => {
                const [year, month, day] = tx.date
                  .split("T")[0]
                  .split("-")
                  .map(Number);
                const localDate = new Date(year, month - 1, day);
                const dateLabel = localDate.toLocaleDateString(language, {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                });

                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between rounded-xl px-4 py-3"
                    style={{
                      background: "var(--ff-bg-elevated)",
                      border: "1px solid var(--ff-border)",
                    }}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 text-sm"
                        style={{ background: "color-mix(in srgb, var(--ff-income) 10%, transparent)" }}
                      >
                        🎯
                      </div>
                      <div>
                        <p
                          className="text-sm font-medium"
                          style={{ color: "var(--ff-text-primary)" }}
                        >
                          {tx.description || t("contributions.fallback")}
                        </p>
                        <p
                          className="text-xs"
                          style={{ color: "var(--ff-text-muted)" }}
                        >
                          {dateLabel}
                        </p>
                      </div>
                    </div>
                    <p
                      className="text-sm font-semibold"
                      style={{ color: "var(--ff-brand-ink)" }}
                    >
                      {fmt(tx.amount)}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className="px-6 py-4 flex-shrink-0"
          style={{ borderTop: "1px solid var(--ff-border)" }}
        >
          <button
            onClick={onClose}
            className="w-full py-2.5 rounded-xl text-sm font-medium transition-colors"
            style={{
              border: "1px solid var(--ff-border)",
              color: "var(--ff-text-secondary)",
            }}
            onMouseEnter={(e) =>
              (e.currentTarget.style.background = "var(--ff-bg-elevated)")
            }
            onMouseLeave={(e) =>
              (e.currentTarget.style.background = "transparent")
            }
          >
            {t("common:actions.close")}
          </button>
        </div>
      </div>
    </div>
  );
}
