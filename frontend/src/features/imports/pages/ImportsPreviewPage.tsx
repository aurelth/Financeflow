import { useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, CheckCircle, Info, Loader2, FileText } from "lucide-react";
import axios from "axios";
import {
  useImportPreview,
  useConfirmImport,
  useChangeImportAccount,
} from "../api/useImports";
import {
  useCategories,
  useGoalCategories,
} from "@/features/categories/api/useCategories";
import AccountSelect from "@/features/accounts/components/AccountSelect";
import OpeningBalanceSuggestion from "../components/OpeningBalanceSuggestion";
import ImportPreviewTable, {
  type ImportPreviewTableHandle,
  type ImportPreviewSummary,
} from "../components/ImportPreviewTable";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";

const EMPTY_GUID = "00000000-0000-0000-0000-000000000000";

interface ApiErrorBody {
  message?: string;
  errors?: Record<string, string[]>;
}

export default function ImportsPreviewPage() {
  const { t } = useTranslation("imports");
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data: preview, isLoading } = useImportPreview(id ?? null);
  const { data: categories = [] } = useCategories();
  const { data: goalCategories = [] } = useGoalCategories();
  const { mutate: confirm, isPending } = useConfirmImport(id ?? "");
  const { mutate: changeAccount, isPending: isChangingAccount } =
    useChangeImportAccount(id ?? "");
  const tableRef = useRef<ImportPreviewTableHandle>(null);

  const [summary, setSummary] = useState<ImportPreviewSummary>({
    selected: 0,
    importAnyway: 0,
    missingCategory: 0,
    linked: 0,
  });
  const [errorIds, setErrorIds] = useState<string[]>([]);

  // Enquanto o Worker não processa o arquivo, as duplicatas ainda não foram detectadas
  const isProcessing =
    preview?.status === "Pending" || preview?.status === "Processing";
  const hasFailed = preview?.status === "Failed";
  // Importação já confirmada: os lançamentos existem em Transações, então a revisão vira só consulta
  const isConfirmed = (preview?.imported ?? 0) > 0;

  const toImport = summary.selected + summary.importAnyway;
  const hasTransactions =
    !isLoading && !isProcessing && (preview?.transactions.length ?? 0) > 0;
  const showConfirm = hasTransactions && !isConfirmed;
  const canConfirm =
    !isPending &&
    !isChangingAccount &&
    toImport > 0 &&
    summary.missingCategory === 0;

  function handleConfirm() {
    const transactions = tableRef.current?.getTransactions() ?? [];

    if (transactions.length === 0) {
      toast.error(t("preview.toast.selectOne"));
      return;
    }

    // Segunda barreira: a tabela já bloqueia o botão, mas o back-end também recusa
    if (transactions.some((t) => t.categoryId === EMPTY_GUID && t.type !== "Transfer")) {
      toast.error(t("preview.toast.chooseCategories"));
      return;
    }

    setErrorIds([]);

    confirm(
      { transactions },
      {
        onSuccess: () => {
          toast.success(
            t("preview.toast.imported", { count: transactions.length }),
          );
          navigate("/imports");
        },
        onError: (error) => {
          const body = axios.isAxiosError<ApiErrorBody>(error)
            ? error.response?.data
            : undefined;

          // A API devolve os ids das linhas recusadas: destaca-as na tabela
          if (body?.errors && Object.keys(body.errors).length > 0) {
            setErrorIds(Object.keys(body.errors));
            toast.error(t("preview.toast.fixRows"));
            return;
          }

          toast.error(body?.message ?? t("preview.toast.confirmError"));
        },
      },
    );
  }

  function handleChangeAccount(accountId: string) {
    if (!accountId || accountId === preview?.accountId) return;
    changeAccount(accountId, {
      onSuccess: () => {
        setErrorIds([]);
        toast.success(t("preview.toast.accountChanged"));
      },
      onError: (error) => {
        const body = axios.isAxiosError<ApiErrorBody>(error)
          ? error.response?.data
          : undefined;
        toast.error(body?.message ?? t("preview.toast.accountChangeError"));
      },
    });
  }

  const duplicateCount =
    preview?.transactions.filter((t) => t.isDuplicate).length ?? 0;

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={() => navigate("/imports")}
            aria-label={t("common:actions.back")}
            className="p-2 rounded-xl transition-colors"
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
            <ArrowLeft size={18} />
          </button>
          <div className="min-w-0">
            <h1
              className="text-xl font-semibold"
              style={{ color: "var(--ff-text-primary)" }}
            >
              {t("preview.title")}
            </h1>
            <p
              className="text-sm mt-0.5 break-all"
              style={{ color: "var(--ff-text-muted)" }}
            >
              {preview?.fileName ?? "..."}
            </p>
          </div>
        </div>

        {showConfirm && (
          <button
            onClick={handleConfirm}
            disabled={!canConfirm}
            title={
              summary.missingCategory > 0
                ? t("preview.confirmBlocked")
                : undefined
            }
            className="flex items-center gap-2 h-9 px-4 rounded-xl text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            style={{
              background: "var(--ff-brand)",
              color: "var(--ff-on-brand)",
            }}
            onMouseEnter={(e) => {
              if (canConfirm)
                e.currentTarget.style.background = "var(--ff-brand-hover)";
            }}
            onMouseLeave={(e) =>
              (e.currentTarget.style.background = "var(--ff-brand)")
            }
          >
            {isPending ? (
              <>
                <Loader2 size={15} className="animate-spin" /> {t("preview.importing")}
              </>
            ) : (
              <>
                <CheckCircle size={15} /> {t("actions.confirm")}
              </>
            )}
          </button>
        )}
      </div>

      {/* Importação já confirmada: não há o que confirmar de novo; as mudanças são feitas em Transações */}
      {isConfirmed && preview && (
        <div
          role="status"
          className="flex flex-wrap items-center gap-3 px-5 py-4 rounded-xl"
          style={{
            background: "color-mix(in srgb, var(--ff-brand) 8%, transparent)",
            border: "1px solid color-mix(in srgb, var(--ff-brand) 25%, transparent)",
          }}
        >
          <Info size={18} className="shrink-0" style={{ color: "var(--ff-brand-ink)" }} />
          <div className="min-w-0 flex-1 basis-64">
            <p className="text-sm font-medium" style={{ color: "var(--ff-text-primary)" }}>
              {t("preview.confirmed.title")}
            </p>
            <p className="text-xs mt-0.5" style={{ color: "var(--ff-text-muted)" }}>
              {t("preview.confirmed.description", { count: preview.imported })}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate("/transactions")}
            className="h-9 px-4 rounded-xl text-sm font-medium transition-colors"
            style={{ background: "var(--ff-brand)", color: "var(--ff-on-brand)" }}
          >
            {t("preview.confirmed.goToTransactions")}
          </button>
        </div>
      )}

      {/* Resumo do arquivo */}
      {preview && (
        <div
          className="flex flex-wrap items-center gap-6 px-5 py-4 rounded-xl"
          style={{
            background: "var(--ff-bg-card)",
            border: "1px solid var(--ff-border)",
          }}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{ background: "var(--ff-bg-elevated)" }}
            >
              <FileText size={16} style={{ color: "var(--ff-brand-ink)" }} />
            </div>
            <div>
              <p
                className="text-sm font-medium"
                style={{ color: "var(--ff-text-primary)" }}
              >
                {preview.fileName}
              </p>
              <p className="text-xs" style={{ color: "var(--ff-text-muted)" }}>
                {t("preview.recordsFound", { count: preview.totalRecords })}
              </p>
            </div>
          </div>

          {/* Conta de destino: duplicatas só fazem sentido dentro de uma conta */}
          {preview.accountId && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs" style={{ color: "var(--ff-text-muted)" }}>
                {t("preview.targetAccount")}
              </span>
              {isConfirmed ? (
                // Importação confirmada não muda de conta: o servidor recusa
                <span className="text-sm font-medium" style={{ color: "var(--ff-text-primary)" }}>
                  {preview.accountName}
                </span>
              ) : (
                <>
                  <div className="min-w-[180px] flex-1 sm:flex-none">
                    <AccountSelect
                      value={preview.accountId}
                      onChange={handleChangeAccount}
                      currentAccountId={preview.accountId}
                      style={{ opacity: isChangingAccount ? 0.6 : 1 }}
                    />
                  </div>
                  {preview.accountName && (
                    <span className="sr-only">{preview.accountName}</span>
                  )}
                </>
              )}
            </div>
          )}

          {!isProcessing && duplicateCount > 0 && (
            <div
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs"
              style={{ background: "color-mix(in srgb, var(--ff-pending) 12%, transparent)", color: "var(--ff-pending)" }}
            >
              {t("preview.duplicatesDetected", { count: duplicateCount })}
            </div>
          )}
        </div>
      )}

      {/* Saldo inicial sugerido pelo extrato (primeira importação de uma conta sem saldo inicial) */}
      {preview?.accountId && !isProcessing && !hasFailed && (
        <OpeningBalanceSuggestion
          key={preview.accountId}
          suggestion={preview.openingBalance}
          accountId={preview.accountId}
          accountName={preview.accountName ?? ""}
        />
      )}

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

      {/* Processando */}
      {!isLoading && isProcessing && (
        <div
          role="status"
          className="flex flex-col items-center justify-center py-16 space-y-3"
        >
          <Loader2
            size={24}
            className="animate-spin"
            style={{ color: "var(--ff-brand-ink)" }}
          />
          <p className="text-sm" style={{ color: "var(--ff-text-muted)" }}>
            {t("preview.processing")}
          </p>
        </div>
      )}

      {/* Falha no processamento */}
      {!isLoading && hasFailed && (
        <p
          role="alert"
          className="text-sm text-center py-10"
          style={{ color: "var(--ff-expense)" }}
        >
          {t("preview.failed")}
        </p>
      )}

      {/* Tabela — recriada quando a conta muda, pois as duplicatas são recalculadas */}
      {hasTransactions && (
        // Confirmada: o fieldset desabilita as caixas e as listas da tabela, que fica só para consulta
        <fieldset disabled={isConfirmed} className="m-0 min-w-0 border-0 p-0">
          <ImportPreviewTable
            key={`${preview!.accountId ?? "none"}:${preview!.status}`}
            ref={tableRef}
            transactions={preview!.transactions}
            categories={[...categories, ...goalCategories]}
            errorIds={errorIds}
            readOnly={isConfirmed}
            onSummaryChange={setSummary}
          />
        </fieldset>
      )}

      {/* Estado vazio */}
      {!isLoading &&
        !isProcessing &&
        !hasFailed &&
        (preview?.transactions.length ?? 0) === 0 && (
          <div className="flex flex-col items-center justify-center py-20 space-y-3">
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center"
              style={{ background: "var(--ff-bg-card)" }}
            >
              <FileText size={24} style={{ color: "var(--ff-text-muted)" }} />
            </div>
            <p className="text-sm" style={{ color: "var(--ff-text-muted)" }}>
              {t("preview.emptyFile")}
            </p>
          </div>
        )}
    </div>
  );
}
