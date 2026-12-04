import { SITE } from '../../config/site';
import { InfoLayout, LegalDocument } from './InfoLayout';
import { SupportAddress } from './SupportAddress';

/** Terms & Conditions for an independently developed, educational traffic-modelling application. */
export function TermsPage() {
  return (
    <InfoLayout
      title="Terms & Conditions"
      description="The terms for using FLUX, an educational and experimental traffic-modelling platform: accounts, acceptable use, your data, model limitations and liability."
      kicker="Legal · Terms"
      heading="Terms & Conditions"
      intro={<p>These terms set out how FLUX may be used. They are meant to be clear rather than intimidating; please read them, particularly the sections on model limitations and liability.</p>}
    >
      <LegalDocument updated={SITE.policyEffectiveDate} sections={[
        {
          id: 'acceptance', title: 'Acceptance and scope', content: <>
            <p>These terms apply to the FLUX website at <a href={SITE.url}>{SITE.url.replace('https://', '')}</a>, including Studio, the personal workspace and the account pages. By using FLUX you agree to them. If you do not agree, please do not use FLUX.</p>
            <p>FLUX is an independent, non-commercial educational project maintained by its developer (GitHub: <a href={SITE.repositoryUrl}>ShubhJain09</a>). It is not a registered company. “FLUX”, “we” and “us” refer to that maintainer.</p>
            <p>The <a href="/privacy">Privacy Policy</a> explains how information is handled.</p>
          </>,
        },
        {
          id: 'nature', title: 'What FLUX is, and is not', content: <>
            <ul>
              <li><strong>FLUX is an educational and experimental traffic-modelling platform.</strong> It turns conservation of traffic at junctions into linear equations, solves for unknown road flows, classifies the result and verifies it by substitution.</li>
              <li><strong>Traffic values may be synthetic or user-entered.</strong> The demonstration readings are synthetic. Values you type are only as accurate as what you enter.</li>
              <li><strong>Real maps do not mean live traffic.</strong> Street geometry and buildings come from OpenStreetMap. Showing a real place does not mean any traffic measurement is live, observed or current.</li>
              <li><strong>Results depend on your inputs.</strong> Outputs depend on the data you supply and on the model’s mathematical assumptions: steady-state conservation, directed roads and non-negative flows.</li>
              <li><strong>FLUX is not a certified system.</strong> It is not a traffic-control, emergency-response or navigation system.</li>
            </ul>
            <p><strong>Do not use FLUX results as the sole basis for real-world safety-critical decisions.</strong></p>
          </>,
        },
        {
          id: 'accounts', title: 'Eligibility and accounts', content: <>
            <p>You must be at least 13, or the minimum age required to use online services where you live, to create an account.</p>
            <ul>
              <li>Keep your sign-in details secure.</li>
              <li>You are responsible for activity under your account.</li>
              <li>Provide accurate account information.</li>
              <li>Tell us promptly if you believe your account has been misused.</li>
            </ul>
            <p>The homepage, Help Center and legal pages are public. Studio, the workspace and the profile page require an account.</p>
          </>,
        },
        {
          id: 'use', title: 'Permitted and prohibited use', content: <>
            <p>You may use FLUX to learn about, build, analyse and save traffic networks, and to share what you learn.</p>
            <p>Please do not:</p>
            <ul>
              <li>attempt to access other users’ data, bypass security rules or escalate privileges;</li>
              <li>disrupt, overload or probe the service beyond responsible, coordinated security research (see <a href="/contact">Contact &amp; Support</a> for reporting vulnerabilities);</li>
              <li>upload unlawful content, personal information about others, or material you have no right to use;</li>
              <li>misrepresent FLUX results as live, official or certified traffic data;</li>
              <li>use automated means to create accounts or scrape the service.</li>
            </ul>
          </>,
        },
        {
          id: 'content', title: 'Your traffic network data', content: <>
            <p>Networks you create or import remain yours. By saving them to your workspace you allow FLUX to store and process them in order to provide the service to you.</p>
            <ul>
              <li>Saved projects are private to your account, though administrators can access them to operate the service.</li>
              <li>You can delete them at any time from My Workspace.</li>
              <li>Keep your own copies of anything important: Studio can export networks as JSON. FLUX does not guarantee data will never be lost.</li>
            </ul>
          </>,
        },
        {
          id: 'ip', title: 'Intellectual property and source code', content: <>
            <p>The FLUX name, the Horizon symbol and wordmark, the website design and the original content belong to the FLUX maintainer.</p>
            <p>The source code is published publicly at <a href={SITE.repositoryUrl}>github.com/ShubhJain09/FLUX</a>. The repository does not currently include an open-source licence. You may view it on GitHub under GitHub’s terms, but no further licence to copy, modify or redistribute it is granted unless a licence is added to the repository.</p>
          </>,
        },
        {
          id: 'third-party', title: 'Third-party services and open-source components', content: <>
            <p>FLUX relies on third-party services:</p>
            <ul>
              <li>Google Firebase: Authentication, Cloud Firestore and Hosting;</li>
              <li>Google sign-in;</li>
              <li>OpenFreeMap map tiles, using OpenStreetMap data (© OpenStreetMap contributors, ODbL).</li>
            </ul>
            <p>FLUX also uses open-source components, including React, MapLibre GL JS, deck.gl, luma.gl and the Firebase JavaScript SDK, plus fonts under the SIL Open Font License. Their licence texts are listed in the repository’s <a href={`${SITE.repositoryUrl}/tree/main/public/licenses`}>public/licenses</a> folder and served with the website (for example <a href="/licenses/maplibre-gl-BSD-3-Clause.txt">MapLibre GL JS</a>).</p>
            <p>Your use of those services is also subject to their own terms.</p>
          </>,
        },
        {
          id: 'availability', title: 'Availability and service limitations', content: <>
            <p>FLUX is provided as an educational project, on a best-effort basis, using free-tier hosting. It may be slow, unavailable, rate-limited by hosting quotas, changed or discontinued at any time.</p>
            <p>The 3D map needs a device with hardware WebGL and access to the map tile service; otherwise Studio uses its schematic view.</p>
          </>,
        },
        {
          id: 'termination', title: 'Suspension and termination', content: <>
            <ul>
              <li>We may suspend workspace access or remove accounts that breach these terms or put the service or other users at risk.</li>
              <li>Suspension blocks access to saved projects.</li>
              <li>You may stop using FLUX at any time, and ask for your account and data to be deleted through the contact below.</li>
            </ul>
          </>,
        },
        {
          id: 'model', title: 'Mathematical model limitations', content: <>
            <p>FLUX solves a linear system built from your network and readings:</p>
            <ul>
              <li><strong>Multiple solutions:</strong> FLUX shows the relations that hold and leaves unknown roads unresolved rather than guessing them.</li>
              <li><strong>No solution:</strong> FLUX shows the contradiction rather than a value.</li>
              <li><strong>Physically infeasible:</strong> a mathematically unique result can still be impossible, for example a negative flow, and FLUX reports it as such.</li>
            </ul>
            <p>These checks follow the model’s assumptions. They do not establish that the inputs, the network or the result reflect real-world traffic.</p>
          </>,
        },
        {
          id: 'warranty', title: 'Warranty and liability', content: <>
            <p>To the extent permitted by applicable law:</p>
            <ul>
              <li>FLUX is provided “as is” and “as available”, without warranties of any kind, including fitness for a particular purpose, accuracy or uninterrupted availability;</li>
              <li>the FLUX maintainer is not liable for indirect or consequential losses, lost data, or decisions made on the basis of FLUX results.</li>
            </ul>
            <p>Nothing in these terms limits liability that cannot be limited by law, or rights you have as a consumer that cannot be excluded.</p>
          </>,
        },
        {
          id: 'changes', title: 'Changes to these terms', content: <>
            <p>We may update these terms as FLUX changes. The effective date above will be revised, and significant changes will be noted on this page. Continuing to use FLUX after an update means you accept the revised terms.</p>
          </>,
        },
        {
          id: 'contact', title: 'Contact', content: <>
            <p>Questions about these terms: <SupportAddress topic="general" subject="Question about the Terms" />. See also <a href="/contact">Contact &amp; Support</a>.</p>
          </>,
        },
      ]} />
    </InfoLayout>
  );
}
