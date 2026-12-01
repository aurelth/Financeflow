import {
  useState,
  useEffect,
  forwardRef,
  useImperativeHandle,
} from "react";
import { useTranslation } from "react-i18next";
import {
  ArrowDownCircle,
  ArrowUpCircle,
  AlertCircle,
  AlertTriangle,
  ArrowLeftRight,
  ChevronDown,
  ChevronRight,
  Link2,
  Unlink,
} from "lucide-react";
import type {
  BankImportTransactionDto,
  DuplicateReason,
} from "../types/imports.types";
import {
  TransactionType,
  type Category,
} from "@/features/categories/types/category.types";
import { isLikelyTransfer } from "@/lib/transferUtils";
import Select from "@/components/ui/Select";
import ImportPeriodBar from "./ImportPeriodBar";
import {
  dateBounds,
  isInPeriod,
  listMonths,
  type ImportPeriod,
} from "../lib/importPeriod";

export interface ImportPreviewSummary {
  /** Linhas novas selecionadas */
  selected: number;
  /** Linhas duplicadas que o usuário marcou para importar mesmo assim */
  importAnyway: number;
  /** Linhas selecionadas (novas ou duplicadas) que ainda não têm categoria */
  missingCategory: number;
  /** Linhas selecionadas que serão vinculadas à outra ponta de uma transferência */
  linked: number;
}

interface Props {
  transactions: BankImportTransactionDto[];
  categories: Category[];
  /** Linhas recusadas pela API na confirmação (destacadas em vermelho) */
  errorIds?: string[];
  onSummaryChange?: (summary: ImportPreviewSummary) => void;
}

export interface ImportPreviewTableHandle {
  getSelected: () => string[];
  getTransactions: () => {
    id: string;
    isSelected: boolean;
    categoryId: string;
    type: string;
    importAnyway?: boolean;
    transferAction?: "Link" | "Ignore";
  }[];
  getCount: () => { selected: number; total: number };
}

function formatAmount(amount: number, type: string) {
  const formatted = new Intl.NumberFormat("pt-PT", {
    style: "currency",
    currency: "BRL",
  }).format(amount);
  if (type === "Transfer") return `↔ ${formatted}`;
  return type === "Expense" ? `- ${formatted}` : `+ ${formatted}`;
}

function getAmountColor(type: string): string {
  if (type === "Income") return "var(--ff-income)";
  if (type === "Transfer") return "var(--ff-transfer)";
  return "var(--ff-expense)";
}

