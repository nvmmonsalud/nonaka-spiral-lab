import { PARAM_SPECS, type ParamKey } from "./sim-config";
import { translate, type Locale } from "./simulator-copy";

/** Describe the applied number, not the thumb position the native range can represent. */
export function describeLever(key: ParamKey, value: number, locale: Locale): {
  label: string; valueText: string; offGrid: boolean;
} {
  const { integer } = PARAM_SPECS[key];
  const percent = Math.round(value * 100);
  const label = integer ? String(value) : `${percent}%`;
  if (integer || value === percent / 100) return { label, valueText: label, offGrid: false };

  const format = (template: string) => template.replace("{percent}", label).replace("{value}", String(value));
  return {
    label: format(translate(locale, "exactLeverLabel")),
    valueText: format(translate(locale, "exactLeverValue")),
    offGrid: true,
  };
}

/** Match the strict comparisons in convertParticle before rounding for display. */
export function getLeverHint(key: ParamKey, value: number, locale: Locale): string | undefined {
  switch (key) {
    case "machineTransfer":
      return translate(locale, value > 0.6 ? "transferEligible" : "transferIneligible");
    case "baRedundancy":
      return translate(locale, value < 0.25 ? "contextRisk" : "noContextRisk");
    case "baChaos":
      return translate(locale, value > 0.7 ? "regressionPossible" : "noRegression");
    case "feedbackRate":
      return translate(locale, "feedbackRule");
  }
}
