// States check: reads the source of an app and lists the moments that have no screen yet.
// Plain text search, no network, no dependencies: runs in the browser (states/check), in Node (the skill) and nowhere else.
//   check([{path, text}]) -> {app, files, open: [{state, title, why, group, places: [{path, line}]}], done: [{state, title}]}
// It would rather miss a gap than invent one: a state counts as answered when any file of the app mentions it.

export const READ = /\.(tsx|jsx|ts|js|mjs|cjs|vue|svelte|astro|html|php|erb|dart|swift|kt)$|(^|\/)(package\.json|composer\.json|pubspec\.yaml|Gemfile)$/;
export const SKIP = /(^|\/)(node_modules|bower_components|\.git|\.next|\.nuxt|\.output|\.svelte-kit|\.vercel|\.turbo|\.expo|Pods|dist|build|out|coverage|vendor|storage|storybook-static|\.storybook|__tests__|__mocks__|tests?|specs?|e2e|cypress|playwright|fixtures|mocks?|seeds?|migrations|generated|docs|(?<!\bcom\/)examples?|DerivedData|\.build|\.gradle|\.dart_tool|androidTest|\w+Tests)(\/|$)|_test\.dart$|\.(?:g|gr|freezed|mocks)\.dart$|\.(test|spec|stories|story|d|config|min|generated|gen)\.[a-z]+$|(^|\/)components\/ui\//;

