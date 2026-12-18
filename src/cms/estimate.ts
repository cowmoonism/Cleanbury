function escapeText(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

const icon = (path: string) =>
  `<svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const close = `<button type="button" class="round" data-close aria-label="Close dialog">${icon("m5 5 14 14M19 5 5 19")}</button>`;

// Render only the published selection. The intake endpoint checks active codes again.
export function estimateForm(
  services: ReadonlyArray<{ id: string; name: string }>,
): string {
  const options = services
    .filter(
      ({ id }) =>
        /^[a-z0-9-]+$/.test(id) && id !== "sanitize" && id !== "other",
    )
    .map(({ id, name }) => `<option value="${id}">${escapeText(name)}</option>`)
    .join("");
  return `<dialog id="quote" aria-labelledby="qtitle">
  <div class="dialogHead"><h2 id="qtitle">Get a Free Estimate</h2>${close}</div>
  <p>The initial estimate is free. Inspections and work are priced separately where applicable.</p>
  <p id="context" role="status" hidden></p>
  <form method="dialog" id="estimate" novalidate>
    <p class="full" id="contact-help">* Required. Provide a phone number or email.</p>
    <label class="full">Service *<select name="requestedCode" required><option value="">Select a service</option><option value="other">Other service / Not sure yet</option>${options}</select></label>
    <label>First name *<input autocomplete="given-name" name="firstName" required maxlength="80"></label>
    <label>Last name (optional)<input autocomplete="family-name" name="lastName" maxlength="80"></label>
    <label>Phone<input type="tel" autocomplete="tel" placeholder="(860) 555-0110" name="phone" maxlength="32" aria-describedby="contact-help"></label>
    <label>Email<input type="email" autocomplete="email" name="email" maxlength="254" aria-describedby="contact-help"></label>
    <label class="full">Service address (optional)<input name="street" autocomplete="street-address" maxlength="160" placeholder="Street address, apartment or suite"></label>
    <label>ZIP code *<input name="zip" autocomplete="postal-code" inputmode="numeric" required pattern="[0-9]{5}" maxlength="5" title="Five digits"></label>
    <label class="full">Additional Information (optional)<textarea name="comments" rows="2" maxlength="2000" placeholder="Please omit sensitive information and access codes."></textarea></label>
    <label hidden>Leave empty<input name="company" autocomplete="off" tabindex="-1"></label>
    <label class="full agree"><input type="checkbox" required name="consent"> I agree that Cleanbury may contact me about this request. No marketing signup. *</label>
    <div class="full"><a target="_blank" rel="noopener" href="/privacy">Privacy policy</a> · <a target="_blank" rel="noopener" href="/terms">Terms of service</a></div>
    <button class="btn full" type="submit" disabled>Get My Free Estimate ${icon("M4 12h16m-7-7 7 7-7 7")}</button>
  </form>
  <p role="status" id="result" tabindex="-1"></p>
</dialog>
<dialog id="zoom" aria-labelledby="photoTitle"><div class="dialogHead"><h2 id="photoTitle">Compare photos</h2>${close}</div><div class="pair"></div></dialog>`;
}
