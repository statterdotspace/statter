// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
const STEPS = [
  { title: 'Connect a tracker', text: 'Authorize Statter to create issues in your account.' },
  { title: 'Add a target', text: 'Pick the repository or project issues should go to.' },
  { title: 'Create a routing rule', text: 'Choose which incidents get an issue, under Alerting.' },
];

const IntegrationHowItWorks = () => (
  <section aria-labelledby="how-it-works" className="rounded-xl border border-dashed p-4">
    <h2 id="how-it-works" className="text-sm font-semibold">
      How it works
    </h2>
    <ol className="mt-3 grid gap-3 sm:grid-cols-3">
      {STEPS.map((step, index) => (
        <li key={step.title} className="flex gap-3">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium">
            {index + 1}
          </span>
          <div>
            <p className="text-sm font-medium">{step.title}</p>
            <p className="text-xs text-muted-foreground">{step.text}</p>
          </div>
        </li>
      ))}
    </ol>
  </section>
);

export { IntegrationHowItWorks };