function formatDate(date: string) {
  return new Date(`${date}Z`).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

const EMPTY_GUID = "00000000-0000-0000-0000-000000000000";

type RowType = "Income" | "Expense" | "Transfer";

interface RowState extends BankImportTransactionDto {
  localType: RowType;
  /** Vincula esta linha à outra ponta (lançamento de outra conta) ao confirmar */
  linked: boolean;
}

// Linha vinculada é uma transferência, qualquer que seja o tipo do extrato
function typeOf(row: RowState): RowType {
  return row.linked ? "Transfer" : row.localType;
}

const REASON_TEXT: Record<DuplicateReason, string> = {
  SameFitId: "Já importada nesta conta (mesmo identificador do banco)",
  SameContent: "Já importada nesta conta (mesma data, valor e descrição)",
  PossibleManual: "Parece um lançamento que você digitou manualmente",
};

// Selecionada, não é transferência e sem categoria → bloqueia a confirmação
function isMissingCategory(row: RowState) {
  return row.isSelected && typeOf(row) !== "Transfer" && !row.suggestedCategoryId;
}

function SectionTitle({ text, tone }: { text: string; tone: "transfer" | "suggestion" | "plain" }) {
  const palette = {
    transfer: { bg: "color-mix(in srgb, var(--ff-transfer) 8%, transparent)", color: "var(--ff-transfer)" },
    suggestion: { bg: "color-mix(in srgb, var(--ff-pending) 6%, transparent)", color: "var(--ff-pending)" },
    plain: { bg: "var(--ff-bg-elevated)", color: "var(--ff-text-muted)" },
  }[tone];

  return (
    <p
      className="px-4 py-2 text-xs font-medium"
      style={{ background: palette.bg, color: palette.color }}
    >
      {text}
    </p>
  );
}

const ImportPreviewTable = forwardRef<ImportPreviewTableHandle, Props>(
  ({ transactions: initialTransactions, categories, errorIds = [], onSummaryChange }, ref) => {
    // `t` é a linha nos callbacks abaixo; o tradutor ganha outro nome
    const { t: translate } = useTranslation("imports");
    const [rows, setRows] = useState<RowState[]>(
      initialTransactions.map((t) => ({
        ...t,
        localType: t.type as RowType,
        // Par automático já vem vinculado (dá para desfazer); sugestão só vincula se o usuário aceitar
        linked: t.transferMatch?.status === "Auto",
      })),
    );
    const [selectAll, setSelectAll] = useState(true);
    const [showDuplicates, setShowDuplicates] = useState(false);
    const [showOutside, setShowOutside] = useState(false);
    const [period, setPeriod] = useState<ImportPeriod>({ mode: "all" });

    // Fatura ou extrato que mistura vários meses: a barra de período só aparece nesse caso
    const months = listMonths(initialTransactions.map((t) => t.date));
    const bounds = dateBounds(initialTransactions.map((t) => t.date));

    // Linhas fora do período ficam desmarcadas e à parte; o resto segue o fluxo de sempre
    const periodRows = rows.filter((t) => isInPeriod(t.date, period));
    const outsideRows = rows.filter((t) => !isInPeriod(t.date, period));

    const newRows = periodRows.filter((t) => !t.isDuplicate);
    const duplicateRows = periodRows.filter((t) => t.isDuplicate);

    // Novas linhas separadas por situação: transferências pareadas, pares a decidir e o restante
    const linkedRows = newRows.filter((t) => t.linked && t.transferMatch);
    const suggestedRows = newRows.filter((t) => t.transferMatch && !t.linked);
    const plainRows = newRows.filter((t) => !t.transferMatch);
    const linkedCount = linkedRows.filter((t) => t.isSelected).length;

    const selectedNew = newRows.filter((t) => t.isSelected).length;
    const importAnywayCount = duplicateRows.filter((t) => t.isSelected).length;
    const missingCount = rows.filter(isMissingCategory).length;

    useEffect(() => {
      onSummaryChange?.({
        selected: selectedNew,
        importAnyway: importAnywayCount,
        missingCategory: missingCount,
        linked: linkedCount,
      });
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedNew, importAnywayCount, missingCount, linkedCount]);

    useImperativeHandle(ref, () => ({
      getSelected: () => rows.filter((t) => t.isSelected).map((t) => t.id),

      getTransactions: () =>
        rows
          .filter((t) => t.isSelected)
          .map((t) => ({
            id: t.id,
            isSelected: true,
            categoryId: t.suggestedCategoryId ?? EMPTY_GUID,
            type: typeOf(t),
            // Só vai no payload quando a linha duplicada foi liberada pelo usuário
            ...(t.isDuplicate ? { importAnyway: true } : {}),
            // Par de transferência: a decisão do usuário é sempre explícita
            ...(t.transferMatch
              ? { transferAction: t.linked ? ("Link" as const) : ("Ignore" as const) }
              : {}),
          })),

      getCount: () => ({
        selected: rows.filter((t) => t.isSelected).length,
        total: rows.length,
      }),
    }));

    function toggleAll(checked: boolean) {
      setSelectAll(checked);
      // Duplicadas nunca entram no "selecionar todas": exigem decisão explícita.
      // Linhas fora do período também ficam de fora
      setRows(
        rows.map((t) =>
          t.isDuplicate || !isInPeriod(t.date, period)
            ? t
            : { ...t, isSelected: checked },
        ),
      );
    }

    // Trocar o período é uma seleção em massa: dentro marca as novas, fora desmarca tudo.
    // Duplicadas dentro do período mantêm a decisão do usuário
    function changePeriod(next: ImportPeriod) {
      setPeriod(next);
      setSelectAll(true);
      setRows(
        rows.map((t) => {
          if (!isInPeriod(t.date, next))
            return t.isSelected ? { ...t, isSelected: false } : t;
          return t.isDuplicate || t.isSelected ? t : { ...t, isSelected: true };
        }),
      );
    }

    function toggleOne(id: string, checked: boolean) {
      setRows(
        rows.map((t) => (t.id === id ? { ...t, isSelected: checked } : t)),
      );
    }

    function changeCategory(id: string, categoryId: string) {
      setRows(
        rows.map((t) =>
          // Escolha manual: a categoria deixa de ser uma sugestão do sistema
          t.id === id
            ? { ...t, suggestedCategoryId: categoryId || null, suggestionSource: null }
            : t,
        ),
      );
    }

    function setLinked(id: string, linked: boolean) {
      setRows(rows.map((t) => (t.id === id ? { ...t, linked } : t)));
    }

    function deselectUncategorized() {
      setRows(rows.map((t) => (isMissingCategory(t) ? { ...t, isSelected: false } : t)));
    }

    // Suporta toggle para Income e Expense — volta ao tipo original ao desmarcar
    function toggleTransfer(id: string) {
      setRows(
        rows.map((t) => {
          if (t.id !== id) return t;
          const newType: RowType =
            t.localType === "Transfer" ? (t.type as RowType) : "Transfer";
          return { ...t, localType: newType, suggestedCategoryId: null, suggestionSource: null };
        }),
      );
    }

    function renderRow(t: RowState) {
      const rowType = typeOf(t);
      const isTransfer = rowType === "Transfer";
      const likelyTransfer = isLikelyTransfer(t.description);
      const pair = t.transferMatch;
      const missing = isMissingCategory(t);
      const rejectedByServer = errorIds.includes(t.id);
      const hasError = missing || rejectedByServer;

      const filteredCategories = isTransfer
        ? categories
        : categories.filter((c) => {
            if (rowType === "Income")
              return c.type === TransactionType.Income;
            if (rowType === "Expense")
              return c.type === TransactionType.Expense;
            return true;
          });

      return (
        <div
          key={t.id}
          data-testid={`import-row-${t.id}`}
          data-error={hasError ? "true" : undefined}
          className="ff-import-grid grid gap-4 px-4 py-3 items-center transition-colors"
          style={{
            background: hasError
              ? "color-mix(in srgb, var(--ff-expense) 6%, transparent)"
              : t.isDuplicate
                ? "color-mix(in srgb, var(--ff-pending) 4%, transparent)"
                : t.isSelected
                  ? "var(--ff-bg-card)"
                  : "var(--ff-bg-elevated)",
            borderLeft: hasError
              ? "3px solid var(--ff-expense)"
              : "3px solid transparent",
          }}
        >
          {/* Checkbox */}
          <input
            type="checkbox"
            checked={t.isSelected}
            aria-label={
              t.isDuplicate
                ? `Importar mesmo assim: ${t.description}`
                : `Selecionar ${t.description}`
            }
            onChange={(e) => toggleOne(t.id, e.target.checked)}
            className="rounded"
            style={{ accentColor: "var(--ff-brand)" }}
          />

          {/* Descrição */}
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              {isTransfer ? (
                <ArrowLeftRight
                  size={15}
                  style={{ color: "var(--ff-transfer)", flexShrink: 0 }}
                />
              ) : t.type === "Expense" ? (
                <ArrowDownCircle
                  size={15}
                  style={{ color: "var(--ff-expense)", flexShrink: 0 }}
                />
              ) : (
                <ArrowUpCircle
                  size={15}
                  style={{ color: "var(--ff-income)", flexShrink: 0 }}
                />
              )}
              <span
                className="text-sm md:truncate max-md:break-words max-md:min-w-0"
                style={{ color: "var(--ff-text-primary)" }}
                title={t.description}
              >
                {t.description}
              </span>
              {t.isDuplicate && (
                <span
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs flex-shrink-0"
                  style={{
                    background: "color-mix(in srgb, var(--ff-pending) 12%, transparent)",
                    color: "var(--ff-pending)",
                  }}
                >
                  <AlertCircle size={10} />
                  {t.duplicateReason === "PossibleManual"
                    ? "possível duplicata"
                    : "duplicada"}
                </span>
              )}
              {isTransfer && (
                <span
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs flex-shrink-0"
                  style={{
                    background: "color-mix(in srgb, var(--ff-scheduled) 10%, transparent)",
                    color: "var(--ff-transfer)",
                  }}
                >
                  Transferência
                </span>
              )}
              {/* Toggle visível apenas para transações com palavras-chave de transferência */}
              {likelyTransfer && !t.isDuplicate && !pair && (
                <button
                  onClick={() => toggleTransfer(t.id)}
                  title={
                    isTransfer
                      ? "Marcar como original"
                      : "Marcar como transferência"
                  }
                  className="flex-shrink-0 p-1 rounded transition-colors"
                  style={{
                    color: isTransfer ? "var(--ff-transfer)" : "var(--ff-text-muted)",
                    background: isTransfer
                      ? "color-mix(in srgb, var(--ff-scheduled) 10%, transparent)"
                      : "transparent",
                  }}
                  onMouseEnter={(e) =>
                    (e.currentTarget.style.color = "var(--ff-transfer)")
                  }
                  onMouseLeave={(e) => {
                    if (!isTransfer)
                      e.currentTarget.style.color = "var(--ff-text-muted)";
                  }}
                >
                  <ArrowLeftRight size={13} />
                </button>
              )}
            </div>

            {/* Motivo da duplicata e o lançamento existente */}
            {t.isDuplicate && t.duplicateReason && (
              <div
                className="text-xs pl-6"
                style={{ color: "var(--ff-text-muted)" }}
              >
                <p>{REASON_TEXT[t.duplicateReason]}</p>
                {t.match && (
                  <p>
                    Já existe: {formatDate(t.match.date)} · {t.match.description || "Sem descrição"} ·{" "}
                    {new Intl.NumberFormat("pt-PT", {
                      style: "currency",
                      currency: "BRL",
                    }).format(t.match.amount)}
                  </p>
                )}
              </div>
            )}

            {/* Par de transferência encontrado em outra conta */}
            {pair && !t.isDuplicate && (
              <div
                data-testid={`transfer-pair-${t.id}`}
                className="flex flex-wrap items-center gap-2 text-xs pl-6"
                style={{ color: t.linked ? "var(--ff-transfer)" : "var(--ff-text-muted)" }}
              >
                <span>
                  {t.linked
                    ? `Par: ${pair.accountName ?? "outra conta"} · ${formatDate(pair.date)} · ${pair.description || "Sem descrição"}`
                    : `Possível transferência com ${pair.accountName ?? "outra conta"} · ${formatDate(pair.date)} · ${pair.description || "Sem descrição"}`}
                  {t.linked && pair.willConvert && " (será convertido em transferência)"}
                  {" "}
                  <span style={{ opacity: 0.8 }}>
                    {pair.status === "Auto" ? "· pareada automaticamente" : "· sugestão"}
                  </span>
                </span>
                {t.linked ? (
                  <button
                    type="button"
                    onClick={() => setLinked(t.id, false)}
                    aria-label={`Desfazer vínculo: ${t.description}`}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg font-medium"
                    style={{ border: "1px solid color-mix(in srgb, var(--ff-transfer) 35%, transparent)", color: "var(--ff-transfer)" }}
                  >
                    <Unlink size={11} /> Desfazer vínculo
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setLinked(t.id, true)}
                    aria-label={`Vincular: ${t.description}`}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg font-medium"
                    style={{ border: "1px solid color-mix(in srgb, var(--ff-transfer) 35%, transparent)", color: "var(--ff-transfer)" }}
                  >
                    <Link2 size={11} /> Vincular
                  </button>
                )}
              </div>
            )}

            {hasError && (
              <p
                role="alert"
                className="text-xs pl-6"
                style={{ color: "var(--ff-expense)" }}
              >
                {rejectedByServer && !missing
                  ? "A categoria desta linha é inválida. Escolha outra."
                  : "Escolha uma categoria ou desmarque esta linha."}
              </p>
            )}
          </div>

          {/* Data */}
          <span className="text-sm" style={{ color: "var(--ff-text-muted)" }}>
            {formatDate(t.date)}
          </span>

          {/* Categoria: transferência vinculada não tem categoria a escolher */}
          {t.linked && pair ? (
            <span
              className="text-xs px-2 py-1.5"
              style={{ color: "var(--ff-transfer)" }}
            >
              Transferência
            </span>
          ) : (
          <div className="min-w-0">
            <Select
              size="xs"
              value={t.suggestedCategoryId ?? ""}
              disabled={t.isDuplicate && !t.isSelected}
              aria-label={`Categoria de ${t.description}`}
              onChange={(v) => changeCategory(t.id, v)}
              style={hasError ? { borderColor: "var(--ff-expense)" } : undefined}
              options={[
                { value: "", label: "Sem categoria" },
                ...filteredCategories.map((c) => ({ value: c.id, label: c.name })),
                ...(filteredCategories.length === 0
                  ? [{
                      value: "__empty",
                      disabled: true,
                      label: rowType === "Expense"
                        ? "Crie categorias de despesa"
                        : "Crie categorias de receita",
                    }]
                  : []),
              ]}
            />
            {t.suggestionSource === "Rule" && t.suggestedCategoryId && (
              <p
                data-testid="learned-suggestion"
                className="mt-1 text-[11px]"
                style={{ color: "var(--ff-brand-ink)" }}
              >
                {translate("preview.learnedSuggestion")}
              </p>
            )}
          </div>
          )}

          {/* Valor */}
          <span
            className="text-sm font-medium text-right"
            style={{ color: getAmountColor(rowType) }}
          >
            {formatAmount(t.amount, rowType)}
          </span>
        </div>
      );
    }

    return (
      <div className="space-y-3">
        {/* Período: só quando o arquivo cobre mais de um mês */}
        {months.length > 1 && bounds && (
          <ImportPeriodBar
            months={months}
            bounds={bounds}
            total={rows.length}
            period={period}
            onChange={changePeriod}
          />
        )}

        {/* Resumo */}
        <div className="flex items-center justify-between px-1">
          <p className="text-xs" style={{ color: "var(--ff-text-muted)" }}>
            <span style={{ color: "var(--ff-text-primary)", fontWeight: 500 }}>
              {selectedNew}
            </span>{" "}
            de{" "}
            <span style={{ color: "var(--ff-text-primary)", fontWeight: 500 }}>
              {newRows.length}
            </span>{" "}
            transações selecionadas
            {importAnywayCount > 0 &&
              ` (+ ${importAnywayCount} duplicada${importAnywayCount > 1 ? "s" : ""} para importar mesmo assim)`}
            {linkedCount > 0 &&
              ` · ${linkedCount} transferência${linkedCount > 1 ? "s" : ""} pareada${linkedCount > 1 ? "s" : ""}`}
            {outsideRows.length > 0 &&
              ` · ${outsideRows.length} fora do período`}
          </p>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={selectAll}
              onChange={(e) => toggleAll(e.target.checked)}
              className="rounded"
              style={{ accentColor: "var(--ff-brand)" }}
            />
            <span className="text-xs" style={{ color: "var(--ff-text-muted)" }}>
              Selecionar todas
            </span>
          </label>
        </div>

        {/* Bloqueio: linhas selecionadas sem categoria */}
        {missingCount > 0 && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-xs"
            style={{
              background: "color-mix(in srgb, var(--ff-expense) 8%, transparent)",
              border: "1px solid color-mix(in srgb, var(--ff-expense) 25%, transparent)",
              color: "var(--ff-expense)",
            }}
          >
            <span className="flex items-start gap-2">
              <AlertTriangle size={13} className="flex-shrink-0 mt-0.5" />
              <span>
                {missingCount} lançamento{missingCount > 1 ? "s" : ""} sem
                categoria. Escolha a categoria ou desmarque a linha para poder
                confirmar a importação.
              </span>
            </span>
            <button
              type="button"
              onClick={deselectUncategorized}
              className="flex-shrink-0 px-2.5 py-1 rounded-lg font-medium transition-colors"
              style={{
                border: "1px solid color-mix(in srgb, var(--ff-expense) 40%, transparent)",
                color: "var(--ff-expense)",
              }}
            >
              Desmarcar sem categoria
            </button>
          </div>
        )}

        {/* Aviso sobre transferências */}
        <div
          className="flex items-start gap-2 rounded-xl px-3 py-2.5 text-xs"
          style={{
            background: "color-mix(in srgb, var(--ff-scheduled) 6%, transparent)",
            border: "1px solid color-mix(in srgb, var(--ff-scheduled) 15%, transparent)",
            color: "var(--ff-transfer)",
          }}
        >
          <ArrowLeftRight size={13} className="flex-shrink-0 mt-0.5" />
          <span>
            Transações identificadas como transferências entre contas mostram o
            ícone <ArrowLeftRight size={11} className="inline" /> — clique para
            marcá-las como transferência e evitar dupla contagem.
          </span>
        </div>

        {/* Tabela */}
        <div
          className="rounded-xl overflow-hidden"
          style={{ border: "1px solid var(--ff-border)" }}
        >
          {/* Header */}
          <div
            className="ff-import-grid ff-import-head grid gap-4 px-4 py-2.5 text-xs font-medium"
            style={{
              background: "var(--ff-bg-elevated)",
              color: "var(--ff-text-muted)",
            }}
          >
            <span />
            <span>Descrição</span>
            <span>Data</span>
            <span>Categoria</span>
            <span className="text-right">Valor</span>
          </div>

          <div className="divide-y" style={{ borderColor: "var(--ff-border)" }}>
            {linkedRows.length > 0 && (
              <SectionTitle
                tone="transfer"
                text={`Transferências entre contas (${linkedRows.length}) — as duas pontas serão vinculadas`}
              />
            )}
            {linkedRows.map(renderRow)}

            {suggestedRows.length > 0 && (
              <SectionTitle
                tone="suggestion"
                text={`Possíveis transferências (${suggestedRows.length}) — decida se vincula`}
              />
            )}
            {suggestedRows.map(renderRow)}

            {(linkedRows.length > 0 || suggestedRows.length > 0) && plainRows.length > 0 && (
              <SectionTitle tone="plain" text={`Novas transações (${plainRows.length})`} />
            )}
            {plainRows.map(renderRow)}
            {newRows.length === 0 && (
              <p
                className="px-4 py-6 text-sm text-center"
                style={{ color: "var(--ff-text-muted)" }}
              >
                {outsideRows.length > 0
                  ? "Nenhuma transação nova no período escolhido."
                  : "Todas as linhas deste arquivo já existem nesta conta."}
              </p>
            )}
          </div>
        </div>

        {/* Duplicadas: ficam fora da importação até o usuário decidir */}
        {duplicateRows.length > 0 && (
          <div
            className="rounded-xl overflow-hidden"
            style={{ border: "1px solid color-mix(in srgb, var(--ff-pending) 25%, transparent)" }}
          >
            <button
              type="button"
              onClick={() => setShowDuplicates((v) => !v)}
              aria-expanded={showDuplicates}
              className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left"
              style={{ background: "color-mix(in srgb, var(--ff-pending) 6%, transparent)" }}
            >
              <span className="flex items-center gap-2 text-sm">
                {showDuplicates ? (
                  <ChevronDown size={15} style={{ color: "var(--ff-pending)" }} />
                ) : (
                  <ChevronRight size={15} style={{ color: "var(--ff-pending)" }} />
                )}
                <span style={{ color: "var(--ff-text-primary)", fontWeight: 500 }}>
                  {duplicateRows.length} possível
                  {duplicateRows.length > 1 ? " duplicadas" : " duplicada"}{" "}
                  (não serão importadas)
                </span>
              </span>
              <span className="text-xs" style={{ color: "var(--ff-text-muted)" }}>
                {showDuplicates ? "Ocultar" : "Revisar"}
              </span>
            </button>

            {showDuplicates && (
              <div>
                <p
                  className="px-4 py-2 text-xs"
                  style={{
                    color: "var(--ff-text-muted)",
                    background: "var(--ff-bg-elevated)",
                  }}
                >
                  Estes lançamentos já parecem existir nesta conta. Marque os que
                  quiser importar mesmo assim.
                </p>
                <div
                  className="divide-y"
                  style={{ borderColor: "var(--ff-border)" }}
                >
                  {duplicateRows.map(renderRow)}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Fora do período: não entram na importação; para incluí-las, amplie o período */}
        {outsideRows.length > 0 && (
          <div
            data-testid="import-outside-period"
            className="rounded-xl overflow-hidden"
            style={{ border: "1px solid var(--ff-border)" }}
          >
            <button
              type="button"
              onClick={() => setShowOutside((v) => !v)}
              aria-expanded={showOutside}
              className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left"
              style={{ background: "var(--ff-bg-elevated)" }}
            >
              <span className="flex items-center gap-2 text-sm">
                {showOutside ? (
                  <ChevronDown size={15} style={{ color: "var(--ff-text-muted)" }} />
                ) : (
                  <ChevronRight size={15} style={{ color: "var(--ff-text-muted)" }} />
                )}
                <span style={{ color: "var(--ff-text-primary)", fontWeight: 500 }}>
                  {outsideRows.length} fora do período (não serão importadas)
                </span>
              </span>
              <span className="text-xs" style={{ color: "var(--ff-text-muted)" }}>
                {showOutside ? "Ocultar" : "Revisar"}
              </span>
            </button>

            {showOutside && (
              <div className="divide-y" style={{ borderColor: "var(--ff-border)" }}>
                {outsideRows.map((t) => (
                  <div
                    key={t.id}
                    data-testid={`import-row-outside-${t.id}`}
                    className="flex items-center gap-3 px-4 py-2.5"
                    style={{ background: "var(--ff-bg-card)" }}
                  >
                    <span
                      className="min-w-0 flex-1 truncate text-sm"
                      style={{ color: "var(--ff-text-secondary)" }}
                      title={t.description}
                    >
                      {t.description}
                    </span>
                    <span className="text-xs" style={{ color: "var(--ff-text-muted)" }}>
                      {formatDate(t.date)}
                    </span>
                    <span
                      className="text-xs font-medium"
                      style={{ color: getAmountColor(typeOf(t)) }}
                    >
                      {formatAmount(t.amount, typeOf(t))}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  },
);

ImportPreviewTable.displayName = "ImportPreviewTable";
export default ImportPreviewTable;
