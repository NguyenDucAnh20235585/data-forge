import type { Preset, CustomField } from "../types/generator";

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
