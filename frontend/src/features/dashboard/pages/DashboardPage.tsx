import { useState, useEffect } from "react";
import {
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  TrendingDown,
  Wallet,
  CalendarClock,
  Loader2,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  useDashboardSummary,
  useBalanceEvolution,
  useExpensesByCategory,
  useWeeklyComparison,
} from "../api/useDashboard";
import { useBudgetSummary } from "@/features/budgets/api/useBudgets";
import AccountSelect from "@/features/accounts/components/AccountSelect";
import ReconciliationAlert from "@/features/accounts/components/ReconciliationAlert";
import AccountBalancesWidget from "../components/AccountBalancesWidget";
import { useTransactions } from "@/features/transactions/api/useTransactions";
import LineChartCard from "../components/LineChartCard";
import PieChartCard from "../components/PieChartCard";
import BarChartCard from "../components/BarChartCard";
import RecentTransactionsWidget from "../components/RecentTransactionsWidget";
import TopBudgetsWidget from "../components/TopBudgetsWidget";
import PdfExportButton from "@/features/reports/components/PdfExportButton";
import { useOnboarding } from "@/hooks/useOnboarding";
import { useLocale } from "@/hooks/useLocale";
import { createDriver } from "@/lib/driver";
import { getTourSteps, getTourTexts } from "@/features/onboarding/steps/tourSteps";
import OnboardingChecklist from "@/features/onboarding/components/OnboardingChecklist";

function getCurrentPeriod() {
  const now = new Date();
  return { month: now.getMonth() + 1, year: now.getFullYear() };
}

interface SummaryCardProps {
  title: string;
  value: number;
  icon: React.ReactNode;
  iconBg: string;
  subtitle?: string;
  hero?: boolean;
}