/* ---------- lists: the word in the code -> the state for "nothing in it" ---------- */
const LISTS = `
no-orders: orders purchases
no-notifications: notifications alerts
no-messages: messages threads chats emails mails dms inbox
no-conversations: conversations
no-files: files documents attachments uploads folders
no-downloads: downloads exports
no-comments: comments replies
no-reviews: reviews ratings
nothing-scheduled: events meetings bookings appointments reservations schedules shifts sessionslots
no-team-members: members teammates collaborators memberships invitations invites users
first-employees: employees staff
first-contact: contacts leads prospects customers clients
build-pipeline: deals opportunities pipelines
no-tasks: tasks todos todolist reminders assignments
first-project: projects workspaces
no-goals: goals objectives milestones
queue-empty: tickets supporttickets
no-issues: issues incidents bugs
no-saved-items: favorites favourites wishlist bookmarks saveditems savedposts likeditems
cart-empty: cartitems basket basketitems cart lineitems
no-activity: activities activity auditlogs auditlog activitylog timeline feed feeditems posts
nothing-new: announcements newsitems changelogs
no-history: history
no-logs: logs logentries
no-addresses: addresses
no-devices: devices sensors
no-payment-method: paymentmethods savedcards
no-connections: followers following friends connections integrations
no-results: searchresults hits matches suggestions filtereditems filteredproducts filteredposts filteredusers filteredresults filtereddata filteredrows filteredprojects filteredorders filteredcustomers products listings properties
no-data: payments payouts metrics entries records reports budgets subscriptions
no-transactions: transactions
no-invoices: invoices
no-bills: bills
no-expenses: expenses receipts
no-visitors: visitors visits pageviews
first-patient: patients
no-students: students learners pupils
first-course: courses lessons
no-applicants: applicants candidates applications
no-workouts: workouts exercises
first-video: videos
first-episode: episodes
playlist-empty: songs tracks playlistitems
watchlist-empty: watchlist
no-medication: medications prescriptions
no-tasks-running: jobs runs workflows automations
no-deployments: deployments builds releases`;
const NOUN = {}; for (const l of LISTS.trim().split('\n')) { const [s, w] = l.split(': '); for (const n of w.split(' ')) NOUN[n] = s; }
const TITLE = { 'no-orders': 'No orders yet', 'no-notifications': 'No notifications', 'no-messages': 'No messages', 'no-conversations': 'No conversations yet', 'no-files': 'No files', 'no-downloads': 'No downloads', 'no-comments': 'No comments', 'no-reviews': 'No reviews yet', 'nothing-scheduled': 'Nothing scheduled', 'no-team-members': 'No team members', 'first-contact': 'Add your first contact', 'build-pipeline': 'Build your pipeline', 'no-tasks': 'No tasks for today', 'no-saved-items': 'No saved items', 'cart-empty': 'Cart is empty', 'no-activity': 'No activity', 'no-addresses': 'No addresses', 'no-devices': 'No devices connected', 'no-payment-method': 'No payment method', 'no-connections': 'No connections yet', 'no-results': 'No results', 'no-data': 'No data yet', 'first-patient': 'Add your first patient', 'no-medication': 'No medication on your list', 'no-tasks-running': 'No tasks running', 'no-deployments': 'No deployments yet', 'first-employees': 'Add your team', 'first-project': 'Start your first project', 'no-goals': 'No goals set', 'queue-empty': 'Queue is empty', 'no-issues': 'No issues', 'nothing-new': 'Nothing new', 'no-history': 'No history with this contact', 'no-logs': 'No logs for this time', 'no-transactions': 'No transactions yet', 'no-invoices': 'No invoices yet', 'no-bills': 'No bills this week', 'no-expenses': 'No expenses this month', 'no-visitors': 'No visitors yet', 'no-students': 'No students yet', 'first-course': 'Build your first course', 'no-applicants': 'Nobody applied yet', 'no-workouts': 'No workouts yet', 'first-video': 'Upload your first video', 'first-episode': 'Record your first episode', 'playlist-empty': 'Playlist is empty', 'watchlist-empty': 'Watchlist is empty' };
// data.map(order => …): a name such as data, items or rows says nothing, so the word comes from the row, or from the request in the same file
const PLAIN = /^(?:data|items?|rows?|list|results?|edges|nodes|docs|all|array|arr|content|payload|response|value|collection)$/i;
const ROW = [/\.(?:map|flatMap)\(\s*(?:async\s*)?(?:function\s*)?\(?\s*(\w+)/, /v-for="\(?\s*(\w+)/, /\{#each\s[^}]*?\sas\s+(\w+)/, /@for\s*\(\s*(\w+)\s+of\b/, /@for(?:each|else)\s*\([^)]*?\sas\s+(?:\$\w+\s*=>\s*)?\$(\w+)/, /\*ngFor="let (\w+) of/, /\.each(?:_with_index)?\s+do\s*\|\s*(\w+)/, /\{\s*(\w+)\s+in\b/, /\{\s*(\w+)\s*->/, /\bfor\s*\((?:final|var)\s+(?:\w+\s+)?(\w+)\s+in\b/];
const ASKED = /(?:queryKey:\s*\[\s*|useQuery\(\s*\[\s*|useSWR\(\s*|useFetch\(\s*|useAsyncData\(\s*|fetch\(\s*|axios\.get\(\s*|\.from\(\s*)["'`](?:https?:\/\/[^/"'`]+)?\/?(?:(?:api|rest|v\d+)\/)*([\w-]+)/g;
const many = w => [w + 's', w.replace(/y$/, 'ies'), w].find(x => NOUN[x]);
function plainWord(text, m) {
  const t = text.slice(m.index, m.index + m[0].length + 60), row = ROW.map(re => re.exec(t)).find(Boolean), word = row && many(row[1].toLowerCase()); if (word) return word;
  const asked = new Set([...text.matchAll(ASKED)].map(a => a[1].replace(/-/g, '').toLowerCase()).filter(w => NOUN[w])); return asked.size === 1 ? [...asked][0] : '';
}
// every way a list is written out: React and Angular, Vue, Svelte, Blade, ERB, React Native
const LOOPS = [/([\w$.?!()[\]' |]*[\w$)\]])\s*\??\.(?:map|flatMap)\(\s*(?:async\s*)?(?:\(|\w+\s*=>|function)/g, /v-for="[^"]*?\s(?:in|of)\s+([\w$.?]+)/g, /\{#each\s+([\w$.?]+)/g, /@for(?:each)?\s*\(\s*(?:\w+\s+of\s+)?\$?([\w$>.-]+)/g, /\*ngFor="let \w+ of ([\w$.?]+)/g, /@?([\w.]+)\.each(?:_with_index)?\s+do\b/g, /<(?:FlatList|SectionList|FlashList|LegendList)[^>]*?\bdata=\{([\w$.?]+)/g];
// the same for apps: SwiftUI, Jetpack Compose, Flutter
const APPLOOPS = {
  swift: [/\b(?:List|ForEach|Table)\(\s*(?:Array\(|0\s*\.\.<\s*)?\$?([\w$.?!]+)/g],
  kt: [/\bitems(?:Indexed)?\(\s*(?:(?:items|count)\s*=\s*)?([\w.?!]+)/g, /\b([\w.?!]+)\.forEach(?:Indexed)?\s*\{/g],
  dart: [/\bitemCount:\s*([\w.?!]+?)[?!]?\.length/g, /\bfor\s*\((?:final|var)\s+(?:\w+\s+)?\w+\s+in\s+([\w.?!]+)\)\s*(?:[A-Z]|\.\.\.)/g],
};
const APPS = ['swiftui', 'compose', 'flutter'], ext = p => p.split('.').pop(), isView = f => ({ swift: /\bsome View\b/, kt: /@Composable\b/, dart: /\bWidget\b/ }[ext(f.path)] || /./).test(f.text);
const EMPTY_NEAR = v => new RegExp('(?:!|not\\s+)\\s*' + v + '\\??\\.length|' + v + '\\??\\.length\\s*(?:[=!]==?|[<>]=?|\\?|&&|\\|\\|)|\\(' + v + '\\s*(?:\\?\\?|\\|\\|)\\s*\\[\\]\\)\\.length|' + v + '[?!]?\\.(?:isEmpty|empty\\?|any\\?|blank\\?|none\\?|isNotEmpty|isNullOrEmpty|ifEmpty)|' + v + '[?!]?\\.(?:length|size|count|itemCount)\\s*(?:[=!]=|[<>])|(?:isEmpty|is_empty|empty|count|size)\\(\\s*\\$?' + v + '\\b', 'i');
const EMPTY_ANY = /ListEmptyComponent|\{:else\}\s*(?!\s*\{)|@empty\b|@forelse|<\w*Empty\w*[\s/>]|EmptyState|empty-state|NoData|no-data|ContentUnavailableView|\b(?!EmptyView\b)\w*Empty\w*(?:View|Screen|Content|Placeholder|Widget|List|Page)\s*[({]|\bis\s+[\w.]*Empty\b|\.Empty\s*->|\bcase\s+\.(?:empty|noResults)\b/;
const wordy = s => s.replace(/s$/, '').replace(/ie$/, 'y');

/* ---------- everything else: need = the app can get there, has = somebody thought of it ---------- */
const RULES = [
  { state: 'payment-failed', title: 'Payment failed', group: 'Money', why: 'People pay here, and nothing tells them what to do when the card is declined.',
    need: /confirmPayment\(|confirmCardPayment\(|<PaymentElement|<CardElement|checkout\.sessions\.create|createCheckoutSession|loadStripe\(|PaddleProvider|initializePaddle|createCheckout\(|<PayPalButtons|snap\.pay\(|new Razorpay\(|launchBillingFlow\(|InAppPurchase\.instance|\bproduct\.purchase\(|\.presentPaymentSheet\(|PaymentSheet\(/, has: /(?:payment|card|charge|checkout|purchase)[\s\S]{0,60}?(?:fail|declin|unsuccess|denied|didn.t go through|could not be)/i },
  { state: 'payment-received', title: 'Payment received', group: 'Money', why: 'After paying, people want to see that it worked.',
    need: /confirmPayment\(|confirmCardPayment\(|checkout\.sessions\.create|createCheckoutSession|createCheckout\(|<PayPalButtons|snap\.pay\(|new Razorpay\(|launchBillingFlow\(|InAppPurchase\.instance|\bproduct\.purchase\(|\.presentPaymentSheet\(|PaymentSheet\(/, has: /(?:payment|order|purchase|subscription)[\s\S]{0,60}?(?:success|successful|complete|confirmed|received|thank)|thank you for (?:your|the)|\/(?:success|thank-?you)\b/i },
  { state: 'upload-failed', title: 'Upload failed', group: 'Files', why: 'Files are uploaded here, and nothing says so when it goes wrong.',
    need: /type=["']file["']|useDropzone\(|<UploadDropzone|<UploadButton|<Dropzone|new Uppy\(|expo-(?:image|document)-picker|launchImageLibrary|\bPhotosPicker\(|ImagePicker\(\)|FilePicker\.platform|ActivityResultContracts\.(?:PickVisualMedia|GetContent)/, has: /(?:upload|file|image|photo|avatar)[\s\S]{0,60}?(?:fail|error|could not|couldn.t|unable|reject|try again|invalid)/i },
  { state: 'file-too-big', title: 'File too big', group: 'Files', why: 'Any file can be chosen, however large it is.',
    need: /type=["']file["']|useDropzone\(|<UploadDropzone|<UploadButton|<Dropzone/, has: /maxSize|max_size|maxFileSize|fileSize|file\.size|\.size\s*>|too (?:big|large)|size limit|FileTooLarge/i },
  { state: 'wrong-password', title: 'Wrong password', group: 'Accounts', why: 'There is a password field, and no words for a wrong one.',
    need: /type=["']password["']|secureTextEntry|\bSecureField\([^)\n]*pass|PasswordVisualTransformation|obscureText:/i, has: /(?:invalid|wrong|incorrect|do(?:es)? ?n.t match|didn.t match|not match)[\s\S]{0,40}?(?:password|credential|email|login|account)|(?:password|credential)s?[\s\S]{0,40}?(?:invalid|wrong|incorrect|do(?:es)? ?n.t match|not match)|CredentialsSignin|INVALID_(?:LOGIN|PASSWORD|CREDENTIAL)/i },
  { state: 'session-expired', title: 'Session expired', group: 'Accounts', why: 'People sign in, and nothing explains why they are suddenly signed out.',
    need: /next-auth|@clerk\/|better-auth|@supabase\/(?:ssr|auth)|firebase\/auth|useSession\(|iron-session|lucia|@auth0\/|passport/, has: /(?:session|token|login)[\s\S]{0,40}?(?:expire|timed? ?out|invalid)|signed (?:you )?out|logged (?:you )?out|sign in again|log in again/i },
  { state: 'no-access', title: 'No access', group: 'Accounts', why: 'There are roles in this app, and no screen for people who may not see a page.',
    need: /(?:user|member|session|membership)\??\.(?:user\??\.)?role\b|\brole\s*[!=]==?\s*["'](?:admin|owner|member|editor)|isAdmin\b|hasPermission\(|canAccess\(|requireRole\(/i, has: /(?:do ?n.t|do not|no|not|without) (?:have )?(?:access|permission|allowed)|not authorized|unauthorized|forbidden|access denied|permission denied|insufficient/i },
  { state: 'camera-blocked', title: 'Camera blocked', group: 'Device', why: 'The app asks for the camera, and does not help when it is blocked.',
    need: /getUserMedia\(\s*\{[\s\S]{0,80}?video|useCameraPermissions\(|<CameraView|<Webcam|AVCaptureDevice\.requestAccess|permission\.CAMERA|availableCameras\(\)|Permission\.camera/, has: /NotAllowedError|PermissionDenied|shouldShowR(?:equestPermissionR)?ationale|openAppSettings|isPermanentlyDenied|openSettingsURLString|(?:camera|permission|access)[\s\S]{0,60}?(?:block|denied|deny|not granted|allow|grant|enable)/i },
  { state: 'location-not-found', title: 'Location not found', group: 'Device', why: 'The app asks for the location, and has no answer when there is none.',
    need: /geolocation\.(?:getCurrentPosition|watchPosition)\(|expo-location|getCurrentPositionAsync\(|CLLocationManager\(|FusedLocationProviderClient|Geolocator\.getCurrentPosition/, has: /PERMISSION_DENIED|POSITION_UNAVAILABLE|LocationPermission\.denied|case \.(?:denied|restricted)|(?:location|position|geolocation)[\s\S]{0,60}?(?:denied|unavailable|not found|could not|couldn.t|unable|fail|error|enable|allow)/i },
  { state: 'offline', title: 'No connection', group: 'Device', why: 'This app runs on phones, and says nothing when the connection is gone.',
    need: /serviceWorker\.register|next-pwa|@serwist\/|vite-plugin-pwa|workbox|["']react-native["']|["']expo["']\s*:|URLSession\.shared|\bAF\.request\(|Retrofit\.Builder\(|package:(?:http|dio)\//, has: /navigator\.onLine|NetInfo|NWPathMonitor|notConnectedToInternet|networkConnectionLost|ConnectivityManager|connectivity_plus|SocketException|UnknownHostException|isConnected|useNetwork|\boffline\b|no (?:internet|connection)|connection lost/i },
  { state: 'something-went-wrong', title: 'Something went wrong', group: 'Data', why: 'Data comes from a server, and nothing shows when it does not arrive.',
    need: /URLSession\.shared|\bAF\.request\(|Retrofit\.Builder\(|package:(?:http|dio)\//, has: /["'>][^"'<\n]{0,60}(?:went wrong|try again|retry|could ?n.t (?:load|get|reach|connect)|(?:failed|unable) to (?:load|fetch|get)|error (?:loading|occurred))|snapshot\.hasError|\.alert\([^)]*rror|is [\w.]*(?:Error|Failure)\b/i },
  { state: 'limit-reached', title: 'Limit reached', group: 'AI', why: 'The assistant has limits, and nothing explains them when they are reached.', id: 'ai-limit-reached',
    need: /\buseChat\(|streamText\(|chat\.completions\.create|messages\.(?:create|stream)\(|generateText\(/, has: /rate.?limit|too many requests|\b429\b|quota|out of (?:credits|messages|tokens)|limit reached|usage limit|credits? (?:left|remaining)|upgrade to continue/i },
  { state: 'thinking', title: 'It is thinking', group: 'AI', why: 'An answer takes seconds, and nothing shows that the assistant is at work.', id: 'ai-thinking',
    need: /\buseChat\(|chat\.completions\.create|messages\.stream\(/, has: /isLoading|isPending|isStreaming|status\s*[!=]==?\s*["'](?:submitted|streaming|loading)|thinking|typing|generating|<\w*(?:Loader|Spinner|Dots|Shimmer|Skeleton)/i },
];
const has404 = { next: /(^|\/)(app\/(?:.*\/)?not-found|pages\/404)\.[jt]sx?$/, nuxt: /(^|\/)error\.vue$/, svelte: /\+error\.svelte$/, astro: /(^|\/)pages\/404\.(astro|md|mdx|html)$/, laravel: /errors\/404\.blade\.php$/ };

export function check(files) {
  const src = files.filter(f => READ.test(f.path) && !SKIP.test(f.path) && f.text.length < 6e5), manifest = files.filter(f => /(^|\/)(package\.json|composer\.json|pubspec\.yaml)$/.test(f.path) && !/node_modules|vendor/.test(f.path)).map(f => f.text).join('\n');
  const code = src.filter(f => !/\.json$/.test(f.path)), view = code.filter(f => /\.(tsx|jsx|vue|svelte|astro|php|erb|html|js|dart|swift|kt)$/.test(f.path) && isView(f)), all = code.map(f => f.text).join('\n');
  const lineOf = (t, i) => t.slice(0, i).split('\n').length, open = new Map(), done = new Map();
  const add = (state, title, why, group, f, i, id) => { const o = open.get(state) || { state, id: id || state, title, why, group, places: [] }; if (f && !o.places.some(p => p.path === f.path)) o.places.push({ path: f.path, line: lineOf(f.text, i) }); open.set(state, o); };

  /* which framework, and does it have its own "not found" and "error" page */
  const dep = n => new RegExp('"' + n + '"\\s*:').test(manifest), kind = dep('next') ? 'next' : dep('nuxt') ? 'nuxt' : dep('@sveltejs/kit') ? 'svelte' : dep('astro') ? 'astro' : /laravel\/framework/.test(manifest) ? 'laravel' : dep('expo') || dep('react-native') ? 'native' : dep('react-router-dom') || dep('react-router') || dep('@remix-run/react') || dep('@tanstack/react-router') ? 'router' : dep('vue-router') ? 'vue' : dep('react') ? 'react' : dep('vue') ? 'vue' : /^\s*sdk:\s*flutter/m.test(manifest) ? 'flutter' : code.some(f => ext(f.path) === 'swift' && isView(f)) ? 'swiftui' : code.some(f => ext(f.path) === 'kt' && isView(f)) ? 'compose' : '';
  const NAME = { next: 'Next.js', nuxt: 'Nuxt', svelte: 'SvelteKit', astro: 'Astro', laravel: 'Laravel', native: 'React Native', router: 'React', vue: 'Vue', react: 'React', swiftui: 'SwiftUI', compose: 'Jetpack Compose', flutter: 'Flutter' }, app = APPS.includes(kind);
  const lost = 'A wrong address shows the plain page of ' + (NAME[kind] || 'the server') + '.', broke = 'When a page crashes, people see the plain error of ' + (NAME[kind] || 'the browser') + '.';
  if (has404[kind]) (files.some(f => has404[kind].test(f.path)) ? done.set('page-not-found', 'Page not found') : add('page-not-found', 'Page not found', lost, 'Whole app'));
  else if ((kind === 'router' || kind === 'vue') && /createBrowserRouter|<Routes|createRouter|routes\.ts|createRootRoute/.test(all)) (/path\s*[:=]\s*\{?["'`](?:\/?\*|\/?:\w+\(\.\*\)\*?)|notFoundComponent|defaultNotFound|NotFound/.test(all) || files.some(f => /(^|\/)routes\/(\$|\[\.\.\.)/.test(f.path)) ? done.set('page-not-found', 'Page not found') : add('page-not-found', 'Page not found', lost, 'Whole app'));
  const boundary = /ErrorBoundary|componentDidCatch|onErrorCaptured|errorComponent|errorElement|captureRouterTransitionStart/.test(all) || files.some(f => /(^|\/)(error|global-error|_error|500|\+error)\.(tsx|jsx|ts|js|vue|svelte|astro|blade\.php)$/.test(f.path));
  if (kind && !app && kind !== 'astro' && kind !== 'laravel') (boundary ? done.set('something-went-wrong', 'Something went wrong') : add('something-went-wrong', 'Something went wrong', broke, 'Whole app'));

  /* lists that can be empty */
  const answered = new Set(), seen = new Map(), given = new Set([...all.matchAll(/export\s+(?:const|let)\s+(\w+)\s*(?::[^=\n]+)?=\s*\[(?!\s*\])/g)].map(m => m[1]));      // given: lists written out in a file of their own
  for (const f of view) {
    const fixed = new Set([...f.text.matchAll(/(?:const|let|var|final|val)\s+(?:List(?:<[^=\n]*>)?\s+)?(\w+)\s*(?::[^=\n]+)?=\s*(?:const\s*)?(?:\[(?!\s*\])|(?:persistentL|l)istOf\((?!\s*\)))/g)].map(m => m[1])), general = EMPTY_ANY.test(f.text);
    for (const re of [...LOOPS, ...(APPLOOPS[ext(f.path)] || [])]) for (const m of f.text.matchAll(re)) {
      const inside = /Object\.(?:entries|values|keys)\(\s*([\w$.?]+)\s*\)\s*$/.exec(m[1]), chain = (inside ? inside[1] : m[1]).replace(/\([^()]*\)/g, '').split(/\?\?|\|\|/)[0].split(/[^\w$]+/).filter(Boolean), last = chain[chain.length - 1]; if (!last || fixed.has(last) || /^[A-Z][A-Z_0-9]+$/.test(last) || APPLOOPS[ext(f.path)] && /^(?:allCases|entries|values)$/.test(last)) continue;
      const key = [last, ...chain.slice(0, -1).reverse()].find(w => NOUN[w.toLowerCase()]) || (PLAIN.test(last) ? plainWord(f.text, m) : ''); if (!key || fixed.has(key) || given.has(last) && new RegExp('import[^;]*\\b' + last.replace(/\$/g, '\\$') + '\\b').test(f.text)) continue;
      // a file that reads the list from a constants or content file shows fixed things, never an empty list
      if (new RegExp('import[^;]*\\b' + key.replace(/\$/g, '\\$') + '\\b[^;]*from\\s*["\'][^"\']*(?:constant|config|content|/data|data/|mock|static|site)').test(f.text)) continue;
      const state = NOUN[key.toLowerCase()], word = wordy(key.toLowerCase());
      const said = new RegExp('(?:no|any|zero|first|0) (?:\\w+ ){0,2}' + word + '|' + word + 's? (?:is|are) empty|(?:no|empty)-?' + word, 'i');
      if (general || EMPTY_NEAR(key.replace(/\$/g, '\\$')).test(f.text) || (last !== key && EMPTY_NEAR(last.replace(/\$/g, '\\$')).test(f.text)) || said.test(f.text)) answered.add(state);
      (seen.get(state) || seen.set(state, []).get(state)).push([f, m.index, key]);
    }
  }
  for (const [state, hits] of seen) {
    if (answered.has(state)) { done.set(state, TITLE[state]); continue; }
    const w = hits[0][2].replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
    for (const [f, i] of hits) add(state, TITLE[state], `This list of ${w} can be empty, and then the ${app ? 'screen' : 'page'} shows nothing.`, 'Lists', f, i);
  }
  /* search without an answer for "nothing found" */
  const find = /type=["']search["']|placeholder=\{?["'`](?:Search|Find)\b|<SearchInput|<SearchBar|role=["']search["']|\.searchable\(|\b(?:Docked)?SearchBar\(|\bSearchDelegate\b|\bSearchAnchor\b/i, nothing = /ContentUnavailableView\.search|no (?:\w+ ){0,3}(?:results?|match(?:es|ing)?|found)|nothing (?:found|here|match)|not find any|0 results|CommandEmpty|noResults|no-results|found for|try (?:another|a different) (?:word|search|term)/i;
  if (find.test(all)) { if (nothing.test(all)) { done.set('no-results', 'No results'); open.delete('no-results'); } else for (const f of view) { const i = f.text.search(find); if (i >= 0) add('no-results', 'No results', 'People can search here, and nothing tells them when there is no match.', 'Search', f, i); } }
  /* data that does not arrive */
  if (/\buseQuery\(|\buseSWR\(|\buseInfiniteQuery\(|\buseFetch\(|\buseAsyncData\(/.test(all) && !/throwOnError|QueryCache\(\s*\{[\s\S]{0,80}onError/.test(all)) {
    let bad = 0, good = 0; for (const f of view) { const i = f.text.search(/\b(?:useQuery|useSWR|useInfiniteQuery|useFetch|useAsyncData)\(/); if (i < 0) continue; if (/\b(?:isError|error|onError|catch)\b/.test(f.text)) good++; else { bad++; if (bad <= 12) add('something-went-wrong', 'Something went wrong', 'Data is loaded here, and nothing shows when it does not arrive.', 'Data', f, i); } }
    if (!bad && good) done.set('something-went-wrong', 'Something went wrong');
  }
  for (const r of RULES) {
    const hits = code.map(f => [f, f.text.search(r.need)]).filter(h => h[1] >= 0); if (!hits.length && !r.need.test(manifest)) continue;
    if (r.has.test(all)) done.set(r.state, r.title); else if (hits.length) for (const [f, i] of hits) add(r.state, r.title, r.why, r.group, f, i, r.id); else add(r.state, r.title, r.why, r.group, null, 0, r.id);
  }
  for (const s of open.keys()) done.delete(s);
  const order = ['Whole app', 'Data', 'Money', 'Search', 'Lists', 'Accounts', 'Files', 'AI', 'Device'];
  return { app: NAME[kind] || '', files: code.length, open: [...open.values()].sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || b.places.length - a.places.length), done: [...done].map(([state, title]) => ({ state, title })) };
}
/** For people and agents who read a checklist instead of a scan. */
export const CHECKLIST = [['page-not-found', 'A wrong address'], ['something-went-wrong', 'A page crashes or data does not arrive'], ['no-results', 'A search or filter finds nothing'], ...Object.keys(TITLE).filter(s => s !== 'no-results').map(s => [s, 'A list is empty: ' + LISTS.match(new RegExp(s + ': (.*)'))[1].split(' ').slice(0, 3).join(', ')]), ...RULES.map(r => [r.id || r.state, r.why])];
