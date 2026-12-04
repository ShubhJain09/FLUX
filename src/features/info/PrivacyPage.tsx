import { SITE } from '../../config/site';
import { InfoLayout, LegalDocument } from './InfoLayout';
import { SupportAddress } from './SupportAddress';
import styles from './InfoLayout.module.css';

/**
 * Privacy Policy. Every statement here is grounded in the implementation: Firebase Authentication,
 * the Firestore collections in firestore.rules (users, users/{uid}/projects, roles, activity), the two
 * localStorage keys used by Studio, and the external services the app contacts. Keep it in sync.
 */
export function PrivacyPage() {
  return (
    <InfoLayout
      title="Privacy Policy"
      description="How FLUX handles account, workspace and technical information, which services process it, and how to ask for changes or deletion."
      kicker="Legal · Privacy"
      heading="Privacy Policy"
      intro={<p>This policy explains what information FLUX handles when you use the website and Studio, why, who processes it on our behalf, and the choices you have. It is written to describe what the application actually does today.</p>}
    >
      <LegalDocument updated={SITE.policyEffectiveDate} sections={[
        {
          id: 'who', title: 'Who operates FLUX', content: <>
            <p>FLUX is an independent, non-commercial educational project created for the PS-08 City Traffic Flow Solver challenge and maintained by its developer (GitHub: <a href={SITE.repositoryUrl}>ShubhJain09</a>). FLUX is not a registered company. In this policy, “FLUX”, “we” and “us” refer to that maintainer.</p>
            <p>The website is <a href={SITE.url}>{SITE.url.replace('https://', '')}</a>. The homepage, Help Center, Contact page and these legal pages can be used without an account. Studio, the personal workspace and the profile page require an account.</p>
          </>,
        },
        {
          id: 'collect', title: 'Information we collect', content: <>
            <h3>When you create an account or sign in</h3>
            <ul>
              <li><strong>Email and password.</strong> Your email address and password are handled by Firebase Authentication. FLUX never receives or stores your password in readable form; Firebase stores it in hashed form.</li>
              <li><strong>Name.</strong> The display name you enter (optional at sign-up) or the name provided by Google.</li>
              <li><strong>Account metadata.</strong> Your sign-in methods, whether your email address is verified, and when the account was created and last signed in, as recorded by Firebase Authentication.</li>
            </ul>
            <h3>When you use “Continue with Google”</h3>
            <p>Google shares your name, email address, profile photo address and a Google account identifier with Firebase Authentication. FLUX requests only basic profile and email information. It does not request access to Gmail, contacts, files or any other Google data.</p>
            <h3>Your profile</h3>
            <p>On first sign-in FLUX creates a profile record containing your display name, email address, profile photo address (if any), your Studio preferences (map quality and default view), an access status set by administrators (active or suspended), and the times the record was created and last updated.</p>
            <h3>Saved traffic networks</h3>
            <p>When you save a network to your workspace, FLUX stores the project name and the network itself: junctions, directed roads, boundary flows, measurements and sensor states, labels, layout and any street geometry, together with a summary (junction, road and sensor counts and the solver’s classification), a revision number and timestamps.</p>
            <p>Traffic values in FLUX are synthetic or entered by you. Please do not enter personal information into network names or labels.</p>
            <h3>Activity records</h3>
            <p>FLUX records a small number of events (signing up, signing in, and creating, saving or deleting a project) with your account identifier and the time. Administrators use these records to operate the service.</p>
            <h3>Technical information processed by service providers</h3>
            <p>When your browser requests pages, sign-in services or map tiles, the providers in section 5 receive standard technical information such as your IP address, browser and device details and the requested address, and may keep logs under their own policies. FLUX does not run its own analytics, advertising or tracking scripts.</p>
          </>,
        },
        {
          id: 'use', title: 'How we use information', content: <>
            <ul>
              <li>To create and secure your account and keep you signed in.</li>
              <li>To save, open, rename, duplicate and delete your traffic networks.</li>
              <li>To apply your Studio preferences.</li>
              <li>To operate the service, including administrator review of profiles and activity and suspension of access where necessary.</li>
              <li>To respond when you contact us.</li>
            </ul>
            <p>We do not sell personal information, use it for advertising, or build marketing profiles.</p>
          </>,
        },
        {
          id: 'storage', title: 'Authentication and browser storage', content: <>
            <p>FLUX stores the following in your browser. It does not set its own cookies.</p>
            <table>
              <thead><tr><th>Item</th><th>Purpose</th><th>Kept until</th></tr></thead>
              <tbody>
                <tr><td>Firebase Authentication session (IndexedDB or local storage)</td><td>Keeps you signed in across visits</td><td>You sign out or clear site data</td></tr>
                <tr><td><code>flux.studio.document.v1</code> (local storage)</td><td>Autosaves the network you last edited in Studio in this browser</td><td>You clear site data</td></tr>
                <tr><td><code>flux.studio.quality</code> (local storage)</td><td>Remembers your map quality preference</td><td>You clear site data</td></tr>
              </tbody>
            </table>
            <p>Pages that show the account menu load the Firebase SDK to check whether you are signed in. Google’s sign-in pages, which open in a pop-up or redirect, may use their own cookies under Google’s policies.</p>
          </>,
        },
        {
          id: 'providers', title: 'Service providers and third-party services', content: <>
            <ul>
              <li><strong>Google Firebase</strong> provides Authentication (accounts and sign-in), Cloud Firestore (profiles, projects, roles and activity) and Hosting (serving the website). See <a href="https://firebase.google.com/support/privacy">Privacy and Security in Firebase</a>.</li>
              <li><strong>Google sign-in</strong> is used if you choose “Continue with Google”. Google’s Privacy Policy applies to your Google account.</li>
              <li><strong>OpenFreeMap</strong> serves the map tiles for the 3D map. Your browser requests tiles from <code>tiles.openfreemap.org</code>, which receives your IP address and browser details.</li>
              <li><strong>Google user content</strong> serves your Google profile photo, which is loaded directly by your browser when shown in the account menu.</li>
              <li><strong>GitHub</strong> hosts the public source code. If you open an issue there, it is public and GitHub’s terms apply.</li>
            </ul>
            <p>Map geography comes from OpenStreetMap. It contains no information about you.</p>
          </>,
        },
        {
          id: 'sharing', title: 'How information is shared', content: <>
            <p>We share information only with the service providers above, which process it to run FLUX.</p>
            <p>Your saved projects are private to your account. FLUX administrators can see profile information, project counts and activity records, and can read projects in order to operate the service.</p>
            <p>We may disclose information if required by law.</p>
          </>,
        },
        {
          id: 'international', title: 'Where information is processed', content: <>
            <p>FLUX’s Cloud Firestore database is located in Google Cloud region <code>asia-south1</code> (Mumbai, India). Firebase Authentication and Hosting are Google services that may process information in other countries, as described in Firebase’s privacy documentation.</p>
          </>,
        },
        {
          id: 'retention', title: 'Retention and deletion', content: <>
            <p>FLUX does not currently run automated retention or deletion schedules. Information is kept until it is deleted:</p>
            <ul>
              <li><strong>Saved projects:</strong> until you delete them in My Workspace. Deletion removes the project from the database.</li>
              <li><strong>Profile, activity records and your Firebase account:</strong> until removed by the maintainer at your request. There is no self-service account deletion yet.</li>
              <li><strong>Browser storage:</strong> until you sign out or clear this site’s data in your browser.</li>
              <li><strong>Provider logs:</strong> retained under each provider’s own policies.</li>
            </ul>
            <p>To request deletion of your account and associated data, use the privacy and account-data contact in section 12. We handle such requests manually.</p>
          </>,
        },
        {
          id: 'security', title: 'Account security', content: <>
            <p>Sign-in and password handling are provided by Firebase Authentication. Firestore Security Rules restrict access:</p>
            <ul>
              <li>only you can read and change your projects;</li>
              <li>you cannot change your own access status or grant yourself administrator rights;</li>
              <li>a suspended account cannot access saved projects;</li>
              <li>the website is served over HTTPS.</li>
            </ul>
            <p>No online service can guarantee complete security. Please use a strong, unique password, keep your Google account secure, and tell us promptly if you suspect misuse.</p>
          </>,
        },
        {
          id: 'choices', title: 'Your choices and rights', content: <>
            <ul>
              <li>You can use the homepage, Help Center and legal pages without an account.</li>
              <li>You can edit your display name and preferences on your profile, and delete your projects at any time.</li>
              <li>You can sign out, and clear this site’s data in your browser.</li>
              <li>You can ask us for a copy of, correction to, or deletion of the information associated with your account, or object to its use.</li>
            </ul>
            <p>Depending on where you live, you may have additional rights under local law. We will respond to requests in good faith.</p>
            <p>This policy has not been reviewed by a lawyer. FLUX does not claim certification or compliance with any particular data-protection framework.</p>
          </>,
        },
        {
          id: 'children', title: 'Children', content: <>
            <p>FLUX is not directed at children. Please do not create an account if you are under 13, or under the minimum age required to consent to online services where you live.</p>
          </>,
        },
        {
          id: 'contact', title: 'Changes and contact', content: <>
            <p>We will update this page when FLUX’s handling of information changes, and revise the effective date above. Significant changes will be noted on this page.</p>
            <p>For privacy questions or account-data requests, contact: <SupportAddress topic="privacy" subject="Privacy or account-data request" />.</p>
          </>,
        },
      ]} />
      <div className={styles.callout}>
        <p>Related: <a href="/terms">Terms &amp; Conditions</a> · <a href="/help">Help Center</a> · <a href="/contact">Contact &amp; Support</a></p>
      </div>
    </InfoLayout>
  );
}
