/**
 * Help Center content. Every statement here describes behaviour that exists in the current build
 * (Studio, account pages and solver); update the article when the feature changes.
 */

export type HelpCategoryId =
  | 'getting-started' | 'using-studio' | 'mathematics' | 'discover-blackout' | 'account' | 'troubleshooting';

export interface HelpCategory {
  id: HelpCategoryId;
  title: string;
  summary: string;
}

export interface HelpArticle {
  /** Stable in-page anchor. */
  id: string;
  category: HelpCategoryId;
  title: string;
  summary: string;
  /** Plain paragraphs, shown in order. */
  body: readonly string[];
  /** Optional numbered steps, shown after the paragraphs. */
  steps?: readonly string[];
  /** Ids of 1–3 other articles. */
  related: readonly string[];
}

export interface HelpQuestion {
  id: string;
  question: string;
  answer: readonly string[];
  /** Optional article to read next. */
  related?: string;
}

export const HELP_CATEGORIES: readonly HelpCategory[] = [
  { id: 'getting-started', title: 'Getting started', summary: 'What FLUX is, and how to get into Studio.' },
  { id: 'using-studio', title: 'Using Studio', summary: 'Build a network, enter readings and read the result.' },
  { id: 'mathematics', title: 'Understanding the mathematics', summary: 'Conservation, solution types and verification.' },
  { id: 'discover-blackout', title: 'Discover and Blackout', summary: 'Where to measure, and what a failed sensor costs.' },
  { id: 'account', title: 'Account and workspace', summary: 'Sign-in, saved projects and your profile.' },
  { id: 'troubleshooting', title: 'Troubleshooting', summary: 'Errors, the map fallback and browser support.' },
];

