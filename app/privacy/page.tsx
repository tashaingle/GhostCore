import Link from "next/link";
import {CookieChoiceButton} from "@/components/analytics";

const UPDATED = "11 October 2026";

export const metadata = {
  title: "Privacy Policy · Metric Mage",
  description: "How Metric Mage collects, uses, and protects data.",
};

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-zinc-50">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-5">
          <Link href="/" className="font-semibold tracking-tight">
            Metric Mage
          </Link>
          <div className="flex gap-3 text-sm">
            <Link className="text-zinc-600 hover:text-zinc-900" href="/terms">
              Terms
            </Link>
            <Link className="text-zinc-600 hover:text-zinc-900" href="/login">
              Sign in
            </Link>
          </div>
        </div>
      </header>

      <article className="prose prose-zinc mx-auto max-w-3xl px-6 py-12 prose-headings:scroll-mt-20">
        <p className="text-sm font-semibold uppercase tracking-wide text-violet-700">Legal</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-zinc-950">Privacy Policy</h1>
        <p className="text-zinc-600">Last updated: {UPDATED}</p>

        <p>
          This Privacy Policy describes how <strong>Metric Mage</strong> (“Metric Mage”, “we”, “us”)
          collects, uses, stores, and shares information when you use our website and application at{" "}
          <strong>www.metricmage.co.uk</strong> (the “Service”).
        </p>

        <h2>1. Who we are</h2>
        <p>
          Metric Mage is a multi-tenant operations and integrations platform. Organisation owners
          and members connect third-party business tools so activity can be normalised into an
          organisation-scoped timeline, insights, and workflows.
        </p>
        <p>
          Metric Mage is run by Natasha Card, a sole trader based in the United Kingdom, who is
          responsible for the personal data described in this policy (the data controller).
        </p>
        <p>
          Contact for privacy requests:{" "}
          <a href="mailto:support@metricmage.co.uk">support@metricmage.co.uk</a>.
        </p>

        <h2>2. Information we collect</h2>
        <h3>2.1 Account information</h3>
        <ul>
          <li>Email address and authentication identifiers (via Supabase Auth)</li>
          <li>Optional profile name and avatar</li>
          <li>Organisation name, membership role, and invitation records</li>
        </ul>

        <h3>2.2 Integration and provider data</h3>
        <p>
          When an organisation administrator connects a provider (for example Meta, Google,
          Microsoft, Mailchimp, Stripe, Shopify, GitHub, Slack, Notion), we receive only what that
          provider returns under the scopes the admin approved. Depending on the connector, that may
          include:
        </p>
        <ul>
          <li>Account or Page identifiers and display names</li>
          <li>
            Aggregate performance metrics (for example followers, reach, impressions, video views,
            spend, orders)
          </li>
          <li>Operational events translated into our universal event model</li>
          <li>Encrypted OAuth access and refresh tokens used only to sync on your behalf</li>
        </ul>
        <p>
          Social connectors are <strong>read-only</strong>. We do not post, message, boost ads, or
          download private message bodies through organic social integrations.
        </p>

        <h3>2.3 Technical data</h3>
        <ul>
          <li>Session cookies required for authentication and workspace selection</li>
          <li>Server logs needed to operate and secure the Service</li>
          <li>Background job run metadata for reliability</li>
          <li>
            Google Analytics on our public pages (home, sign-in, sign-up and policy pages) only, and
            only if you click Allow on the cookie banner. It measures visits to those pages; it is
            never used inside the app. <CookieChoiceButton />.
          </li>
          <li>
            Visits to our home and policy pages are also counted with Vercel Web Analytics, which uses no cookies and
            does not identify you: it records the page visited, the site you came from, and broad details such as
            country, browser and device type. It is never used inside the app or on the sign-in pages.
          </li>
        </ul>

        <h2>3. How we use information</h2>
        <ul>
          <li>Provide authentication, multi-organisation workspaces, and role-based access</li>
          <li>Import, normalise, and display provider activity for the connecting organisation</li>
          <li>Generate deterministic insights, correlations, notifications, and workflows</li>
          <li>Maintain security, prevent abuse, and debug failures</li>
          <li>Comply with legal obligations</li>
        </ul>
        <p>We do not sell personal data.</p>

        <h2>4. Legal bases (where applicable)</h2>
        <p>
          Where GDPR or similar laws apply, we process data to perform our contract with you, with
          your consent (for example when connecting a provider), and for legitimate interests such
          as securing and improving the Service.
        </p>

        <h2>5. Sharing</h2>
        <p>We share data only as needed to run the Service:</p>
        <ul>
          <li>
            <strong>Infrastructure processors</strong> such as hosting (for example Vercel) and
            database/auth (Supabase)
          </li>
          <li>
            <strong>Connected providers</strong> you choose to authorise (Meta, Google, Microsoft,
            etc.), only via their OAuth/API flows
          </li>
          <li>Authorities if required by law</li>
        </ul>
        <p>
          Organisation data is isolated by tenant policies. Other organisations cannot access your
          workspace data through normal application flows.
        </p>

        <h2>6. Retention</h2>
        <ul>
          <li>Account and organisation data: while the account/organisation is active</li>
          <li>
            Integration tokens: until the admin disconnects the integration or the token expires
          </li>
          <li>
            Imported events and insights: retained for the organisation until deleted by an
            authorised process or account closure
          </li>
        </ul>

        <h2>7. Security</h2>
        <ul>
          <li>TLS in transit for production traffic</li>
          <li>Provider tokens encrypted at rest with server-side keys</li>
          <li>Organisation-scoped access control and database row-level security</li>
          <li>
            Least-privilege, read-only access wherever a provider offers it. Some providers (for
            example Mailchimp) only offer access to the whole account; Metric Mage only ever reads
            from them.
          </li>
        </ul>

        <h2>8. Your rights</h2>
        <p>
          Depending on your location, you may have rights to access, correct, delete, or export
          personal data, or to withdraw consent for a connected provider by disconnecting it in
          Connections (and optionally revoking access in the provider’s security settings). See{" "}
          <Link href="/data-deletion">how to delete your data</Link>.
        </p>

        <h2>9. What we read from each tool</h2>
        <p>
          Every connection is chosen by someone in your organisation, and its data is only shown to
          that organisation. Metric Mage never posts, sends messages, or changes anything in these
          tools.
        </p>
        <ul>
          <li>
            <strong>Facebook Pages (and Instagram professional accounts, where connected):</strong>{" "}
            the names of the Pages you choose, and daily totals such as followers, reach, post views
            and engagement. We do not read private messages or individual people&apos;s details.
            Meta permissions: pages_show_list, pages_read_engagement, read_insights and
            business_management.
          </li>
          <li>
            <strong>Meta Ads:</strong> the names of your ad accounts and campaigns, and daily
            results such as spend, impressions, clicks and the purchases Meta attributes to your
            ads. We never create, edit or pause ads. Meta permissions: ads_read and
            business_management.
          </li>
          <li>
            <strong>Microsoft Outlook:</strong> the sender, recipients, subject line and date of
            emails, to show new enquiries. We never read the message itself, its preview or its
            attachments. Microsoft permissions: Mail.ReadBasic, User.Read (your name and email
            address, to label the connection) and offline_access (to keep syncing).
          </li>
          <li>
            <strong>Gmail:</strong> the sender, recipients, subject line and date of emails. We
            never read the message itself or its attachments.
          </li>
          <li>
            <strong>LinkedIn:</strong> the names of your ad accounts and Company Pages, campaign
            results such as spend, impressions and clicks, and Company Page follower and post
            performance.
          </li>
        </ul>
        <p>
          Metric Mage&apos;s use of information received from Google APIs adheres to the{" "}
          <a href="https://developers.google.com/terms/api-services-user-data-policy">
            Google API Services User Data Policy
          </a>
          , including the Limited Use requirements. We do not use data from any connected tool for
          advertising, sell it, or use it to train AI models, and people at Metric Mage only look at
          it when you ask us to for support, or where needed for security or the law.
        </p>
        <p>
          You can disconnect any tool at any time in <strong>Connections</strong>, which deletes our
          stored access straight away. You can also remove Metric Mage in the tool&apos;s own
          settings, such as Facebook&apos;s Business Integrations, your Microsoft account&apos;s app
          permissions, or your Google Account&apos;s third-party connections.
        </p>

        <h2>10. Children</h2>
        <p>
          The Service is not directed to children under 16, and we do not knowingly collect their
          data.
        </p>

        <h2>11. Changes</h2>
        <p>
          We may update this policy. The “Last updated” date will change when we do. Continued use
          of the Service after changes means you accept the updated policy.
        </p>

        <h2>12. Contact</h2>
        <p>
          Privacy questions or requests:{" "}
          <a href="mailto:support@metricmage.co.uk">support@metricmage.co.uk</a>.
        </p>

        <p className="not-prose mt-10">
          <Link className="button button-secondary" href="/terms">
            Terms of Service
          </Link>
        </p>
      </article>
    </main>
  );
}
