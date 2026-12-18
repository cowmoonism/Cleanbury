export function validRoute(value: unknown): value is string;
export function campaignValue(key: string, value: unknown): string | undefined;
export function campaignFields(
  query: URLSearchParams,
): Partial<
  Record<
    "utmSource" | "utmMedium" | "utmCampaign" | "utmTerm" | "utmContent",
    string
  >
>;
