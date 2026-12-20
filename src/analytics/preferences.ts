export const preference = "__Host-cb-insights-v1";
export const framePath = "/assets/measurement.html";
export const container = "GTM-M5B3K49T";
export const origin = "https://cleanburycleaning.com";

export function choice(value?: string) {
  return value === "yes" || value === "no" ? value : undefined;
}

export function preferences(saved?: string) {
  return `<section id="analytics-choice" aria-label="Optional analytics" ${choice(saved) ? "hidden" : ""}>
  <div class="wrap">
    <p><strong>Optional analytics.</strong> <span id="analytics-state"></span>May we use Google Analytics cookies to see which services visitors explore and how they use our estimate form? <a href="/privacy">Privacy Policy</a></p>
    <div><button type="button" value="yes">Accept Analytics</button><button type="button" value="no">Reject Analytics</button></div>
  </div></section>`;
}
