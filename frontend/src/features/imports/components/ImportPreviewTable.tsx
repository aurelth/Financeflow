import {
  useState,
  useEffect,
  forwardRef,
  useImperativeHandle,
} from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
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
import type { BankImportTransactionDto } from "../types/imports.types";
import {
  TransactionType,
  type Category,
} from "@/features/categories/types/category.types";
import { isLikelyTransfer } from "@/lib/transferUtils";
import Select from "@/components/ui/Select";
import { useLocale } from "@/hooks/useLocale";
import ImportPeriodBar from "./ImportPeriodBar";
import {
  dateBounds,
  dayOf,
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
  /** Importação já confirmada: tabela só para consulta, sem a dica de como marcar transferências */
  readOnly?: boolean;
  onSummaryChange?: (summary: ImportPreviewSummary) => void;
}

export interface ImportPreviewTableHandle {
  getSelected: () => string[];
  getTransactions: () => {
    id: string;
    isSelected: boolean;
    categoryId: string;
    /** Só vai quando o usuário escolheu uma subcategoria (nunca em transferência) */
    subcategoryId?: string;
    type: string;
    importAnyway?: boolean;
    transferAction?: "Link" | "Ignore";
  }[];
  getCount: () => { selected: number; total: number };
}

function getAmountColor(type: string): string {
  if (type === "Income") return "var(--ff-income)";
  if (type === "Transfer") return "var(--ff-transfer)";
  return "var(--ff-expense)";
}

const EMPTY_GUID = "00000000-0000-0000-0000-000000000000";
// Categoria padrão de transferência (mesmo id fixo do back-end)
const TRANSFER_CATEGORY_ID = "00000000-0000-0000-0000-000000000001";

// Subcategoria é uma opção da mesma lista da categoria; o valor leva os dois ids ("categoria|subcategoria")
const SUBCATEGORY_SEPARATOR = "|";

function optionValue(categoryId: string, subcategoryId?: string | null) {
  return subcategoryId ? `${categoryId}${SUBCATEGORY_SEPARATOR}${subcategoryId}` : categoryId;
}

function parseOptionValue(value: string): { categoryId: string; subcategoryId: string | null } {
  const [categoryId, subcategoryId] = value.split(SUBCATEGORY_SEPARATOR);
  return { categoryId, subcategoryId: subcategoryId || null };
}

function activeSubcategories(category: Category) {
  return (category.subcategories ?? []).filter((s) => s.isActive);
}

function stillAvailableSubcategory(row: BankImportTransactionDto, categories: Category[]): string | null {
  if (!row.suggestedCategoryId || !row.suggestedSubcategoryId) return null;
  const category = categories.find((c) => c.id === row.suggestedCategoryId);
  return category && activeSubcategories(category).some((s) => s.id === row.suggestedSubcategoryId)
    ? row.suggestedSubcategoryId
    : null;
}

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

// Selecionada, não é transferência e sem categoria → bloqueia a confirmação
function isMissingCategory(row: RowState) {
  return row.isSelected && typeOf(row) !== "Transfer" && !row.suggestedCategoryId;
}

