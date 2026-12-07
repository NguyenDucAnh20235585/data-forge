import { useEffect, useRef, useState } from "react";

import {
  MAX_QUICK_RECORDS,
  MAX_CUSTOM_RECORDS,
  MAX_CUSTOM_FIELDS,
  MAX_CUSTOM_CELLS,
} from "./constants/generatorLimits";

import {
  ApiError,
  generateDataStream,
  generateEplSeason,
  type EplSeasonResponse,
} from "./api/generatorApi";
import { validateAllFields } from "./utils/validateFields";
import SettingsMenu from "./components/SettingsMenu";
import { useTranslation } from "react-i18next";
import { GenerationProgress } from "./components/GenerationProgress";
import "./i18n";

import type {
  Preset,
  CustomField,
  EditorField,
  GeneratedRecord,
} from "./types/generator";

import PreviewTable from "./components/PreviewTable";
import EplSeasonRecap from "./components/EplSeasonRecap";
import CustomFieldEditor from "./components/CustomFieldEditor";
import { exportJson, exportCsv } from "./utils/exportData";

type ProgressPhase = "idle" | "generating" | "complete" | "fading";

function App() {
  const { t, i18n } = useTranslation();
  const previewRef = useRef<HTMLElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const customFieldsRef = useRef<HTMLDivElement>(null);
  const pendingNewFieldIndexRef = useRef<number | null>(null);
  const nextFieldIdRef = useRef(1);
  const locale =
    i18n.resolvedLanguage === "vi" || i18n.resolvedLanguage === "ja"
      ? i18n.resolvedLanguage
      : "en";
  const [preset, setPreset] = useState<Preset>("users");
  const [count, setCount] = useState<number | "">(3);
  const [records, setRecords] = useState<GeneratedRecord[]>([]);
  const [eplRecap, setEplRecap] = useState<EplSeasonResponse["recap"] | null>(
    null,
  );
  const [previewVersion, setPreviewVersion] = useState(0);
  const [generatedConfig, setGeneratedConfig] = useState<string | null>(null);
  const [exportFilename, setExportFilename] = useState("data-forge");
  const [loading, setLoading] = useState(false);
  const [streamProgress, setStreamProgress] = useState<{
    completed: number;
    total: number;
  } | null>(null);
  const [progressPhase, setProgressPhase] = useState<ProgressPhase>("idle");
  const [showProgress, setShowProgress] = useState(false);
  const [incompleteRecords, setIncompleteRecords] = useState<GeneratedRecord[]>(
    [],
  );
  const [apiError, setApiError] = useState<ApiError | null>(null);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"quick" | "custom">("quick");
  const maxRecords = mode === "custom" ? MAX_CUSTOM_RECORDS : MAX_QUICK_RECORDS;

  const [fields, setFields] = useState<EditorField[]>([
    { id: "field-0", name: "playerName", type: "personName" },
  ]);

  const isEplTable = mode === "quick" && preset === "eplTable";
  const effectiveCount = isEplTable ? 20 : count;

  const isCountInvalid =
    typeof effectiveCount !== "number" ||
    !Number.isInteger(effectiveCount) ||
    effectiveCount < 1 ||
    effectiveCount > maxRecords;

  const hasReachedFieldLimit = fields.length >= MAX_CUSTOM_FIELDS;

  const totalCells =
    typeof effectiveCount === "number" ? effectiveCount * fields.length : 0;

  const isCellLimitExceeded =
    mode === "custom" && !isCountInvalid && totalCells > MAX_CUSTOM_CELLS;

  const fieldErrors = mode === "custom" ? validateAllFields(fields) : [];

  const updateFields: typeof setFields = (update) => {
    setFields(update);
    setError("");
  };

  const payloadFields = fields.map((field): CustomField => {
    const payload: CustomField & { id?: string } = { ...field };
    delete payload.id;
    return payload;
  });

  const currentConfig = JSON.stringify(
    isEplTable
      ? { mode, preset }
      : mode === "quick"
        ? { mode, count: effectiveCount, preset, locale }
        : { mode, count, fields: payloadFields, locale },
  );

  const handleAddField = () => {
    if (hasReachedFieldLimit) return;
    const id = `field-${nextFieldIdRef.current++}`;
    pendingNewFieldIndexRef.current = fields.length;
    updateFields((previous) => {
      let next = 2;

      while (
        previous.some(
          (field) => field.name.trim().toLowerCase() === `field${next}`,
        )
      ) {
        next++;
      }

      return [...previous, { id, name: `field${next}`, type: "number" }];
    });
  };

  useEffect(() => {
    const index = pendingNewFieldIndexRef.current;

    if (index === null) return;

    const row = customFieldsRef.current?.querySelector<HTMLElement>(
      `[data-field-index="${index}"]`,
    );

    const input = row?.querySelector<HTMLInputElement>(
      '[data-error-target="name"]',
    );

    if (!row || !input) return;

    pendingNewFieldIndexRef.current = null;

    input.focus({ preventScroll: true });
    input.select();

    row.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
      block: "nearest",
    });
  }, [fields.length]);

  const isPreviewStale =
    records.length > 0 &&
    generatedConfig !== null &&
    generatedConfig !== currentConfig;

  const handleExportJson = () => {
    exportJson(records, exportFilename);
  };

  const handleExportCsv = () => {
    exportCsv(records, exportFilename);
  };

  const handleGenerate = async () => {
    if (
      loading ||
      typeof effectiveCount !== "number" ||
      isCountInvalid ||
      isCellLimitExceeded
    )
      return;
    if (mode === "custom") {
      const errors = validateAllFields(fields);

      if (errors.length > 0) {
        setError("");

        const firstError = errors[0];

        requestAnimationFrame(() => {
          const row = customFieldsRef.current?.querySelector<HTMLElement>(
            `[data-field-index="${firstError.fieldIndex}"]`,
          );

          const selector =
            firstError.target === "name"
              ? '[data-error-target="name"]'
              : '[data-error-target="config"] input';

          const input = row?.querySelector<HTMLInputElement>(selector);

          input?.focus({ preventScroll: true });

          row?.scrollIntoView({
            behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
              .matches
              ? "auto"
              : "smooth",
            block: "start",
          });
        });

        return;
      }
    }

    setLoading(true);
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setError("");
    setApiError(null);
    setStreamProgress(null);
    setIncompleteRecords([]);
    setShowProgress(false);
    setProgressPhase("generating");
    const lastPartial: GeneratedRecord[] = [];

    try {
      let data: GeneratedRecord[];
      let nextRecap: EplSeasonResponse["recap"] | null = null;

      if (mode === "custom") {
        const normalizedFields = payloadFields.map((field) =>
          field.type === "choice"
            ? {
                ...field,
                options: field.options?.map((option) => option.trim()),
              }
            : field,
        );

        data = await generateDataStream(
          "custom",
          { count: effectiveCount, fields: normalizedFields },
          locale,
          (completed, total, batch) => {
            lastPartial.push(...batch);
            setStreamProgress({ completed, total });
          },
          controller.signal,
        );
      } else if (isEplTable) {
        const season = await generateEplSeason(locale, controller.signal);

        data = season.standings;
        nextRecap = season.recap;
      } else {
        data = await generateDataStream(
          "quick",
          { count: effectiveCount, preset },
          locale,
          (completed, total, batch) => {
            lastPartial.push(...batch);
            setStreamProgress({ completed, total });
          },
          controller.signal,
        );
      }

      if (mode === "quick") {
        if (!Array.isArray(data) || data.length !== effectiveCount) {
          throw new Error("Incomplete generation response.");
        }

        setStreamProgress({
          completed: data.length,
          total: effectiveCount,
        });
      }

      setRecords(data);
      setEplRecap(nextRecap);
      setPreviewVersion((version) => version + 1);
      setGeneratedConfig(currentConfig);

      const datasetName = mode === "custom" ? "custom" : preset;
      const date = new Date().toISOString().slice(0, 10);

      setExportFilename(`data-forge-${datasetName}-${date}`);

      setProgressPhase("complete");
    } catch (error) {
      if (!controller.signal.aborted) {
        console.error(error);

        if (error instanceof ApiError) {
          setApiError(error);

          switch (error.status) {
            case 400:
              setError("errors.badRequest");
              break;
            case 413:
              setError("errors.payloadTooLarge");
              break;
            case 429:
              setError("errors.rateLimit");
              break;
            default:
              setError("errors.serverError");
          }
        } else if (error instanceof TypeError) {
          setError("errors.networkError");
        } else {
          setError("errors.generateFailed");
        }
      }

      setProgressPhase("idle");
      setStreamProgress(null);

      if (lastPartial.length > 0) {
        setIncompleteRecords(lastPartial);
      }
    } finally {
      abortControllerRef.current = null;
      setLoading(false);
    }
  };

  useEffect(() => {
    if (progressPhase === "generating") {
      const timer = window.setTimeout(() => {
        setShowProgress(true);
      }, 250);

      return () => window.clearTimeout(timer);
    }
    if (progressPhase === "complete") {
      const frame = requestAnimationFrame(() => {
        previewRef.current?.scrollIntoView({
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
            .matches
            ? "auto"
            : "smooth",
          block: "start",
        });
      });

      const timer = window.setTimeout(() => {
        setProgressPhase("fading");
      }, 1200);

      return () => {
        cancelAnimationFrame(frame);
        window.clearTimeout(timer);
      };
    }

    if (progressPhase === "fading") {
      const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;

      const timer = window.setTimeout(
        () => {
          setProgressPhase("idle");
        },
        reduceMotion ? 0 : 300,
      );

      return () => window.clearTimeout(timer);
    }
  }, [progressPhase]);

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-outline bg-canvas">
        <div className="relative mx-auto flex h-[72px] w-full max-w-5xl items-center justify-between gap-4 px-4 sm:h-[88px] sm:px-6 lg:h-[136px]">
          <div className="min-w-0 lg:absolute lg:left-1/2 lg:-translate-x-1/2 lg:text-center">
            <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl lg:text-5xl">
              Data Forge
            </h1>

            <p className="mt-3 hidden text-base text-muted lg:block">
              {t("appDescription")}
            </p>
          </div>

          <div className="ml-auto shrink-0">
            <SettingsMenu />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void handleGenerate();
          }}
          className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-4 sm:p-6 shadow-[0_6px_24px_rgba(26,26,26,0.07)]"
        >
          <div>
            <h2 className="text-xl font-semibold text-ink">
              {t("configureDataset")}
            </h2>
            <p className="mt-1 text-sm text-muted">
              {t("configuration.description")}
            </p>
          </div>
          <div
            className="flex w-full gap-1 rounded-lg bg-surface-soft p-1 sm:w-fit"
            role="group"
            aria-label={t("configuration.generationMode")}
          >
            <button
              type="button"
              aria-pressed={mode === "quick"}
              onClick={() => {
                setMode("quick");
                setError("");
              }}
              className={`mode-tab min-w-0 flex-1 whitespace-nowrap rounded-md px-2 py-2 text-xs sm:flex-none sm:px-4 sm:text-sm font-medium ${
                mode === "quick"
                  ? "bg-surface text-ink shadow-sm"
                  : "bg-transparent text-muted hover:text-ink"
              }`}
            >
              {t("configuration.quickPreset")}
            </button>

            <button
              type="button"
              aria-pressed={mode === "custom"}
              onClick={() => {
                setMode("custom");
                setError("");
              }}
              className={`mode-tab min-w-0 flex-1 whitespace-nowrap rounded-md px-2 py-2 text-xs sm:flex-none sm:px-4 sm:text-sm font-medium ${
                mode === "custom"
                  ? "bg-surface text-ink shadow-sm"
                  : "bg-transparent text-muted hover:text-ink"
              }`}
            >
              {t("configuration.customFields")}
            </button>
          </div>

          <div className="flex flex-col items-stretch gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:gap-6">
            {mode === "quick" && (
              <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:gap-3">
                <label
                  htmlFor="preset"
                  className="text-sm font-medium text-ink"
                >
                  {t("configuration.preset")}
                </label>

                <select
                  id="preset"
                  value={preset}
                  onChange={(event) => {
                    const next = event.target.value as Preset;
                    setPreset(next);

                    if (next === "eplTable") {
                      setCount(20);
                    }
                  }}
                  className="w-56 rounded-md border border-control-outline bg-surface px-3 py-2.5 text-sm text-ink outline-none transition-colors focus:border-accent focus:ring-2 focus:ring-accent/20"
                >
                  <option value="users">
                    {t("configuration.presets.users")}
                  </option>
                  <option value="products">
                    {t("configuration.presets.products")}
                  </option>
                  <option value="employees">
                    {t("configuration.presets.employees")}
                  </option>
                  <option value="eplTable">
                    {t("configuration.presets.eplTable")}
                  </option>
                  <option value="umamusume">
                    {t("configuration.presets.umamusume")}
                  </option>
                  <option value="orders">
                    {t("configuration.presets.orders")}
                  </option>
                  <option value="apiLogs">
                    {t("configuration.presets.apiLogs")}
                  </option>
                </select>
              </div>
            )}

            <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:gap-3">
              <label htmlFor="count" className="text-sm font-medium text-ink">
                {t("configuration.numberOfRecords")}
              </label>

              <input
                id="count"
                aria-invalid={isCountInvalid}
                aria-describedby={isCountInvalid ? "count-error" : undefined}
                type="number"
                min="1"
                max={maxRecords}
                value={effectiveCount}
                disabled={isEplTable}
                onChange={(event) => {
                  const value = event.target.value;
                  setCount(value === "" ? "" : Number(value));
                }}
                className="w-32 rounded-md border border-control-outline bg-surface px-3 py-2.5 text-sm text-ink outline-none transition-colors focus:border-accent focus:ring-2 focus:ring-accent/20"
              />
            </div>
          </div>

          {mode === "custom" && (
            <div ref={customFieldsRef}>
              <CustomFieldEditor
                fields={fields}
                setFields={updateFields}
                fieldErrors={fieldErrors}
              />
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            {mode === "custom" && (
              <button
                type="button"
                onClick={handleAddField}
                disabled={hasReachedFieldLimit}
                className="rounded-md border border-control-outline bg-surface inline-flex h-11 items-center justify-center px-4 text-sm font-medium text-ink transition-colors duration-150 hover:bg-surface-soft w-full whitespace-nowrap sm:w-auto disabled:cursor-not-allowed disabled:opacity-50"
              >
                {t("configuration.addField")}
              </button>
            )}

            {loading && (
              <button
                type="button"
                onClick={() => abortControllerRef.current?.abort()}
                className="rounded-md border border-control-outline px-4 py-3 text-sm font-medium text-ink"
              >
                {t("configuration.cancel")}
              </button>
            )}

            {isCountInvalid && (
              <p
                id="count-error"
                role="alert"
                className="min-w-0 text-sm text-red-600 dark:text-red-400"
              >
                {t("validation.recordCountRange", { max: maxRecords })}
              </p>
            )}

            <button
              type="submit"
              aria-busy={loading}
              disabled={loading || isCountInvalid || isCellLimitExceeded}
              className="
  inline-flex h-12 w-full items-center justify-center rounded-md px-6
sm:ml-auto sm:w-44
  bg-action-primary text-sm font-semibold text-action-primary-ink
  transition-[transform,background-color,box-shadow]
  duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]
  hover:bg-action-primary-hover 
  shadow-[0_4px_0_#8F7BC4]
  active:translate-y-[3px]
  active:shadow-[0_1px_0_#8F7BC4]
  active:duration-100
  focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent
  disabled:cursor-not-allowed disabled:opacity-50
  disabled:active:scale-100
  disabled:aria-busy:opacity-100
"
            >
              {loading ? (
                <span className="animate-[pulse_1s_ease-in-out_infinite] motion-reduce:animate-none">
                  {t("configuration.generating")}
                </span>
              ) : (
                t("configuration.generateData")
              )}
            </button>
          </div>
          <p
            role="status"
            aria-live="polite"
            aria-atomic="true"
            className="sr-only"
          >
            {progressPhase === "complete" || progressPhase === "fading"
              ? t("generation.complete")
              : progressPhase === "generating"
                ? streamProgress === null
                  ? t("generation.preparing")
                  : streamProgress.completed >= streamProgress.total
                    ? t("generation.finishing")
                    : t("generation.generating")
                : ""}
          </p>
          <div className="mt-4">
            {showProgress && progressPhase !== "idle" && (
              <div
                className={`mt-4 transition-opacity duration-300 motion-reduce:transition-none ${
                  progressPhase === "fading" ? "opacity-0" : "opacity-100"
                }`}
              >
                <GenerationProgress
                  completed={streamProgress?.completed}
                  total={streamProgress?.total}
                  isComplete={
                    progressPhase === "complete" || progressPhase === "fading"
                  }
                />
              </div>
            )}
          </div>
        </form>

        {error && (
          <p
            role="alert"
            className="mt-4 text-sm text-red-600 dark:text-red-400"
          >
            {t(error)}
            {apiError && apiError.status < 500 && (
              <span className="block">{apiError.message}</span>
            )}

            {apiError?.status === 429 && apiError.retryAfter && (
              <span className="block">
                {t("errors.retryAfter")}: {apiError.retryAfter}
              </span>
            )}
          </p>
        )}

        {incompleteRecords.length > 0 && (
          <section className="mt-4 rounded-xl border border-outline bg-surface p-4">
            <p role="status" className="mb-4 text-sm text-ink">
              {t("errors.partialGeneration", {
                count: incompleteRecords.length,
                defaultValue:
                  "{{count}} records received. Incomplete dataset — export unavailable.",
              })}
            </p>

            <PreviewTable records={incompleteRecords} />
          </section>
        )}

        <section
          ref={previewRef}
          className="mt-8 scroll-mt-[88px] sm:scroll-mt-[104px] lg:scroll-mt-[152px] rounded-xl border border-outline bg-surface p-4 sm:p-6 shadow-[0_6px_24px_rgba(26,26,26,0.07)]"
        >
          <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold text-ink">
                {t("preview.title")}
              </h2>
              <p className="mt-1 text-sm text-muted">
                {t("preview.generatedRecords", { count: records.length })}
              </p>
            </div>

            {records.length > 0 && (
              <div className="flex w-full gap-2 sm:w-auto">
                <button
                  onClick={handleExportJson}
                  className="rounded-md border border-control-outline bg-surface inline-flex h-11 items-center justify-center px-4 text-sm font-medium text-ink transition-colors duration-150 hover:bg-surface-soft flex-1 whitespace-nowrap sm:flex-none"
                >
                  {t("preview.exportJson")}
                </button>
                <button
                  onClick={handleExportCsv}
                  className="rounded-md border border-control-outline bg-surface inline-flex h-11 items-center justify-center px-4 text-sm font-medium text-ink transition-colors duration-150 hover:bg-surface-soft flex-1 whitespace-nowrap sm:flex-none"
                >
                  {t("preview.exportCsv")}
                </button>
              </div>
            )}
          </div>

          {records.length > 0 ? (
            <>
              {isPreviewStale && (
                <p
                  role="status"
                  className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
                >
                  {t("preview.staleWarning")}
                </p>
              )}

              <PreviewTable key={previewVersion} records={records} />

              {eplRecap && !isPreviewStale && (
                <EplSeasonRecap recap={eplRecap} />
              )}
            </>
          ) : (
            <div className="rounded-lg border border-dashed border-outline bg-canvas px-6 py-12 text-center">
              <p className="text-sm font-medium text-ink">
                {t("preview.emptyTitle")}
              </p>
              <p className="mt-2 text-sm text-muted">
                {t("preview.emptyDescription")}
              </p>
            </div>
          )}
        </section>
      </main>
    </>
  );
}

export default App;
