import { keys, visible, type Site } from "./model.ts";
import projects from "./projects.json" with { type: "json" };
import codes from "./zips.json" with { type: "json" };

const paths = {
  call: "M5 3h4l2 5-3 2a15 15 0 0 0 6 6l2-3 5 2v4a2 2 0 0 1-2 2A18 18 0 0 1 3 5a2 2 0 0 1 2-2Z",
  text: "M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6 4V6a2 2 0 0 1 2-2ZM8 9h8M8 13h5",
  estimate: "M6 3h12v18H6zM10 8h4m-4 4h4m-4 4h2",
};
export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      aria-hidden="true"
      stroke="currentColor"
      strokeWidth="1.8"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function Mobile({ service }: { service?: string }) {
  return (
    <div className="mobilebar">
      <a className="btn outline" href="tel:+18608543909">
        <Icon name="call" />
        <span>
          Call<span className="long"> Now</span>
        </span>
      </a>
      <a className="btn outline" href="sms:+18608543909">
        <Icon name="text" />
        <span>
          Text<span className="long"> Us</span>
        </span>
      </a>
      <button className="btn quote" data-service={service}>
        <Icon name="estimate" />
        <span>
          <span className="long">Get an </span>Estimate
        </span>
      </button>
    </div>
  );
}
export function Coverage({ home }: { home: boolean }) {
  const Heading = home ? "h2" : "h1";
  return (
    <section id="areas" className={home ? "territory" : "territory expanded"}>
      <div className="wrap territory-grid">
        <div>
          <div className="eyebrow">Our service areas</div>
          <Heading>
            Proudly Serving Connecticut, Massachusetts &amp; Rhode Island
          </Heading>
          <p>
            Professional air duct, dryer vent and chimney cleaning for
            homeowners across Connecticut, Massachusetts and Rhode Island.
          </p>
          <strong className="travel">Every ZIP Code. No Travel Fees.</strong>
          {home ? (
            <a className="area-link" href="service-areas.html">
              Check your service area
            </a>
          ) : (
            <p>
              Based in Glastonbury, we serve communities from Hartford to Boston
              and Providence, including every ZIP code in all three states.
            </p>
          )}
        </div>
        <img
          width="680"
          height="435"
          src="/assets/coverage.svg"
          alt="Complete coverage of Connecticut, Massachusetts and Rhode Island, including Cape Cod and the islands."
        />
      </div>
      {!home && (
        <div className="wrap">
          <div className="zip-card">
            <div>
              <h2>Check Your Service Area</h2>
              <p>
                <a href="tel:+18608543909">Call</a> or{" "}
                <a href="sms:+18608543909">text (860) 854-3909</a> to check
                scheduling availability.
              </p>
            </div>
            <form
              id="coverage-form"
              data-zips={Object.values(codes).flat().join(",")}
            >
              <label>
                Enter your ZIP code
                <input
                  type="text"
                  autoComplete="postal-code"
                  required
                  inputMode="numeric"
                  pattern="[0-9]{5}"
                  maxLength={5}
                  placeholder="06033"
                />
              </label>
              <button className="btn">Check Availability</button>
              <div role="status" />
              <button hidden type="button" className="btn quote">
                Get a Free Estimate
              </button>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
export const travelFAQ = {
  question: "Do you charge travel fees?",
  answer:
    "No. Cleanbury serves every ZIP code in Connecticut, Massachusetts and Rhode Island without travel fees or mileage surcharges. Service pricing depends on the scope of work, and any additional charges must be approved before work begins.",
};

export function DuctBenefits({
  name,
  photos,
}: {
  name: string;
  photos: boolean;
}) {
  return (
    <section className="benefits soft">
      <div className="wrap split">
        <div>
          <div className="eyebrow">What to expect</div>
          <h2>Professional Air Duct Cleaning</h2>
          <p>
            We provide before and after photos and remove accumulated dust and
            debris from accessible ductwork. Cleaning can help improve airflow
            where buildup restricts it.
          </p>
          {photos && (
            <a className="area-link" href="#projects">
              See Before &amp; After Photos
            </a>
          )}
        </div>
        <div className="benefit-list">
          <h3>Upfront Pricing — No Hidden Charges</h3>
          <ul>
            <li>All supply and return vents, with no fixed vent limit</li>
            <li>Accessible supply and return ductwork</li>
            <li>Free visual HVAC inspection without disassembly</li>
            <li>No travel fees</li>
            <li>No additional work or charges without your approval</li>
          </ul>
          <button className="btn quote" data-service={name}>
            Get a Free Estimate
          </button>
        </div>
      </div>
    </section>
  );
}

export function gallery(site: Site, slug: string, online: boolean) {
  const records: Site = online ? projects : site;
  const pairs = keys(records, "Projects").filter((key) => {
    const row = records[key],
      service = site["Services/" + row.service];
    return (
      Object.hasOwn(projects, key) &&
      visible(row) &&
      service &&
      visible(service) &&
      (slug === "index" ? row.featured === "yes" : service.page === slug)
    );
  });
  if (!pairs.length) return null;
  return (
    <section key="projects" id="projects">
      <div className="wrap">
        <div className="section-head">
          <div>
            <div className="eyebrow">Cleanbury projects</div>
            <h2>Before &amp; After</h2>
          </div>
          <p>
            See inside the same duct at each stage. Select a photo for a closer
            look.
          </p>
        </div>
        <div className="pairs">
          {pairs.map((key) => {
            const row = records[key],
              id = key.split("/")[1],
              landscape = ["main-2", "return-2"].includes(id);
            return (
              <article key={key}>
                <h3>{row.name}</h3>
                <div className="pair">
                  {["before", "after"].map((phase) => {
                    const url = "/assets/project-" + id + "-" + phase + "-";
                    const label =
                      phase === "after"
                        ? "After"
                        : id === "main-1"
                          ? "During cleaning"
                          : "Before";
                    return (
                      <a key={phase} href={url + "960.webp"} data-phase={label}>
                        <img
                          alt={row[phase + "Alt"]}
                          loading="lazy"
                          decoding="async"
                          width={landscape ? 720 : 540}
                          height={landscape ? 540 : 720}
                          src={url + "360.webp"}
                          srcSet={
                            url +
                            "360.webp 360w, " +
                            url +
                            "720.webp 720w, " +
                            url +
                            "960.webp 960w"
                          }
                          sizes="(max-width: 800px) 45vw, (max-width: 1200px) 22vw, 268px"
                        />
                        <span>{label}</span>
                      </a>
                    );
                  })}
                </div>
                {row.description && <p>{row.description}</p>}
              </article>
            );
          })}
        </div>
        {online && (
          <dialog aria-label="Project photos" id="viewer">
            <div>
              <button type="button" aria-label="Close photo">
                Close ×
              </button>
            </div>
            <img alt="" />
            <p aria-live="polite" />
            <div>
              <button type="button">Previous</button>
              <button type="button">Next</button>
            </div>
          </dialog>
        )}
      </div>
    </section>
  );
}