function SummaryCard({
  title,
  value,
  icon,
  iconBg,
  subtitle,
  hero,
}: SummaryCardProps) {
  const { formatCurrency } = useLocale();
  const muted = hero ? "var(--ff-on-hero)" : "var(--ff-text-muted)";
  return (
    <div
      className="rounded-2xl p-5 flex items-center gap-4"
      style={
        hero
          ? { background: "var(--ff-hero)", color: "var(--ff-on-hero)" }
          : {
              background: "var(--ff-bg-card)",
              border: "1px solid var(--ff-border)",
            }
      }
    >
      <div
        className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
        style={{
          background: hero
            ? "color-mix(in srgb, var(--ff-on-hero) 18%, transparent)"
            : iconBg,
        }}
      >
        {icon}
      </div>
      <div>
        <p
          className="text-xs uppercase tracking-wide mb-0.5"
          style={{ color: muted, opacity: hero ? 0.9 : 1 }}
        >
          {title}
        </p>
        <p
          className="text-lg font-semibold"
          style={{ color: hero ? "var(--ff-on-hero)" : "var(--ff-text-primary)" }}
        >
          {formatCurrency(value)}
        </p>
        {subtitle && (
          <p
            className="text-xs mt-0.5"
            style={{ color: muted, opacity: hero ? 0.9 : 1 }}
          >
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { t } = useTranslation("dashboard");
  const { t: tOnboarding } = useTranslation("onboarding");
  const { formatMonthYear } = useLocale();
  const [period, setPeriod] = useState(getCurrentPeriod);
  // Filtro opcional por conta ('' = todas). O orçamento continua global.
  const [accountId, setAccountId] = useState("");
  const dashboardQuery = { ...period, accountId: accountId || undefined };
  const { markAsSeen } = useOnboarding();

  const monthLabel = formatMonthYear(period.month, period.year);

  const dateFrom = new Date(period.year, period.month - 1, 1)
    .toISOString()
    .split("T")[0];
  const dateTo = new Date(period.year, period.month, 0)
    .toISOString()
    .split("T")[0];

  const { data: summary, isLoading: l1 } = useDashboardSummary(dashboardQuery);
  const { data: balanceEvolution = [], isLoading: l2 } =
    useBalanceEvolution(dashboardQuery);
  const { data: expensesByCategory = [], isLoading: l3 } =
    useExpensesByCategory(dashboardQuery);
  const { data: weeklyComparison = [], isLoading: l4 } =
    useWeeklyComparison(dashboardQuery);
  const { data: budgetSummaries = [], isLoading: l5 } =
    useBudgetSummary(period);
  const { data: transactionsData, isLoading: l6 } = useTransactions({
    page: 1,
    pageSize: 5,
    dateFrom,
    dateTo,
    accountId: accountId || undefined,
  });

  const isLoading = l1 || l2 || l3 || l4 || l5 || l6;

  useEffect(() => {    
    if (isLoading) return;

    const shouldStart = !localStorage.getItem("onboarding_seen");    
    if (!shouldStart) return;

    const timeout = setTimeout(() => {
      const steps = getTourSteps(tOnboarding);

      const driverObj = createDriver({
        steps,
        ...getTourTexts(tOnboarding),
        onDestroyStarted: () => {
          markAsSeen();
          driverObj.destroy();
        },
      });
      driverObj.drive();
    }, 800);

    return () => clearTimeout(timeout);
  }, [isLoading, markAsSeen, tOnboarding]);

  const recentTx = transactionsData?.items ?? [];

  function handlePrevMonth() {
    setPeriod((p) => {
      const date = new Date(p.year, p.month - 2);
      return { month: date.getMonth() + 1, year: date.getFullYear() };
    });
  }

  function handleNextMonth() {
    setPeriod((p) => {
      const date = new Date(p.year, p.month);
      return { month: date.getMonth() + 1, year: date.getFullYear() };
    });
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1
            className="text-xl font-semibold"
            style={{ color: "var(--ff-text-primary)" }}
          >
            {t("page.title")}
          </h1>
          <p
            className="text-sm mt-0.5"
            style={{ color: "var(--ff-text-muted)" }}
          >
            {t("page.subtitle")}
          </p>
        </div>
        <PdfExportButton
          defaultMonth={period.month}
          defaultYear={period.year}
        />
      </div>

      {/* Primeiros passos — some quando dispensado */}
      <OnboardingChecklist />

      {/* Diferença entre o saldo do extrato e o calculado — some quando tudo está conciliado */}
      <ReconciliationAlert />

      {/* Seletor de mês/ano + filtro por conta (oculto quando só existe uma) */}
      <div className="flex flex-wrap items-center gap-3">
      <div
        className="flex items-center justify-between gap-2 rounded-2xl px-3 py-0.5 w-full sm:w-72"
        style={{
          background: "var(--ff-bg-card)",
          border: "1px solid var(--ff-border)",
        }}
      >
        <button
          onClick={handlePrevMonth}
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
          <ChevronLeft size={18} />
        </button>
        <span
          className="font-medium capitalize"
          style={{ color: "var(--ff-text-primary)" }}
        >
          {monthLabel}
        </span>
        <button
          onClick={handleNextMonth}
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
          <ChevronRight size={18} />
        </button>
      </div>

      {/* Filtro por conta — oculto quando só existe uma */}
      <div className="w-full sm:w-64">
        <AccountSelect
          value={accountId}
          onChange={setAccountId}
          emptyOption="all"
          hideWhenSingle
        />
      </div>
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="flex items-center justify-center py-20">
          <Loader2
            size={24}
            className="animate-spin"
            style={{ color: "var(--ff-brand-ink)" }}
          />
        </div>
      )}

      {!isLoading && (
        <div className="space-y-6">
          {/* Cards de sumário */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <SummaryCard
              hero
              title={t("summary.balance")}
              value={summary?.balance ?? 0}
              icon={<Wallet size={20} style={{ color: "var(--ff-on-hero)" }} />}
              iconBg="transparent"
            />
            <SummaryCard
              title={t("summary.income")}
              value={summary?.totalIncome ?? 0}
              icon={
                <TrendingUp size={20} style={{ color: "var(--ff-income)" }} />
              }
              iconBg="color-mix(in srgb, var(--ff-income) 10%, transparent)"
            />
            <SummaryCard
              title={t("summary.expenses")}
              value={summary?.totalExpenses ?? 0}
              icon={
                <TrendingDown
                  size={20}
                  style={{ color: "var(--ff-expense)" }}
                />
              }
              iconBg="color-mix(in srgb, var(--ff-expense) 10%, transparent)"
            />
            <SummaryCard
              title={t("summary.projectedBalance")}
              value={summary?.projectedBalance ?? 0}
              icon={
                <CalendarClock
                  size={20}
                  style={{ color: "var(--ff-pending)" }}
                />
              }
              iconBg="color-mix(in srgb, var(--ff-pending) 10%, transparent)"
              subtitle={t("summary.projectedSubtitle")}
            />
          </div>

          {/* Gráficos — linha 1 */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <LineChartCard data={balanceEvolution} />
            <PieChartCard data={expensesByCategory} />
          </div>

          {/* Gráfico de barras */}
          <BarChartCard data={weeklyComparison} />

          {/* Saldo atual por conta (com o selo de conciliação) */}
          <AccountBalancesWidget />

          {/* Widgets — linha final */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <RecentTransactionsWidget transactions={recentTx} />
            <TopBudgetsWidget summaries={budgetSummaries} />
          </div>
        </div>
      )}
    </div>
  );
}