// Compra e estorno lado a lado: a compra primeiro, o estorno logo abaixo
function sortReversalRows(list: RowState[], all: RowState[]): RowState[] {
  const position = new Map(all.map((t, index) => [t.id, index]));
  const groupOf = (t: RowState) =>
    t.reversal?.role === "Original" ? t.id : (t.reversal?.otherId ?? t.id);

  return [...list].sort(
    (a, b) =>
      (position.get(groupOf(a)) ?? 0) - (position.get(groupOf(b)) ?? 0) ||
      (a.reversal?.role === "Original" ? -1 : 1) - (b.reversal?.role === "Original" ? -1 : 1),
  );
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
  ({ transactions: initialTransactions, categories, errorIds = [], readOnly = false, onSummaryChange }, ref) => {
    // `t` é a linha nos callbacks abaixo; o tradutor ganha outro nome
    const { t: translate } = useTranslation("imports");
    const {
      formatCurrency,
      formatDate: formatLocaleDate,
      formatMonthShort,
    } = useLocale();

    // A API manda a data sem fuso: o dia vem direto da string
    const formatDate = (date: string) => formatLocaleDate(dayOf(date));

    function formatAmount(amount: number, type: string) {
      const formatted = formatCurrency(amount);
      if (type === "Transfer") return `↔ ${formatted}`;
      return type === "Expense" ? `- ${formatted}` : `+ ${formatted}`;
    }

    function monthLabel(key: string) {
      const [year, month] = key.split("-");
      return `${formatMonthShort(Number(month))}/${year}`;
    }

    const [rows, setRows] = useState<RowState[]>(
      initialTransactions.map((t) => ({
        ...t,
        // Pix/transferência com o nome do próprio usuário já vem marcado como transferência (sem categoria)
        ...(t.isSelfTransfer && !t.isDuplicate && !t.transferMatch
          ? { suggestedCategoryId: null, suggestedCategoryName: null, suggestedSubcategoryId: null, suggestionSource: null }
          : {}),
        localType: (t.isSelfTransfer && !t.isDuplicate && !t.transferMatch ? "Transfer" : t.type) as RowType,
        // Par automático já vem vinculado (dá para desfazer); sugestão só vincula se o usuário aceitar
        linked: t.transferMatch?.status === "Auto",
        // Compra + estorno se anulam: começam desmarcados para não gerar despesa e receita que nunca existiram
        isSelected: t.isSelected && !t.reversal,
        // Subcategoria aprendida que deixou de existir (ou de estar ativa) não segue no envio: fica só a categoria
        suggestedSubcategoryId: stillAvailableSubcategory(t, categories),
      })),
    );
    const [selectAll, setSelectAll] = useState(true);
    const [showDuplicates, setShowDuplicates] = useState(false);
    const [showOutside, setShowOutside] = useState(false);
    const [period, setPeriod] = useState<ImportPeriod>({ mode: "all" });
    // Caixinha do menu de categoria: a escolha vale também para as linhas iguais. Volta a ficar marcada a cada abertura
    const [applyToSimilar, setApplyToSimilar] = useState(true);

    // Fatura ou extrato que mistura vários meses: a barra de período só aparece nesse caso
    const months = listMonths(
      initialTransactions.map((t) => t.date),
      monthLabel,
    );
    const bounds = dateBounds(initialTransactions.map((t) => t.date));

    // Linhas fora do período ficam desmarcadas e à parte; o resto segue o fluxo de sempre
    const periodRows = rows.filter((t) => isInPeriod(t.date, period));
    const outsideRows = rows.filter((t) => !isInPeriod(t.date, period));

    const newRows = periodRows.filter((t) => !t.isDuplicate);
    const duplicateRows = periodRows.filter((t) => t.isDuplicate);

    // Novas linhas separadas por situação: transferências pareadas, pares a decidir e o restante
    const linkedRows = newRows.filter((t) => t.linked && t.transferMatch);
    const suggestedRows = newRows.filter((t) => t.transferMatch && !t.linked);
    const plainRows = newRows.filter((t) => !t.transferMatch && !t.reversal);
    const reversalRows = sortReversalRows(
      newRows.filter((t) => t.reversal && !t.transferMatch),
      rows,
    );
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
            ...(t.suggestedSubcategoryId && typeOf(t) !== "Transfer"
              ? { subcategoryId: t.suggestedSubcategoryId }
              : {}),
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
      // Duplicadas e compras estornadas nunca entram no "selecionar todas": exigem decisão explícita.
      // Linhas fora do período também ficam de fora
      setRows(
        rows.map((t) =>
          t.isDuplicate || t.reversal || !isInPeriod(t.date, period)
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
          return t.isDuplicate || t.reversal || t.isSelected ? t : { ...t, isSelected: true };
        }),
      );
    }

    function toggleOne(id: string, checked: boolean) {
      setRows(
        rows.map((t) => (t.id === id ? { ...t, isSelected: checked } : t)),
      );
    }

    // Linha "igual" à que o usuário acabou de categorizar: mesmo estabelecimento e mesmo sentido (entrada ou
    // saída), ainda por decidir. Só segue quem tinha a mesma categoria que a linha tinha antes (ou nenhuma, se
    // era vazia) e a mesma subcategoria: quem o usuário já ajustou à mão para outra é respeitado
    function followsCategory(
      t: RowState,
      source: RowState,
      previous: string | null,
      previousSub: string | null,
    ) {
      return (
        t.id !== source.id &&
        t.merchantKey === source.merchantKey &&
        t.type === source.type &&
        !t.isDuplicate &&
        !t.reversal &&
        !t.transferMatch &&
        t.localType !== "Transfer" &&
        (t.suggestedCategoryId ?? null) === previous &&
        (t.suggestedSubcategoryId ?? null) === previousSub
      );
    }

    // Linhas que acompanhariam a próxima categoria escolhida para `source` (vazio quando ela não propaga)
    function similarRows(source: RowState): RowState[] {
      const canPropagate =
        !!source.merchantKey && !source.isDuplicate && !source.reversal && !source.transferMatch;
      if (!canPropagate) return [];

      const previous = source.suggestedCategoryId ?? null;
      const previousSub = source.suggestedSubcategoryId ?? null;
      return rows.filter((t) => followsCategory(t, source, previous, previousSub));
    }

    function changeCategory(id: string, value: string) {
      const { categoryId, subcategoryId } = parseOptionValue(value);
      const source = rows.find((t) => t.id === id);
      if (!source) return;

      // Linha marcada como transferência: "Transferência" já é a escolha; qualquer categoria de
      // receita/despesa desfaz a marcação (o mesmo que clicar de novo na setinha)
      if (source.localType === "Transfer" && (!categoryId || categoryId === TRANSFER_CATEGORY_ID)) return;

      const previous = source.suggestedCategoryId ?? null;
      const previousSub = source.suggestedSubcategoryId ?? null;
      const changed = !!categoryId && (categoryId !== previous || subcategoryId !== previousSub);

      // Por padrão as iguais acompanham; a caixinha do menu ("aplicar também aos iguais") desliga isso só desta vez
      const similar = changed ? similarRows(source) : [];
      const followers = new Set((applyToSimilar ? similar : []).map((t) => t.id));

      setRows(
        rows.map((t) => {
          if (t.id === id) {
            // Escolha manual: a categoria deixa de ser uma sugestão do sistema
            return source.localType === "Transfer"
              ? {
                  ...t,
                  localType: t.type as RowType,
                  suggestedCategoryId: categoryId,
                  suggestedSubcategoryId: subcategoryId,
                  suggestionSource: null,
                }
              : {
                  ...t,
                  suggestedCategoryId: categoryId || null,
                  suggestedSubcategoryId: categoryId ? subcategoryId : null,
                  suggestionSource: null,
                };
          }

          if (followers.has(t.id)) {
            return {
              ...t,
              suggestedCategoryId: categoryId,
              suggestedSubcategoryId: subcategoryId,
              suggestionSource: null,
            };
          }

          return t;
        }),
      );

      if (followers.size > 0) toast.info(translate("preview.propagated", { count: followers.size }));
      else if (similar.length > 0) toast.info(translate("preview.appliedOnlyHere"));
    }

    // Rodapé do menu de categoria: só aparece quando a linha tem iguais que acompanhariam a escolha
    function renderSimilarFooter(source: RowState) {
      const count = similarRows(source).length;
      if (count === 0) return null;

      return (
        <div>
          <label
            className="flex cursor-pointer items-start gap-2 py-0.5 text-xs leading-snug"
            style={{ color: "var(--ff-text-primary)" }}
          >
            <input
              type="checkbox"
              checked={applyToSimilar}
              onChange={(e) => setApplyToSimilar(e.target.checked)}
              className="mt-0.5 rounded"
              style={{ accentColor: "var(--ff-brand)" }}
            />
            <span>{translate("preview.applyToSimilar", { count })}</span>
          </label>
          {!applyToSimilar && (
            <p className="mt-1.5 pl-6 text-[11px]" style={{ color: "var(--ff-text-muted)" }}>
              {translate("preview.applyToSimilarOnlyThis")}
            </p>
          )}
        </div>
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
          return {
            ...t,
            localType: newType,
            suggestedCategoryId: null,
            suggestedSubcategoryId: null,
            suggestionSource: null,
          };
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

      // Marcada como transferência pela setinha (ainda não vinculada): o combobox mostra "Transferência"
      // e oferece as categorias do tipo original, caso o usuário desista
      const markedAsTransfer = t.localType === "Transfer" && !t.linked;
      const categoryKind = markedAsTransfer ? (t.type as RowType) : rowType;

      const filteredCategories = categories.filter((c) => {
        if (categoryKind === "Income") return c.type === TransactionType.Income;
        if (categoryKind === "Expense") return c.type === TransactionType.Expense;
        return c.type !== TransactionType.Transfer;
      });

      // Valor do combobox: "categoria|subcategoria" quando a subcategoria ainda existe (ativa) na categoria
      const currentCategory = filteredCategories.find((c) => c.id === t.suggestedCategoryId);
      const currentSubcategoryId =
        currentCategory && activeSubcategories(currentCategory).some((s) => s.id === t.suggestedSubcategoryId)
          ? t.suggestedSubcategoryId
          : null;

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
                ? translate("preview.row.importAnyway", { description: t.description })
                : translate("preview.row.select", { description: t.description })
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
                    ? translate("preview.row.possibleDuplicate")
                    : translate("preview.row.duplicate")}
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
                  {translate("preview.row.transfer")}
                </span>
              )}
              {/* Toggle visível apenas para transações com palavras-chave de transferência */}
              {(likelyTransfer || t.isSelfTransfer) && !t.isDuplicate && !pair && (
                <button
                  onClick={() => toggleTransfer(t.id)}
                  title={
                    isTransfer
                      ? translate("preview.row.markOriginal")
                      : translate("preview.row.markTransfer")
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
                <p>{translate(`preview.reason.${t.duplicateReason}`)}</p>
                {t.match && (
                  <p>
                    {translate("preview.row.exists", {
                      date: formatDate(t.match.date),
                      description:
                        t.match.description || translate("preview.row.noDescription"),
                      amount: formatCurrency(t.match.amount),
                    })}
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
                  {translate(t.linked ? "preview.pair.linked" : "preview.pair.suggested", {
                    account: pair.accountName ?? translate("preview.pair.otherAccount"),
                    date: formatDate(pair.date),
                    description: pair.description || translate("preview.row.noDescription"),
                  })}
                  {t.linked && pair.willConvert && ` ${translate("preview.pair.willConvert")}`}
                  {" "}
                  <span style={{ opacity: 0.8 }}>
                    {pair.status === "Auto"
                      ? translate("preview.pair.auto")
                      : translate("preview.pair.suggestion")}
                  </span>
                </span>
                {t.linked ? (
                  <button
                    type="button"
                    onClick={() => setLinked(t.id, false)}
                    aria-label={translate("preview.pair.unlinkAria", { description: t.description })}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg font-medium"
                    style={{ border: "1px solid color-mix(in srgb, var(--ff-transfer) 35%, transparent)", color: "var(--ff-transfer)" }}
                  >
                    <Unlink size={11} /> {translate("preview.pair.unlink")}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setLinked(t.id, true)}
                    aria-label={translate("preview.pair.linkAria", { description: t.description })}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg font-medium"
                    style={{ border: "1px solid color-mix(in srgb, var(--ff-transfer) 35%, transparent)", color: "var(--ff-transfer)" }}
                  >
                    <Link2 size={11} /> {translate("preview.pair.link")}
                  </button>
                )}
              </div>
            )}

            {/* O nome do usuário está na descrição: o sistema marcou como transferência sozinho */}
            {t.isSelfTransfer && markedAsTransfer && !t.isDuplicate && !pair && (
              <p
                data-testid={`self-transfer-note-${t.id}`}
                className="text-xs pl-6"
                style={{ color: "var(--ff-text-muted)" }}
              >
                {translate("preview.row.selfTransfer")}
              </p>
            )}

            {/* Compra e estorno do mesmo valor no extrato */}
            {t.reversal && !t.isDuplicate && (
              <p
                data-testid={`reversal-note-${t.id}`}
                className="text-xs pl-6"
                style={{ color: "var(--ff-text-muted)" }}
              >
                {t.reversal.role === "Reversal"
                  ? translate("preview.reversal.reversalOf", {
                      description: t.reversal.description,
                      date: formatDate(t.reversal.date),
                      amount: formatCurrency(t.reversal.amount),
                    })
                  : translate("preview.reversal.reversedBy", {
                      date: formatDate(t.reversal.date),
                      description: t.reversal.description,
                    })}
              </p>
            )}

            {hasError && (
              <p
                role="alert"
                className="text-xs pl-6"
                style={{ color: "var(--ff-expense)" }}
              >
                {rejectedByServer && !missing
                  ? translate("preview.row.invalidCategory")
                  : translate("preview.row.chooseCategory")}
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
              {translate("preview.row.transfer")}
            </span>
          ) : (
          <div className="min-w-0">
            <Select
              size="xs"
              value={
                markedAsTransfer
                  ? TRANSFER_CATEGORY_ID
                  : optionValue(t.suggestedCategoryId ?? "", currentSubcategoryId)
              }
              disabled={t.isDuplicate && !t.isSelected}
              aria-label={translate("preview.row.categoryOf", { description: t.description })}
              onChange={(v) => changeCategory(t.id, v)}
              onOpenChange={(open) => {
                if (open) setApplyToSimilar(true);
              }}
              renderFooter={() => renderSimilarFooter(t)}
              style={hasError ? { borderColor: "var(--ff-expense)" } : undefined}
              options={[
                markedAsTransfer
                  ? { value: TRANSFER_CATEGORY_ID, label: translate("preview.row.transfer") }
                  : { value: "", label: translate("preview.noCategory") },
                // Cada categoria seguida das suas subcategorias (recuadas); só a categoria também é uma escolha válida
                ...filteredCategories.flatMap((c) => [
                  { value: c.id, label: c.name },
                  ...activeSubcategories(c).map((s) => ({
                    value: optionValue(c.id, s.id),
                    label: s.name,
                    indent: true,
                    triggerLabel: `${c.name} › ${s.name}`,
                  })),
                ]),
                ...(filteredCategories.length === 0
                  ? [{
                      value: "__empty",
                      disabled: true,
                      label: categoryKind === "Expense"
                        ? translate("preview.row.createExpense")
                        : translate("preview.row.createIncome"),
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
            {translate("preview.of")}{" "}
            <span style={{ color: "var(--ff-text-primary)", fontWeight: 500 }}>
              {newRows.length}
            </span>{" "}
            {translate("preview.selected")}
            {importAnywayCount > 0 &&
              ` ${translate("preview.summary.importAnyway", { count: importAnywayCount })}`}
            {linkedCount > 0 &&
              ` · ${translate("preview.summary.linked", { count: linkedCount })}`}
            {outsideRows.length > 0 &&
              ` · ${translate("preview.summary.outside", { count: outsideRows.length })}`}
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
              {translate("preview.selectAll")}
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
                {translate("preview.missing.message", { count: missingCount })}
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
              {translate("preview.missing.deselect")}
            </button>
          </div>
        )}

        {/* Aviso sobre transferências (some na revisão só de consulta, onde nada mais se marca) */}
        {!readOnly && (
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
              {translate("preview.transferNotice.before")}{" "}
              <ArrowLeftRight size={11} className="inline" />{" "}
              {translate("preview.transferNotice.after")}
            </span>
          </div>
        )}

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
            <span>{translate("preview.description")}</span>
            <span>{translate("preview.date")}</span>
            <span>{translate("preview.category")}</span>
            <span className="text-right">{translate("preview.value")}</span>
          </div>

          <div className="divide-y" style={{ borderColor: "var(--ff-border)" }}>
            {linkedRows.length > 0 && (
              <SectionTitle
                tone="transfer"
                text={translate("preview.sections.linked", { count: linkedRows.length })}
              />
            )}
            {linkedRows.map(renderRow)}

            {suggestedRows.length > 0 && (
              <SectionTitle
                tone="suggestion"
                text={translate("preview.sections.suggested", { count: suggestedRows.length })}
              />
            )}
            {suggestedRows.map(renderRow)}

            {(linkedRows.length > 0 || suggestedRows.length > 0) && plainRows.length > 0 && (
              <SectionTitle
                tone="plain"
                text={translate("preview.sections.new", { count: plainRows.length })}
              />
            )}
            {plainRows.map(renderRow)}

            {reversalRows.length > 0 && (
              <SectionTitle
                tone="plain"
                text={translate("preview.sections.reversed", { count: reversalRows.length })}
              />
            )}
            {reversalRows.map(renderRow)}
            {newRows.length === 0 && (
              <p
                className="px-4 py-6 text-sm text-center"
                style={{ color: "var(--ff-text-muted)" }}
              >
                {outsideRows.length > 0
                  ? translate("preview.empty.noNewInPeriod")
                  : translate("preview.empty.allExist")}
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
                  {translate("preview.duplicates.title", { count: duplicateRows.length })}
                </span>
              </span>
              <span className="text-xs" style={{ color: "var(--ff-text-muted)" }}>
                {showDuplicates ? translate("preview.hide") : translate("preview.review")}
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
                  {translate("preview.duplicates.hint")}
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
                  {translate("preview.outside.title", { count: outsideRows.length })}
                </span>
              </span>
              <span className="text-xs" style={{ color: "var(--ff-text-muted)" }}>
                {showOutside ? translate("preview.hide") : translate("preview.review")}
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