export const HELP_ARTICLES: readonly HelpArticle[] = [
  // Getting started
  {
    id: 'what-is-flux', category: 'getting-started', title: 'What is FLUX?',
    summary: 'A workspace for working out which road flows a set of measurements actually determines.',
    body: [
      'FLUX models a road network as junctions joined by directed roads. At every junction, traffic in must equal traffic out, which gives one linear equation per junction. FLUX solves that system from the readings you enter.',
      'The result says which roads are determined exactly, which remain open, and whether the readings contradict each other or would need a negative flow. FLUX also suggests where another sensor would help (Discover) and shows what is lost when a sensor fails (Blackout).',
      'Traffic values in FLUX are synthetic or entered by you. Street geography comes from OpenStreetMap. FLUX does not show live or observed traffic, and it is not a navigation or traffic-control system.',
    ],
    related: ['conservation-of-flow', 'opening-studio', 'choosing-a-demonstration-network'],
  },
  {
    id: 'creating-an-account', category: 'getting-started', title: 'Creating an account',
    summary: 'Studio needs a FLUX account. Sign up with email and password, or with Google.',
    body: [
      'Go to Create account (/signup). Enter your name, email and a password of at least 8 characters, or choose Continue with Google.',
      'After an email sign-up FLUX sends a verification link. You can keep working while you wait; verification does not unlock anything you need right now. You can resend the link from your profile.',
      'FLUX stores your profile (name, email, picture link and preferences), your saved networks and a log of account events such as sign-ins and saves. Google sign-in shares only your basic profile and email.',
    ],
    related: ['google-sign-in', 'opening-studio', 'editing-profile-information'],
  },
  {
    id: 'opening-studio', category: 'getting-started', title: 'Opening Studio',
    summary: 'Open Studio from the header, or go to /studio. Signed-out visitors are asked to sign in first.',
    body: [
      'Select Open Studio in the site header, or go to /studio. If you are not signed in, FLUX sends you to the sign-in page and returns you to Studio afterwards.',
      'Studio opens with the network last edited in this browser. On first use it opens the “Exactly one solution” demonstration.',
      'Studio has four modes along the top bar: 01 Model, 02 Solve, 03 Discover and 04 Blackout. Press 1 to 4 to switch between them.',
    ],
    related: ['creating-an-account', 'choosing-a-demonstration-network', 'authentication-errors'],
  },
  {
    id: 'choosing-a-demonstration-network', category: 'getting-started', title: 'Choosing a demonstration network',
    summary: 'The scenario menu in the Studio top bar loads one of six prepared networks.',
    body: [
      'Use the scenario menu in the Studio top bar. “Exactly one solution”, “Multiple solutions”, “No solution” and “Physically infeasible” are variations of one small Bengaluru corridor, each showing a different outcome. “Harbourside (fictional)” is a 17-junction teaching network with fictional streets, shown as a schematic only. “Blank network” starts from nothing.',
      'Choosing a scenario replaces the current network straight away, without asking. If you want to keep your own network, export it or save it to your workspace first.',
    ],
    related: ['unique-solutions', 'importing-and-exporting-networks', 'saving-projects'],
  },

  // Using Studio
  {
    id: 'creating-junctions', category: 'using-studio', title: 'Creating junctions',
    summary: 'Add junctions from the Model mode editor, or click to place them on the schematic.',
    body: [
      'Switch to 01 Model (key 1). Choose + Add junction in the editor, or pick the Add junction tool and click an empty part of the schematic to place one.',
      'Each junction has inflow and outflow fields for traffic that enters or leaves the network there. Leave them at 0 for an internal junction.',
      'In the schematic you can drag junctions to tidy the drawing. Positions are for display only and never change the calculation.',
    ],
    related: ['adding-and-connecting-roads', 'conservation-of-flow'],
  },
  {
    id: 'adding-and-connecting-roads', category: 'using-studio', title: 'Adding and connecting roads',
    summary: 'Roads are directed. Choose a source and a destination junction.',
    body: [
      'In 01 Model, use the New road form: choose a Source and a Destination junction, then add the road. In the schematic you can also pick the Add road tool, click the source junction, then click the destination.',
      'Every road carries traffic in one direction, from source to destination. Select a road to rename it, reverse its direction or delete it.',
    ],
    related: ['creating-junctions', 'entering-measurements', 'physical-infeasibility'],
  },
  {
    id: 'entering-measurements', category: 'using-studio', title: 'Entering measurements',
    summary: 'Type a reading in vehicles per hour on a road, and switch its sensor on or off.',
    body: [
      'Select a road and type a value in the Reading veh/h field. A reading must be a finite number, 0 or more; anything else shows “Enter a finite number, 0 or more.”',
      'An empty field means no reading: the flow is unknown. 0 is a real measurement meaning no traffic, and FLUX treats the two differently.',
      'The sensor switch takes a reading out of the calculation without deleting it, which is useful for comparing results.',
    ],
    related: ['missing-measurements', 'invalid-measurements', 'running-the-solver'],
  },
  {
    id: 'running-the-solver', category: 'using-studio', title: 'Running the solver',
    summary: 'There is no Run button: FLUX re-solves the network after every change.',
    body: [
      'Every edit to a junction, road or reading re-solves the whole network at once, so the result on screen always matches the current inputs.',
      'Open 02 Solve (key 2) to read the result. The ledger in the bottom-left corner gives the classification (for example “Exactly one solution”), how many roads are determined, and whether the flows are physically valid. Roads show green when determined and amber “?” when unresolved.',
    ],
    related: ['inspecting-mathematical-evidence', 'unique-solutions', 'multiple-solutions'],
  },
  {
    id: 'inspecting-mathematical-evidence', category: 'using-studio', title: 'Inspecting mathematical evidence',
    summary: 'The road inspector, the ledger and the verification drawer show how each result was reached.',
    body: [
      'Select a road to open the inspector. It shows the road’s value or “?”, how it was derived, what is known about it (for an open road, the relation that binds it to others), its connected roads and the equations it appears in.',
      'The ledger compares the rank of the unknowns with the rank of the full system. You can filter its rows to focus on particular roads.',
      'Verify by substitution in the top bar opens a drawer that puts the solution back into every original equation.',
    ],
    related: ['verification-by-substitution', 'multiple-solutions', 'inconsistent-systems'],
  },
  {
    id: 'importing-and-exporting-networks', category: 'using-studio', title: 'Importing and exporting networks',
    summary: 'The File menu exports the current network as JSON and imports it again later.',
    body: [
      'Open File in the Studio top bar. Export JSON downloads the current network, including its layout. Import loads a FLUX Studio network file (version 1) and replaces the current network.',
      'If a file can’t be read, Studio says why, for example “This file is not valid JSON.” or “The file has no junctions or roads.”',
      'An imported network is not linked to any cloud project. Use Save to keep it in your workspace. File › Reset reloads the current scenario and discards your edits.',
    ],
    related: ['saving-projects', 'choosing-a-demonstration-network'],
  },

  // Mathematics
  {
    id: 'conservation-of-flow', category: 'mathematics', title: 'Conservation of traffic flow',
    summary: 'At each junction, everything that arrives must leave. That is the only rule FLUX solves.',
    body: [
      'For every junction: inflow from roads plus traffic entering the network there equals outflow on roads plus traffic leaving there. Each road’s flow is one unknown and each junction contributes one equation.',
      'A reading fixes one unknown. FLUX then asks what the remaining equations force. It does not model congestion, timing or driver behaviour.',
    ],
    related: ['unique-solutions', 'multiple-solutions', 'what-is-flux'],
  },
  {
    id: 'unique-solutions', category: 'mathematics', title: 'Unique solutions',
    summary: 'When the readings pin down every road, the network has exactly one solution.',
    body: [
      'If the rank of the unknowns equals the number of unknown roads, only one set of flows satisfies every equation. Studio shows “Exactly one solution” and every road is determined.',
      'In the “Exactly one solution” scenario, 900 veh/h enter, north reads 260 and central reads 340, so south must carry 300. FLUX inferred that value; no sensor measured it.',
    ],
    related: ['multiple-solutions', 'verification-by-substitution', 'physical-infeasibility'],
  },
  {
    id: 'multiple-solutions', category: 'mathematics', title: 'Multiple solutions',
    summary: 'Too few readings leave some flows free. FLUX shows the relation instead of guessing.',
    body: [
      'If the rank of the unknowns is lower than the number of unknown roads, infinitely many flow patterns fit the readings. Some roads may still be determined; the rest show an amber “?”.',
      'FLUX never picks one of those patterns and presents it as traffic. It shows the relation that binds the open roads instead: in the “Multiple solutions” scenario, central and south only satisfy c + s = 640.',
      'Discover suggests where one more reading would help.',
    ],
    related: ['sensor-recommendations', 'missing-measurements', 'understanding-observability'],
  },
  {
    id: 'inconsistent-systems', category: 'mathematics', title: 'Inconsistent systems',
    summary: 'When readings contradict conservation, there is no solution at all.',
    body: [
      'If the full system, including readings and boundary flows, has a higher rank than the unknowns alone, no set of flows satisfies every equation. Studio reports “No solution”.',
      'In the “No solution” scenario, 900 veh/h enter but the exit is set to 950. Check the readings and the junction inflows and outflows for a typing mistake or a faulty sensor.',
    ],
    related: ['conservation-of-flow', 'invalid-measurements', 'inspecting-mathematical-evidence'],
  },
  {
    id: 'physical-infeasibility', category: 'mathematics', title: 'Physical infeasibility',
    summary: 'A system can be solvable on paper yet need a negative flow on a one-way road.',
    body: [
      'Roads are directed, so a real flow can’t be negative. Studio judges the algebra and the physics separately: a system can have exactly one solution and still be physically infeasible.',
      'In the “Physically infeasible” scenario, north 260 and central 700 force south to −60 veh/h. The ledger’s physically valid line flags this. Check the readings or the road direction.',
    ],
    related: ['unique-solutions', 'adding-and-connecting-roads', 'verification-by-substitution'],
  },
  {
    id: 'verification-by-substitution', category: 'mathematics', title: 'Verification by substitution',
    summary: 'Every result can be checked by putting it back into the original equations.',
    body: [
      'Select Verify by substitution in the Studio top bar. The drawer substitutes the computed flows into every original junction equation and reading and shows each residual: the gap between the two sides.',
      'A residual counts as zero when it is within a tolerance scaled to the network: 1e-9 × max(1, the largest boundary flow, reading or right-hand-side value). This absorbs floating-point rounding without hiding real errors.',
    ],
    related: ['inspecting-mathematical-evidence', 'unique-solutions'],
  },

  // Discover and Blackout
  {
    id: 'understanding-observability', category: 'discover-blackout', title: 'Understanding observability',
    summary: 'A road is determined when the readings and conservation together fix its flow.',
    body: [
      'Observability asks how many roads your readings make knowable. The ledger counts determined roads. Determined roads are green and unresolved roads show an amber “?”.',
      'Two readings can be worth very different amounts: one may fix several roads, while another repeats what the rest already imply.',
    ],
    related: ['sensor-recommendations', 'missing-measurements', 'multiple-solutions'],
  },
  {
    id: 'sensor-recommendations', category: 'discover-blackout', title: 'Sensor recommendations',
    summary: 'Discover ranks the roads where one more reading would reveal the most.',
    body: [
      'Open 03 Discover (key 3). The heading says how many readings would resolve every road, for example “2 readings would resolve all 7 roads”, and names them.',
      'Candidate locations list each road you could measure, how many roads a reading there would reveal, and any equivalent roads that would reveal the same.',
      'A recommendation is a location, not a reading. FLUX never invents a value. To act on one, enter a real reading for that road in 01 Model.',
    ],
    related: ['understanding-observability', 'entering-measurements', 'restoring-observability'],
  },
  {
    id: 'missing-measurements', category: 'discover-blackout', title: 'Missing measurements',
    summary: 'A road with no reading is unknown, not zero, until conservation determines it.',
    body: [
      'A road without a reading is still solved for. If the other readings fix it, it is determined. If not, it shows “?”.',
      'Never type 0 to mean “no data”: 0 is a measurement saying no vehicles passed. Leave the field empty, or switch the sensor off, when the value is unknown.',
    ],
    related: ['entering-measurements', 'understanding-observability', 'multiple-solutions'],
  },
  {
    id: 'restoring-observability', category: 'discover-blackout', title: 'Restoring observability',
    summary: 'Blackout shows which roads depend on each sensor, and lets you bring sensors back.',
    body: [
      'Open 04 Blackout (key 4). Each sensor shows “Holds n roads”: the roads that would lose their value without it. A redundant reading holds none.',
      'Choose Black out to switch a sensor off. Roads that had a value until then are marked lost, and the panel shows how far visibility fell. Choose Restore to switch the sensor back on.',
      'To recover permanently from a failed sensor, use Discover to find another location that reveals the same roads.',
    ],
    related: ['sensor-recommendations', 'understanding-observability'],
  },

  // Account and workspace
  {
    id: 'google-sign-in', category: 'account', title: 'Google sign-in',
    summary: 'Use Continue with Google on the sign-in or create-account page.',
    body: [
      'Choose Continue with Google. FLUX opens a Google window; if your browser blocks pop-ups it switches to a full-page redirect instead.',
      'For a Google account, your password and two-step verification are managed by Google, not FLUX.',
      'If your email is already registered with a password, sign in with email and password first.',
    ],
    related: ['creating-an-account', 'authentication-errors', 'password-recovery'],
  },
  {
    id: 'password-recovery', category: 'account', title: 'Password recovery',
    summary: 'Request a reset link from Forgot password? on the sign-in page.',
    steps: [
      'On the sign-in page, choose Forgot password? (or go to /forgot-password).',
      'Enter your email address and send the request. For your privacy, FLUX always gives the same answer, whether or not an account exists.',
      'Open the link in the email and choose a new password. The link expires after a while; check spam if nothing arrives within a few minutes.',
    ],
    body: [
      'While signed in with a password account, you can also send a reset email from the Security section of your profile.',
    ],
    related: ['authentication-errors', 'editing-profile-information', 'google-sign-in'],
  },
  {
    id: 'saving-projects', category: 'account', title: 'Saving projects',
    summary: 'Save puts the current network into your cloud workspace. Cloud projects are saved only when you save.',
    body: [
      'In Studio, choose Save in the top bar, name the network and confirm. It becomes a project in your workspace. After further edits, Save appears again; press Ctrl+S (⌘S on a Mac) to save.',
      'Without a cloud project, Studio automatically keeps the current network in this browser’s local storage. It is not synced to other devices. While a cloud project is open, changes are kept only when you save.',
    ],
    related: ['managing-projects', 'unsaved-changes', 'importing-and-exporting-networks'],
  },
  {
    id: 'managing-projects', category: 'account', title: 'Managing projects',
    summary: 'My workspace lists your saved networks and lets you create, rename, duplicate and delete them.',
    body: [
      'Open My workspace (/workspace) from the account menu. New project starts from a blank network, a demonstration, or the network saved in this browser, and opens it in Studio.',
      'Each project shows its status (the solver classification when it was last saved) and when it was modified. You can open, rename or duplicate a project. Delete asks you to confirm and can’t be undone.',
    ],
    related: ['saving-projects', 'unsaved-changes'],
  },
  {
    id: 'editing-profile-information', category: 'account', title: 'Editing profile information',
    summary: 'Your profile holds your display name, email verification status and Studio preferences.',
    body: [
      'Open Profile (/profile) from the account menu. You can change your display name, see your connected sign-in methods, and resend the verification email (then choose refresh once you have verified).',
      'Studio preferences set the map rendering quality and the default Studio view.',
      'There is no self-service account deletion. To ask for deletion, use the contact page.',
    ],
    related: ['password-recovery', 'schematic-fallback', 'creating-an-account'],
  },

  // Troubleshooting
  {
    id: 'authentication-errors', category: 'troubleshooting', title: 'Authentication errors',
    summary: 'What the common sign-in messages mean and what to try.',
    body: [
      '“That email and password do not match an account” covers both a wrong password and an unknown email, so the message doesn’t reveal which addresses are registered. Reset the password if you are unsure.',
      '“Too many attempts” means wait a few minutes before you try again. “Network problem” means check your connection. “The Google window was closed before signing in” means try again and finish in the Google window.',
      'If Studio shows “We couldn’t reach sign-in”, choose Retry. “Sign-in is unavailable” means accounts aren’t configured on that deployment.',
    ],
    related: ['password-recovery', 'google-sign-in', 'browser-compatibility'],
  },
  {
    id: 'map-loading-problems', category: 'troubleshooting', title: 'Map loading problems',
    summary: 'The 3D map needs hardware-accelerated WebGL and map tiles from OpenFreeMap.',
    body: [
      'Studio checks your graphics support before it loads the 3D map. If only software WebGL is available, if there is no WebGL, or if the map tiles can’t be fetched, Studio shows the schematic with a notice explaining why.',
      'To get the map back, turn on hardware acceleration in your browser settings, update your graphics drivers, and check that content blockers or your network aren’t blocking OpenFreeMap. Then reload Studio.',
    ],
    related: ['schematic-fallback', 'browser-compatibility'],
  },
  {
    id: 'schematic-fallback', category: 'troubleshooting', title: 'Schematic fallback',
    summary: 'The schematic is a complete 2D view. Every calculation works the same there.',
    body: [
      'When the map is unavailable Studio says “Map unavailable (reason). Showing the schematic view; every calculation is unaffected.” Editing, solving, Discover, Blackout and verification all work in the schematic.',
      'Fictional networks such as Harbourside have no real geography, so they always appear as a schematic. You can choose Schematic yourself from the view toggle, or make it your default view in your profile.',
    ],
    related: ['map-loading-problems', 'editing-profile-information'],
  },
  {
    id: 'invalid-measurements', category: 'troubleshooting', title: 'Invalid measurements',
    summary: 'Readings and boundary flows must be finite numbers, 0 or more.',
    body: [
      'If a field shows “Enter a finite number, 0 or more.”, the value was not accepted. Remove any minus sign, letters or unit text and type just the number in vehicles per hour.',
      'If the network itself can’t be solved, for example because of an invalid input, the classification says so. A valid but contradictory set of readings is a different problem; see Inconsistent systems.',
    ],
    related: ['entering-measurements', 'inconsistent-systems'],
  },
  {
    id: 'unsaved-changes', category: 'troubleshooting', title: 'Unsaved changes',
    summary: 'How to tell whether your edits are saved, and what to do if a save conflicts.',
    body: [
      'With a cloud project open, Save appears whenever there are unsaved edits, and Saved once they are stored. Studio doesn’t warn you when you leave the page, so save first.',
      'If the project was changed on another device or tab, Studio shows “Changed elsewhere”. Choose Load cloud version to discard your edits, or Save as copy to keep them as a new project. If a save fails, Studio shows the reason; check your connection and save again.',
      'The local network in this browser is lost if you clear the site’s data. Use Export JSON or Save to keep a copy.',
    ],
    related: ['saving-projects', 'managing-projects', 'importing-and-exporting-networks'],
  },
  {
    id: 'browser-compatibility', category: 'troubleshooting', title: 'Browser compatibility',
    summary: 'Use a current desktop version of Chrome, Edge, Firefox or Safari.',
    body: [
      'FLUX is designed for current desktop versions of Chromium-based browsers (Chrome and Edge), Firefox and Safari. The 3D map also needs hardware-accelerated WebGL. This is guidance, not a guarantee for every configuration.',
      'Studio does not have a layout for phones. On a small screen the public pages work, but use a desktop or laptop for modelling.',
    ],
    related: ['map-loading-problems', 'schematic-fallback', 'authentication-errors'],
  },
];

