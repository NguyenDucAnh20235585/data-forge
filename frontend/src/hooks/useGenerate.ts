import type { Preset, CustomField, GeneratedRecord } from "../types/generator";

import { useEffect, useRef, useState } from "react";

import {
  ApiError,
  generateDataStream,
  generateEplSeason,
  type EplSeasonResponse,
} from "../api/generatorApi";

type ProgressPhase = "idle" | "generating" | "complete" | "fading";

const EPL_REQUEST_TIMEOUT_MS = 30_000;
const STREAM_REQUEST_TIMEOUT_MS = 120_000;

export type GenerationRequest = {
  locale: "en" | "vi" | "ja";
  currentConfig: string;
} & (
  | {
      kind: "quick";
      count: number;
      preset: Exclude<Preset, "eplTable">;
    }
  | {
      kind: "custom";
      count: number;
      fields: CustomField[];
    }
  | {
      kind: "epl";
    }
);

type GenerationResult = {
  records: GeneratedRecord[];
  eplRecap: EplSeasonResponse["recap"] | null;
  previewVersion: number;
  generatedConfig: string | null;
  exportFilename: string;
};

export function useGenerate() {
  const abortControllerRef = useRef<AbortController | null>(null);
  const [result, setResult] = useState<GenerationResult>({
    records: [],
    eplRecap: null,
    previewVersion: 0,
    generatedConfig: null,
    exportFilename: "data-forge",
  });
  const [streamProgress, setStreamProgress] = useState<{
    completed: number;
    total: number;
  } | null>(null);

  const [progressPhase, setProgressPhase] = useState<ProgressPhase>("idle");

  const loading = progressPhase === "generating";
  const [showProgress, setShowProgress] = useState(false);

  const [incompleteRecords, setIncompleteRecords] = useState<GeneratedRecord[]>(
    [],
  );

  const [apiError, setApiError] = useState<ApiError | null>(null);
  const [error, setError] = useState("");

  const generate = async (request: GenerationRequest) => {
    if (abortControllerRef.current !== null) return;
    const controller = new AbortController();
    abortControllerRef.current = controller;
    let timedOut = false;

    const timeoutId = window.setTimeout(
      () => {
        if (controller.signal.aborted) return;

        timedOut = true;
        controller.abort();
      },
      request.kind === "epl"
        ? EPL_REQUEST_TIMEOUT_MS
        : STREAM_REQUEST_TIMEOUT_MS,
    );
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

      if (request.kind === "custom") {
        data = await generateDataStream(
          "custom",
          { count: request.count, fields: request.fields },
          request.locale,
          (completed, total, batch) => {
            lastPartial.push(...batch);
            setStreamProgress({ completed, total });
          },
          controller.signal,
        );
      } else if (request.kind === "epl") {
        const season = await generateEplSeason(
          request.locale,
          controller.signal,
        );

        data = season.standings;
        nextRecap = season.recap;
      } else {
        data = await generateDataStream(
          "quick",
          { count: request.count, preset: request.preset },
          request.locale,
          (completed, total, batch) => {
            lastPartial.push(...batch);
            setStreamProgress({ completed, total });
          },
          controller.signal,
        );
      }

      if (request.kind !== "custom") {
        const expectedCount = request.kind === "epl" ? 20 : request.count;

        if (!Array.isArray(data) || data.length !== expectedCount) {
          throw new Error("Incomplete generation response.");
        }

        setStreamProgress({
          completed: data.length,
          total: expectedCount,
        });
      }

      const datasetName =
        request.kind === "custom"
          ? "custom"
          : request.kind === "epl"
            ? "eplTable"
            : request.preset;
      const date = new Date().toISOString().slice(0, 10);

      setResult((previous) => ({
        records: data,
        eplRecap: nextRecap,
        previewVersion: previous.previewVersion + 1,
        generatedConfig: request.currentConfig,
        exportFilename: `data-forge-${datasetName}-${date}`,
      }));

      setProgressPhase("complete");
    } catch (error) {
      if (timedOut) {
        setError("errors.timeout");
      } else if (!controller.signal.aborted) {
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
      window.clearTimeout(timeoutId);
      abortControllerRef.current = null;
    }
  };
  const cancel = () => {
    abortControllerRef.current?.abort();
  };

  const clearError = () => {
    setError("");
    setApiError(null);
  };

  useEffect(() => {
    if (progressPhase === "generating") {
      const timer = window.setTimeout(() => {
        setShowProgress(true);
      }, 250);

      return () => window.clearTimeout(timer);
    }

    if (progressPhase === "complete") {
      const timer = window.setTimeout(() => {
        setProgressPhase("fading");
      }, 1200);

      return () => window.clearTimeout(timer);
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

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  return {
    result,
    loading,
    progressPhase,
    streamProgress,
    showProgress,
    incompleteRecords,
    error,
    apiError,
    generate,
    cancel,
    clearError,
  };
}