export const HELP_FAQ: readonly HelpQuestion[] = [
  {
    id: 'faq-real-traffic', question: 'Are the traffic numbers real?',
    answer: [
      'No. The readings in the demonstrations are synthetic, and any others are values you entered. The street geography comes from OpenStreetMap. A determined road is a mathematical consequence of your readings, not observed traffic.',
    ],
    related: 'what-is-flux',
  },
  {
    id: 'faq-account', question: 'Do I need an account?',
    answer: [
      'Only for Studio. You can read the home page and the Help Center without one. Studio asks you to sign in with email and password or with Google.',
    ],
    related: 'creating-an-account',
  },
  {
    id: 'faq-question-mark', question: 'Why does a road show “?”',
    answer: [
      'Your current readings don’t determine its flow. Several values would satisfy conservation, so FLUX shows the relation it knows instead of guessing. Discover suggests where one more reading would help.',
    ],
    related: 'multiple-solutions',
  },
  {
    id: 'faq-navigation', question: 'Is FLUX a navigation or traffic-control system?',
    answer: [
      'No. FLUX is an analytical workspace for reasoning about what measurements can determine. It doesn’t route vehicles, control signals or report live conditions.',
    ],
  },
  {
    id: 'faq-data', question: 'Where is my data stored?',
    answer: [
      'Saved projects and your profile (name, email, avatar URL and preferences) are stored in your FLUX account, using Firebase. Passwords are handled by Firebase Authentication. The unsaved network in Studio stays in this browser’s local storage. FLUX does not use analytics.',
    ],
    related: 'saving-projects',
  },
  {
    id: 'faq-schematic', question: 'Why do I see the schematic instead of the 3D map?',
    answer: [
      'Either the network is fictional (like Harbourside), or this browser couldn’t run the 3D map: it needs hardware WebGL and map tiles from OpenFreeMap. The schematic gives the same results.',
    ],
    related: 'map-loading-problems',
  },
  {
    id: 'faq-delete-account', question: 'Can I delete my account?',
    answer: [
      'There is no self-service deletion yet. Send a request through the contact page and include the email address you sign in with.',
    ],
    related: 'editing-profile-information',
  },
];

/** Lower-cased text an article or question is matched against. */
export function articleSearchText(article: HelpArticle) {
  return [article.title, article.summary, ...article.body, ...article.steps ?? []].join(' ').toLowerCase();
}

export function questionSearchText(question: HelpQuestion) {
  return [question.question, ...question.answer].join(' ').toLowerCase();
}
