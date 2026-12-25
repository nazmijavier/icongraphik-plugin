// States check: reads the source of an app and lists the moments that have no screen yet.
// Plain text search, no network, no dependencies: runs in the browser (states/check), in Node (the skill) and nowhere else.
//   check([{path, text}]) -> {app, files, open: [{state, id, title, why, group, places: [{path, line}], maybe}], done: [{state, title}]}
//   maybe: true  the code leaves room for doubt; these are listed apart and never stop a pull request
// It would rather miss a gap than invent one: a state counts as answered when any file of the app mentions it.

export const READ = /\.(tsx|jsx|ts|js|mjs|cjs|vue|svelte|astro|html|php|erb|dart|swift|kt)$|(^|\/)(package\.json|composer\.json|pubspec\.yaml|Gemfile)$/;
export const SKIP = /(^|\/)(node_modules|bower_components|\.git|\.next|\.nuxt|\.output|\.svelte-kit|\.vercel|\.turbo|\.expo|Pods|dist|build|out|coverage|vendor|storage|storybook-static|\.storybook|__tests__|__mocks__|tests?|specs?|e2e|cypress|playwright|fixtures|mocks?|seeds?|migrations|generated|docs|docusaurus[\w-]*|tutorials?|cookbooks?|(?<!\bcom\/)examples?|DerivedData|\.build|\.gradle|\.dart_tool|androidTest|\w+Tests)(\/|$)|_test\.dart$|\.(?:g|gr|freezed|mocks)\.dart$|\.(test|spec|stories|story|d|config|min|generated|gen)\.[a-z]+$|(^|\/)(?:jest|vitest|test)[-.]setup\.\w+$|(^|\/)components\/ui\/|^(?:scripts|cli|tools|bin)\//;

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
no-logs: logs logentries
no-addresses: addresses
no-devices: devices sensors
no-payment-method: paymentmethods savedcards
no-connections: followers following friends connections
no-results: searchresults hits matches filtereditems filteredproducts filteredposts filteredusers filteredresults filtereddata filteredrows filteredprojects filteredorders filteredcustomers products listings properties
no-data: metrics records reports budgets subscriptions
no-transactions: transactions payments payouts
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
no-deployments: deployments builds
no-trips: trips itineraries
no-parcels: parcels shipments
no-deliveries: deliveries
no-habits: habits
no-entries: journalentries diaryentries
no-repairs: repairs workorders maintenancerequests
no-saved-homes: savedhomes savedlistings savedproperties
no-saved-places: savedplaces`;
const NOUN = {}; for (const l of LISTS.trim().split('\n')) { const [s, w] = l.split(': '); for (const n of w.split(' ')) NOUN[n] = s; }
const TITLE = { 'no-orders': 'No orders yet', 'no-notifications': 'No notifications', 'no-messages': 'No messages', 'no-conversations': 'No conversations yet', 'no-files': 'No files', 'no-downloads': 'No downloads', 'no-comments': 'No comments', 'no-reviews': 'No reviews yet', 'nothing-scheduled': 'Nothing scheduled', 'no-team-members': 'No team members', 'first-contact': 'Add your first contact', 'build-pipeline': 'Build your pipeline', 'no-tasks': 'No tasks for today', 'no-saved-items': 'No saved items', 'cart-empty': 'Cart is empty', 'no-activity': 'No activity', 'no-addresses': 'No addresses', 'no-devices': 'No devices connected', 'no-payment-method': 'No payment method', 'no-connections': 'No connections yet', 'no-results': 'No results', 'no-data': 'No data yet', 'first-patient': 'Add your first patient', 'no-medication': 'No medication on your list', 'no-tasks-running': 'No tasks running', 'no-deployments': 'No deployments yet', 'first-employees': 'Add your team', 'first-project': 'Start your first project', 'no-goals': 'No goals set', 'queue-empty': 'Queue is empty', 'no-issues': 'No issues', 'nothing-new': 'Nothing new', 'no-logs': 'No logs for this time', 'no-transactions': 'No transactions yet', 'no-invoices': 'No invoices yet', 'no-bills': 'No bills this week', 'no-expenses': 'No expenses this month', 'no-visitors': 'No visitors yet', 'no-students': 'No students yet', 'first-course': 'Build your first course', 'no-applicants': 'Nobody applied yet', 'no-workouts': 'No workouts yet', 'first-video': 'Upload your first video', 'first-episode': 'Record your first episode', 'playlist-empty': 'Playlist is empty', 'watchlist-empty': 'Watchlist is empty', 'no-trips': 'No trips planned', 'no-parcels': 'No parcels on the way', 'no-deliveries': 'No deliveries today', 'no-habits': 'No habits today', 'no-entries': 'Nothing written yet', 'no-repairs': 'No open repairs', 'no-saved-homes': 'No homes saved', 'no-saved-places': 'No places saved' };
// words with two meanings count only when the rest of the file agrees
const MEANS = {
  events: /\b(?:startsAt|starts_at|startDate|start_date|startTime|start_time|starts?|venue|attendees|rsvp|calendar)\b/i, applications: /applicant|candidate|resum[eé]|vacanc|\bjobs?\b/i, tracks: /audio|song|artist|playlist|album|podcast/i, runs: /workflow|pipeline|deploy|\bjobs?\b|cron|queue/i, builds: /deploy|commit|branch|pipeline|\bCI\b/, matches: /search|quer(?:y|ies)|filter/i,
  connections: /friend|follow|network|people|mutual|linkedin/i,
  jobs: /queue|cron|worker|schedul|pipeline|progress|running|retry/i, properties: /\b(?:beds?|bedrooms?|bathrooms?|rent|tenants?|landlord|sq_?ft|listings?)\b/i, exercises: /workout|reps?\b|sets?\b|gym|training/i, records: /createdAt|created_at|\bdate\b|patient|table/i, posts: /author|like|feed|dashboard|publish|draft/i, following: /follow(?:er|ing)s?\b[\s\S]{0,200}(?:avatar|user|profile)/i, products: /price|cart|shop|store|product/i, visits: /visitor|page ?view|analytics|patient|appointment/i, assignments: /due|student|course|assignee/i, bugs: /severity|issue|report/i, staff: /shift|role|employee|salary|team/i,
};
const NOT = { messages: /error|toast|\baria\b|valid(?:at|ity)|notice|warning/i, notifications: /switch|toggle|is_?enabled|toast|snack|transition-?group|pointer-events-none|(?:remove|hide|dismiss|close|clear)_?noti/i, logs: /\baria\b/i, alerts: /toast|role=["']alert/i, users: /placeholder|avatarstack|facepile/i };
// pages that a team writes itself (blog, docs, changelog, landing pages) never have an empty list
const WRITTEN = /(?:^|\/)(?:\(?(?:marketing|landing|site|public|docs|content)\)?|blog|changelog|articles|news|legal|about|home|landing[-_]?\w*|marketing[-_]?\w*)(?:\/|\.)|\bcontentlayer|content-collections|\ballPosts\b|\ballDocs\b|getCollection\(|\.mdx?\b|next-mdx|fumadocs|velite/i;
// part of one thing (the files of a message, the history of a card): nobody misses these
const PART = /^(?:attachments|files|documents|uploads|folders|history|events|exports|members|users|posts|records|products|subscriptions|lineitems|matches|replies|properties|ratings|following|followers|memberships|invites|invitations|reports|metrics|activity|timeline|logs)$/;
const SMALL = /^(?:attachments|files|documents|uploads|folders|events|exports|matches|replies|ratings|lineitems|logs|metrics)$/;
// what holds the data of a page: props.orders and state.orders are the same as orders
const HOLDS = /^(?:props?|state|this|self|vm|store|query|page|form|widget|controller|value|current|ref|context|ctx|app|user|me|account|customer|profile|workspace|organi[sz]ation|org|team|project|company|shop|client|board|\w*(?:query|state|store|data|results?|response|res|model|props|context|user|session|payload))$/i;
// data.map(order => …): a name such as data, items or rows says nothing, so the word comes from the row, or from the request in the same file
const PLAIN = /^(?:data|items?|rows?|list|results?|edges|nodes|docs|all|array|arr|content|payload|response|value|collection|current|pages|records?|slice|filter|sort|reverse|tosorted|toreversed|concat|flat|get|values|entries|list_?view|children|count|length|size|indices)$/i;
const ROW = [/\.(?:map|flatMap)\(\s*(?:async\s*)?(?:function\s*)?\(?\s*(\w+)/, /v-for="\(?\s*(\w+)/, /\{#each\s[^}]*?\sas\s+(\w+)/, /@for\s*\(\s*(\w+)\s+of\b/, /@for(?:each|else)\s*\([^)]*?\sas\s+(?:\$\w+\s*=>\s*)?\$?(\w+)/, /\*ngFor="let (\w+) of/, /\.each(?:_with_index)?\s+do\s*\|\s*(\w+)/, /\{\s*(\w+)\s+in\b/, /\{\s*(\w+)\s*->/, /\bfor\s*\((?:final|var)\s+(?:\w+\s+)?(\w+)\s+in\b/];
const ASKED = /(?:queryKey:\s*\[\s*|useQuery\(\s*\[\s*|useSWR\(\s*|useFetch\(\s*|useAsyncData\(\s*|fetch\(\s*|axios\.get\(\s*|\.from\(\s*)["'`](?:https?:\/\/[^/"'`]+)?\/?(?:(?:api|rest|v\d+)\/)*([\w-]+)/g;
const many = w => [w + 's', w.replace(/y$/, 'ies'), w].find(x => NOUN[x]);
function plainWord(text, m) {
  const t = text.slice(m.index, m.index + m[0].length + 60), row = ROW.map(re => re.exec(t)).find(Boolean), word = row && many(row[1].toLowerCase()); if (word) return word;
  const asked = new Set([...text.matchAll(ASKED)].map(a => a[1].replace(/-/g, '').toLowerCase()).filter(w => NOUN[w])); return asked.size === 1 ? [...asked][0] : '';
}
// every way a list is written out: React and Angular, Vue, Svelte, Blade, ERB, React Native
const LOOPS = [/([\w$.?!()[\]' |]*[\w$)\]])\s*\??\.(?:map|flatMap)\(\s*(?:async\s*)?(?:\(|\w+\s*=>|function)/g, /v-for="[^"]*?\s(?:in|of)\s+([\w$.?]+)/g, /\{#each\s+([\w$.?]+)/g, /@for(?:each|else)?\s*\(\s*(?:\w+\s+of\s+)?\$?([\w$.?]+)/g, /\*ngFor="let \w+ of ([\w$.?]+)/g, /@?([\w.]+)\.each(?:_with_index)?\s+do\b/g, /<(?:FlatList|SectionList|FlashList|LegendList)[^>]*?\bdata=\{([\w$.?]+)/g];
// the same for apps: SwiftUI, Jetpack Compose, Flutter
const APPLOOPS = {
  swift: [/\b(?:List|ForEach|Table)\(\s*(?:Array\(|0\s*\.\.<\s*)?\$?([\w$.?!]+)/g],
  kt: [/\bitems(?:Indexed)?\(\s*(?:(?:items|count)\s*=\s*)?([\w.?!]+)/g, /\b([\w.?!]+)\.forEach(?:Indexed)?\s*\{/g],
  dart: [/\bitemCount:\s*([\w.?!]+?)[?!]?\.length/g, /\bfor\s*\((?:final|var)\s+(?:\w+\s+)?\w+\s+in\s+([\w.?!]+)\)\s*(?:[A-Z]|\.\.\.)/g],
};
const APPS = ['swiftui', 'compose', 'flutter'], ext = p => p.split('.').pop(), isView = f => ({ swift: /\bsome View\b/, kt: /@Composable\b/, dart: /\bWidget\b/ }[ext(f.path)] || /./).test(f.text);
const rx = s => s.replace(/[$]/g, '\\$'), IN = '(?:[?!]?\\.(?:value|data|items|rows|results|list|current|edges|nodes|snapshot))?';
const EMPTY_NEAR = v => new RegExp('(?:!|not\\s+)\\s*(?:[\\w$]+[?!]?\\.)*' + v + IN + '\\??\\.length|\\b' + v + IN + '\\??\\.length\\s*(?:[=!]==?|[<>]=?|\\?(?!\\?)|&&|\\|\\|)|\\b' + v + '\\s*(?:\\?\\?|\\|\\|)\\s*\\[\\]\\s*\\)(?:\\.length|\\s*[<>=])|\\b' + v + IN + '[?!]?\\.(?:isEmpty|empty\\b|any\\?|blank\\?|none\\?|none\\(|present\\?|exists|isNotEmpty|isNullOrEmpty|ifEmpty)|\\b' + v + IN + '[?!]?\\.(?:length|size|count|itemCount|total)(?:\\(\\))?\\s*(?:[=!]=|[<>])|(?:isEmpty|is_empty|empty|count|size)\\(\\s*(?:[\\w$]+[?!]?\\.)*' + v + '\\b|\\b(?:has|no|any)_?' + v + '\\b|\\b(?:total|num)?_?' + v.replace(/s$/, '') + 's?_?(?:count|total)?\\s*(?:===?\\s*0|>\\s*0|<\\s*1)\\b|\\b' + v.replace(/s$/, '') + 's?_?empty\\b', 'i');
const EMPTY_ANY = /ListEmptyComponent|\{:else\}\s*(?!\s*\{)|@empty\b|@forelse|<[\w.-]*Empty\w*[\s/>]|EmptyState|empty-state|NoData|no-data|ContentUnavailableView|\b(?!EmptyView\b)\w*Empty\w*(?:View|Screen|Content|Placeholder|Widget|List|Page|State|Message)\s*[({]|\bis\s+[\w.]*Empty\b|\.Empty\s*->|\bcase\s+\.(?:empty|noResults)\b/;
const stem = s => s.replace(/s$/, '').replace(/ie$/, 'y');
// the same thing in other words
const ALSO = { 'cart-empty': /(?:cart|bag|basket)[^.<>\n]{0,24}\bempty|(?:nothing|anything) in (?:your|the) (?:cart|bag|basket)|empty[-_ ]?(?:shopping[-_ ]?)?(?:cart|bag|basket)/i, 'no-notifications': /all caught up|up to date|nothing new/i, 'no-messages': /inbox (?:zero|is empty)|empty[-_ ]?inbox|start (?:a|the|your)(?: \w+)? conversation|new conversation/i, 'no-team-members': /only one here|invite (?:your|the|a) (?:team|first|colleague|friend)|just you\b/i, 'no-results': /nothing (?:found|matches)|no (?:\w+ ){0,3}(?:results?|match(?:es|ing)?|found)\b|no[-_]?results/i, 'no-tasks': /nothing to do|all done|no to-?dos/i, 'no-activity': /nothing (?:here|has happened|to show)|no recent/i };
const saidIn = words => { const l = [words].flat().map(stem), w = '(?:' + l.join('|') + ')', W = '(?:' + l.map(s => s[0].toUpperCase() + s.slice(1)).join('|') + ')', one = new RegExp('\\b(?:no|any|zero|first|without|empty)[\\s_-]+(?:[a-z\'’]+[\\s_-]+){0,2}' + w + '|\\b' + w + '\\w*[\\s._-]*(?:(?:is|are)[\\s_-]+)?(?:currently[\\s_-]+)?(?:empty|none)\\b', 'i'), two = new RegExp('(?:^|[^A-Za-z]|has|Has)(?:[Nn]o|[Aa]ny|[Ff]irst|[Ee]mpty)(?:[A-Z][a-z]+)?' + W, 'm'); return { test: t => one.test(t) || two.test(t), exec: t => one.exec(t) || two.exec(t) }; };
const ROWS = Object.fromEntries(LISTS.trim().split('\n').map(l => l.split(': ')).map(([s, w]) => [s, w.split(' ')]));
// an add button beside the list
const ADDS = /<(?:Add|Create|New|Invite|Upload)[A-Z]\w*|["'`>]\s*\+?\s*(?:Add|Create|New|Invite|Upload)\s+(?:an?|new|another|your|the|people|\w+)\b/;
// choices, tabs, labels and lines of a chart are not a list on a page
const PICK = /^(?:\w*(?:option|optgroup|selectitem|menuitem|comboboxitem|commanditem|radiogroupitem|radioitem|togglegroupitem|togglebutton|tabstrigger|tabscontent|tabpanel|skeleton|avatar|badge|chip|marker|breadcrumbitem|paginationitem|step|swiperslide|carouselitem)|\w*(?:span|segment|baritem|datacolumn)|tab|tag|pill|route|screen|th|col|tablehead|tablecolumn|path|circle|rect|line|g|bar|area|cell|pie|polyline|legenditem)$/, HEAD = /^(?:meta|link|script|style|source|url|loc)$/;
const pick = n => PICK.test(n.replace(/[-.:]/g, '').toLowerCase()) || HEAD.test(n);
const TAG = /(?:^|[\s(>{?:&|,=[`"'])<([A-Za-z][\w.:-]*|(?=>))/;

/* ---------- everything else: need = the app can get there, has = somebody thought of it ---------- */
const WENT_WRONG = /\berr(?:or)?s?\b|\w(?:Error|Err|Failed|Failure)\b|\berror\w|invalid|snack_?bar|\.alert\(|toast|\bcatch\b/i;
const CARD = /confirmPayment\(|confirmCardPayment\(|confirmSetup\(|<PayPalButtons|snap\.pay\(|new Razorpay\(|launchBillingFlow\(|InAppPurchase\.instance|\bproduct\.purchase\(|\.presentPaymentSheet\(|\bPaymentSheet\(/, HOSTED = /checkout\.sessions\.create\(|stripe\w*[?!]?\.redirectToCheckout\(/;
const CALLS = /(?<![.\w$])fetch\(|\$fetch\(|\bhttp\.(?:get|post|put)\(|\b_?dio\.\w+\(|\baxios(?:\.\w+)?\(|\bky\.\w+\(|\bapi\.(?:get|post)\(|\buseQuery\(|\buseSWR\(|\bsupabase\s*\.from\(|URLSession\.shared|\bAF\.request\(|Retrofit\.Builder\(/, INSTALLED = /serviceWorker\.register\(|registerSW\(/;
const RULES = [
  // the page of Stripe or Paddle says itself that a card was declined, so only an own card form counts; its answer is often shown as it comes
  { state: 'payment-failed', title: 'Payment failed', group: 'Money', why: 'People pay here, and nothing tells them what to do when the card is declined.', need: CARD, has: /(?:payment|card|charge|checkout|purchase)[\s\S]{0,60}?(?:fail|declin|unsuccess|denied|didn.t go through|could not be)/i, here: WENT_WRONG },
  { state: 'payment-received', title: 'Payment received', group: 'Money', why: 'After paying, people want to see that it worked.', need: new RegExp(CARD.source + '|' + HOSTED.source), has: /(?:payment|order|purchase|subscription)[\s\S]{0,60}?(?:success(?!_?url)|complete|confirmed|received|thank)|thank you for (?:your|the)|\/(?:success|thank-?you)\b|[?&](?:success|paid|upgraded)=/i, maybe: f => !CARD.test(f.text), or: 'After paying, people come back from the payment page. Does this page say that it worked?', at: /success_?url/i },
  { state: 'upload-failed', title: 'Upload failed', group: 'Files', why: 'Files are uploaded here, and nothing says so when it goes wrong.', need: /type=["']file["']|useDropzone\(|<UploadDropzone|<UploadButton|<Dropzone|new Uppy\(|expo-(?:image|document)-picker|launchImageLibrary|\bPhotosPicker\(|ImagePicker\(\)|FilePicker\.platform|ActivityResultContracts\.(?:PickVisualMedia|GetContent)/, only: /FormData|\bupload\w*\(|\.put\(|putObject|fetch\(|axios|multipart|mutate(?:Async)?\(|enctype/i, has: /(?:upload|file|image|photo|avatar)[\s\S]{0,60}?(?:fail|error|could not|couldn.t|unable|reject|try again|invalid)/i, here: WENT_WRONG },
  { state: 'file-too-big', title: 'File too big', group: 'Files', why: 'Any file can be chosen, however large it is.', need: /type=["']file["']|useDropzone\(|<UploadDropzone|<UploadButton|<Dropzone/, only: /FormData|\bupload\w*\(|\.put\(|putObject|fetch\(|axios|multipart|mutate(?:Async)?\(|enctype/i, has: /maxSize|max_size|maxFileSize|fileSize|file\.size|\.size\s*>|too (?:big|large)|size limit|FileTooLarge|sizeLimit|\d+ ?[MK]B\b|(?:file|image|mimes?)[^\n]{0,80}\bmax:\d|limits:\s*\{/i },
  { state: 'wrong-password', title: 'Wrong password', group: 'Accounts', why: 'People sign in here, and there are no words for a wrong password.', need: /type=["']password["']|secureTextEntry|\bSecureField\([^)\n]*pass|PasswordVisualTransformation|obscureText:/i, only: /\blog[-_ ]?in\b|\bsign[-_ ]?in\b|\blogin|signin/i, path: 1, has: /(?:invalid|wrong|incorrect|do(?:es)? ?n.t match|didn.t match|not match)[\s\S]{0,40}?(?:password|credential|email|login|account)|(?:password|credential)s?[\s\S]{0,40}?(?:invalid|wrong|incorrect|do(?:es)? ?n.t match|not match)|CredentialsSignin|INVALID_(?:LOGIN|PASSWORD|CREDENTIAL)/i, here: WENT_WRONG },
  { state: 'session-expired', title: 'Session expired', group: 'Accounts', why: 'When a session ends, people land on the sign-in page. Does it say why?', need: /\b(?:redirect|push|replace|navigate|navigateTo|goto)\(\s*(?:new URL\(\s*)?["'`][^"'`\s]{0,40}(?:log-?in|sign-?in)\b/i, after: /![\w.?]{0,40}(?:session|user|auth\w*|token|logged_?in|signed_?in|userId|me|data)\b|=== ?null|unauthenticated|=== 401/i, never: /(?:sign|log)(?:ged|ed)?-?_?out/i, has: /(?:session|token|login)[\s\S]{0,40}?(?:expire|timed? ?out|invalid)|signed (?:you )?out|logged (?:you )?out|sign in again|log in again/i, maybe: () => true },
  { state: 'no-access', title: 'No access', group: 'Accounts', why: 'Not everybody may see this page. What do the others see?', need: /\b(?:session|user|currentUser|current_user|auth\w*|viewer|me|membership)\b[\w.?!()]*\.role\s*[!=]==?|\bisAdmin\b|hasPermission\(|canAccess\(|requireRole\(|\brequire\w*Admin\(/, only: /\bredirect\(|notFound\(|return null|navigate\(|router\.(?:push|replace)\(|throw\b/, has: /(?:do ?n.t|do not|no|not|without) (?:have )?(?:access|permission|allowed)|not (?:authorized|authorised|permitted|allowed)|unauthori[sz]ed|forbidden|access[-_ ]?denied|permission[-_ ]?denied|insufficient|only (?:\w+ ){1,2}(?:can|may)\b|no-?access/i, maybe: () => true },
  { state: 'camera-blocked', title: 'Camera blocked', group: 'Device', why: 'The app asks for the camera, and does not help when it is blocked.', need: /getUserMedia\(\s*\{[\s\S]{0,80}?video|useCameraPermissions\(|<CameraView|<Webcam|AVCaptureDevice\.requestAccess|permission\.CAMERA|availableCameras\(\)|Permission\.camera/, has: /NotAllowedError|PermissionDenied|shouldShowR(?:equestPermissionR)?ationale|openAppSettings|isPermanentlyDenied|openSettingsURLString|(?:camera|permission|access)[\s\S]{0,60}?(?:block|denied|deny|not granted|allow|grant|enable)/i },
  { state: 'location-not-found', title: 'Location not found', group: 'Device', why: 'The app asks for the location, and has no answer when there is none.', need: /geolocation\.(?:getCurrentPosition|watchPosition)\(|expo-location|getCurrentPositionAsync\(|CLLocationManager\(|FusedLocationProviderClient|Geolocator\.getCurrentPosition/, has: /PERMISSION_DENIED|POSITION_UNAVAILABLE|LocationPermission\.denied|case \.(?:denied|restricted)|(?:location|position|geolocation)[\s\S]{0,60}?(?:denied|unavailable|not found|could not|couldn.t|unable|fail|error|enable|allow)/i },
  { state: 'something-went-wrong', title: 'Something went wrong', group: 'Data', why: 'Data comes from a server, and nothing shows when it does not arrive.', need: /URLSession\.shared|\bAF\.request\(|Retrofit\.Builder\(|package:(?:http|dio)\//, has: /["'>][^"'<\n]{0,60}(?:went wrong|try again|retry|could ?n.t (?:load|get|reach|connect)|(?:failed|unable) to (?:load|fetch|get)|error (?:loading|occurred))|snapshot\.hasError|\.alert\([^)]*rror|is [\w.]*(?:Error|Failure)\b/i },
  { state: 'offline', title: 'No connection', group: 'Device', why: 'This app needs the network, and says nothing when the connection is gone.', need: CALLS, when: kind => ['native', 'swiftui', 'compose', 'flutter'].includes(kind), has: /navigator\.onLine|NetInfo|NWPathMonitor|notConnectedToInternet|networkConnectionLost|ConnectivityManager|connectivity_plus|SocketException|UnknownHostException|isConnected|useNetwork|\boffline\b|no (?:internet|connection)|connection lost|network error/i, maybe: (f, done) => done.has('something-went-wrong'), or: 'This app needs the network. Does it say so when the connection is gone?' },
  { state: 'offline', title: 'No connection', group: 'Device', why: 'People can install this app. Does it say so when the connection is gone?', need: INSTALLED, has: /navigator\.onLine|\boffline\b|no (?:internet|connection)|connection lost|network error/i, maybe: () => true },
  { state: 'limit-reached', title: 'Limit reached', group: 'AI', why: 'The assistant has limits, and nothing explains them when they are reached.', id: 'ai-limit-reached', need: /\buseChat\(|streamText\(|chat\.completions\.create|messages\.(?:create|stream)\(|generateText\(/, has: /rate.?limit|too many requests|\b429\b|quota|out of (?:credits|messages|tokens)|limit reached|usage limit|credits? (?:left|remaining)|upgrade to continue/i, maybe: f => WENT_WRONG.test(f.text), or: 'The assistant has limits. What do people see when they are reached?' },
  { state: 'thinking', title: 'It is thinking', group: 'AI', why: 'An answer takes seconds, and nothing shows that the assistant is at work.', id: 'ai-thinking', need: /\buseChat\(|chat\.completions\.create|messages\.stream\(/, has: /isLoading|isPending|isStreaming|status\s*[!=]==?\s*["'](?:submitted|streaming|loading)|thinking|typing|generating|<\w*(?:Loader|Spinner|Dots|Shimmer|Skeleton)/i },
];

/* the page for a wrong address: one for the whole app, or only in one part of it */
const LOST = { next: [/(?:^|\/)app\/(.*\/)?not-found\.[jt]sx?$/, /(?:^|\/)pages\/(?:404|_error)\.[jt]sx?$|(?:^|\/)app\/global-not-found\.[jt]sx?$/], svelte: [/(?:^|\/)routes\/(.*\/)?\+error\.svelte$/], nuxt: [null, /(?:^|\/)error\.vue$/], astro: [null, /(?:^|\/)pages\/404\.(?:astro|md|mdx|html)$/], laravel: [null, /errors\/404\.blade\.php$|(?:^|\/)(?:404|not-?found)\.(?:vue|[jt]sx|svelte)$/i] };

// the text of a call, from the bracket at i to its partner
function call(t, i) { let d = 0; const end = Math.min(t.length, i + 9000); for (let k = i; k < end; k++) { const c = t.charCodeAt(k); if (c === 40) d++; else if (c === 41 && !--d) return t.slice(i, k + 1); } return t.slice(i, Math.min(end, i + 2500)); }

// comments say what somebody plans, not what the app does; blanks keep every line where it was
const blank = s => s.replace(/[^\n]/g, ' '), noComments = (t, e) => t.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|\{\{--[\s\S]*?--\}\}/g, blank).replace(e === 'erb' ? /<%#.*?%>/g : /(^|[\s;,{}()])\/\/[^\n]*/g, (m, a = '') => (typeof a === 'string' ? a : '') + blank(m.slice(typeof a === 'string' ? a.length : 0)));

export function check(files) {
  const src = files.filter(f => READ.test(f.path) && !SKIP.test(f.path) && f.text.length < 6e5), manifests = files.filter(f => /(^|\/)(package\.json|composer\.json|pubspec\.yaml)$/.test(f.path) && !/node_modules|vendor|(?:^|\/)examples?\//.test(f.path)), manifest = manifests.map(f => f.text).join('\n');
  // $order->items reads like order.items from here on, the length of every line stays the same
  const code = src.filter(f => !/\.json$/.test(f.path)).map(f => ({ path: f.path, text: noComments(f.text, ext(f.path)) })).map(f => ext(f.path) === 'php' ? { path: f.path, text: f.text.replace(/\?->/g, ' ?.').replace(/->/g, ' .').replace(/(\w) \.(?=\w)/g, '$1.') } : f), view = code.filter(f => /\.(tsx|jsx|vue|svelte|astro|php|erb|html|js|dart|swift|kt)$/.test(f.path) && isView(f)), all = code.map(f => f.text).join('\n');
  const lineOf = (t, i) => { let n = 1; for (let k = t.indexOf('\n'); k >= 0 && k < i; k = t.indexOf('\n', k + 1)) n++; return n; }, open = new Map(), done = new Map();
  const add = (state, title, why, group, f, i, id, maybe) => { const o = open.get(state) || { state, id: id || state, title, why, group, places: [], ...(maybe ? { maybe: true } : {}) }; if (f && !o.places.some(p => p.path === f.path)) o.places.push({ path: f.path, line: lineOf(f.text, i) }); open.set(state, o); };

  /* which framework, and does it have its own "not found" and "error" page */
  const kindOf = text => { const dep = n => new RegExp('"' + n + '"\\s*:').test(text); return dep('next') ? 'next' : dep('nuxt') ? 'nuxt' : dep('@sveltejs/kit') ? 'svelte' : dep('astro') ? 'astro' : dep('@angular/core') ? 'angular' : /laravel\/framework/.test(text) ? 'laravel' : dep('expo') || dep('react-native') ? 'native' : dep('react-router-dom') || dep('react-router') || dep('@remix-run/react') || dep('@tanstack/react-router') ? 'router' : dep('vue-router') ? 'vue' : /^\s*sdk:\s*flutter/m.test(text) ? 'flutter' : ''; }, plain = text => /"react"\s*:/.test(text) ? 'react' : /"vue"\s*:/.test(text) ? 'vue' : '';
  // a repository with several apps: the one with the most code counts, not its docs
  const apps = manifests.map(f => ({ dir: f.path.replace(/[^/]*$/, ''), kind: kindOf(f.text), n: 0 })).filter(a => a.kind).sort((a, b) => b.dir.length - a.dir.length); for (const f of view) { const a = apps.find(a => f.path.startsWith(a.dir)); if (a) a.n++; }
  const main = apps.sort((a, b) => b.n - a.n)[0], own = main ? files.filter(f => f.path.startsWith(main.dir)) : files, shows = e => code.filter(f => ext(f.path) === e && isView(f)).length, kind = main?.kind || plain(manifest) || (shows('swift') > shows('kt') ? 'swiftui' : shows('kt') ? 'compose' : '');
  const NAME = { next: 'Next.js', nuxt: 'Nuxt', svelte: 'SvelteKit', astro: 'Astro', angular: 'Angular', laravel: 'Laravel', native: 'React Native', router: 'React', vue: 'Vue', react: 'React', swiftui: 'SwiftUI', compose: 'Jetpack Compose', flutter: 'Flutter' }, app = APPS.includes(kind) || kind === 'native';
  const lost = 'A wrong address shows the plain page of ' + (NAME[kind] || 'the server') + '.', broke = { router: 'When a page crashes, the whole screen turns white.', react: 'When a page crashes, the whole screen turns white.', vue: 'When a page crashes, a part of it stays blank and nothing says why.', angular: 'When a page crashes, a part of it stays blank and nothing says why.', native: 'When a screen crashes, the app closes without a word.' }[kind] || 'When a page crashes, people see the plain error of ' + (NAME[kind] || 'the browser') + '.';
  if (LOST[kind]) {
    const [deep, whole] = LOST[kind], parts = deep ? own.map(f => [f, deep.exec(f.path)]).filter(([, m]) => m).map(([f, m]) => [f, m[1] || '']) : [];
    // app/[locale]/ and app/(shop)/ with a page for every other address below them count as the whole app
    const everywhere = parts.some(([f, p]) => !p || /^(?:\([^)]*\)\/)?\[(?:locale|lang|lng|language)\]\/$/.test(p) || files.some(x => x.path.startsWith(f.path.replace(/[^/]*$/, '')) && /^\[\[?\.{3}[^/]*\/(?:\+?page)\b/.test(x.path.slice(f.path.replace(/[^/]*$/, '').length))));
    if (whole && own.some(f => whole.test(f.path)) || everywhere) done.set('page-not-found', 'Page not found');
    else if (parts.length) { for (const [f] of parts) add('page-not-found', 'Page not found', 'Only one part of the app has a page for this. Everywhere else a wrong address shows the plain page of ' + NAME[kind] + '.', 'Whole app', { path: f.path, text: '' }, 0); }
    else add('page-not-found', 'Page not found', lost, 'Whole app');
  } else if ((kind === 'router' || kind === 'vue' || kind === 'angular') && /createBrowserRouter|<Routes|createRouter|routes\.ts|createRootRoute|provideRouter|RouterModule/.test(all)) (/path\s*[:=]\s*\{?["'`](?:\/?\*|\*\*|\/?:\w+\(\.\*\)\*?)|notFoundComponent|defaultNotFound|NotFound/.test(all) || files.some(f => /(^|\/)routes\/(\$|\[\.\.\.)/.test(f.path)) ? done.set('page-not-found', 'Page not found') : add('page-not-found', 'Page not found', 'A wrong address shows an empty page.', 'Whole app'));
  const boundary = /ErrorBoundary|componentDidCatch|onErrorCaptured|errorHandler\s*=|errorComponent|errorElement|captureRouterTransitionStart|ErrorHandler\b/.test(all) || files.some(f => /(^|\/)(error|global-error|_error|500|\+error)\.(tsx|jsx|ts|js|vue|svelte|astro|blade\.php)$/.test(f.path) && !/components\//.test(f.path));
  if (kind && !APPS.includes(kind) && kind !== 'astro' && kind !== 'laravel') (boundary ? done.set('something-went-wrong', 'Something went wrong') : add('something-went-wrong', 'Something went wrong', broke, 'Whole app'));

  /* lists that can be empty */
  const LOADED = /\bawait\b|use(?:Lazy)?(?:Query|Fetch|SWR|AsyncData|LoaderData|Selector)\b|(?<![.\w$])fetch\(|view_?model|ui_?state|createResource|StreamBuilder|FutureBuilder|@Query\b/i, literal = new Set([...all.matchAll(/\b(\w+)\s*(?::[^=\n]{0,80})?[=:]\s*(?:(?:ref|reactive|shallowRef|\$state|signal|computed)(?:<[^;\n]{0,80}?>)?\(\s*(?:\(\)\s*=>\s*)?)?\[\s*(?:\{|["'`]|[A-Z]\w*\()/g)].map(m => m[1].toLowerCase()).concat([...all.matchAll(/\[\s*(\w+)\s*,[^\]\n]*\]\s*=\s*(?:React\.)?useState(?:<[^;\n]*?>)?\(\s*\[\s*(?:\{|["'`])/g)].map(m => m[1].toLowerCase())));
  const seen = new Map(), given = new Set([...all.matchAll(/export\s+(?:const|let)\s+(\w+)\s*(?::[^=\n]+)?=\s*\[(?!\s*\])/g)].map(m => m[1]));      // given: lists written out in a file of their own
  for (const f of view) {
    if (ext(f.path) === 'astro' && !/\bfetch\(|prerender\s*=\s*false/.test(f.text) || /(?:^|\/)(?:debug|dev-?tools|developer|playground|demos?|style-?guide)\//i.test(f.path)) continue;
    const t = f.text, e = ext(f.path), fixed = new Set([...t.matchAll(/(?:const|let|var|final|val)\s+(?:List(?:<[^=\n]*>)?\s+)?(\w+)\s*(?::[^=\n]+)?=\s*(?:const\s*)?(?:\[(?!\s*\])|(?:persistentL|l)istOf\((?!\s*\)))/g)].map(m => m[1])), general = EMPTY_ANY.test(t), rows = [];
    // names that this file imports, each with the address of the import
    const from = new Map(); for (const m of t.matchAll(/import\s+(?:type\s+)?([\w$*{},\s]+?)\s+from\s*["']([^"']+)["']/g)) for (const n of m[1].match(/[\w$]+/g) || []) from.set(n, m[2]);
    for (const re of [...LOOPS, ...(APPLOOPS[e] || [])]) for (const m of t.matchAll(re)) {
      const js = /\.(?:map|flatMap)\(/.test(m[0]), at = js ? m.index + m[0].search(/\.(?:map|flatMap)\(/) + m[0].slice(m[0].search(/\.(?:map|flatMap)\(/)).indexOf('(') : m.index + m[0].length, body = js ? call(t, at) : t.slice(at, at + 1500);
      const params = js ? (/^\(\s*(?:async\s*)?(?:function\s*)?\(?([^=]*?)\)?\s*(?:=>|\{)/.exec(body)?.[1] || '').match(/\w+/g) || [] : [ROW.map(re => re.exec(t.slice(m.index, m.index + m[0].length + 80))).find(Boolean)?.[1]].filter(Boolean);
      rows.push([m.index, js ? at + body.length : Infinity, params]);
      // only what is drawn: orders.map(o => o.id) is no list on a page
      if (js && /^\(\s*(?:async\s*)?\(?[^)=]*\)?\s*=>\s*\(\s*\{/.test(body)) continue;
      let tag = ''; if (e === 'dart' && js) { tag = /\b([A-Z]\w*)\(/.exec(body)?.[1]; if (!tag) continue; } else if (js) { let b = body, x; while ((x = TAG.exec(b)) && /^(?:|Fragment|React\.Fragment|template|Suspense)$/.test(x[1])) b = b.slice(x.index + x[0].length); if (!x) { if (!/\bh\(|createElement\(|\bhtml`/.test(body)) continue; } else tag = x[1]; }
      else if (/^v-for|^\*ngFor/.test(m[0])) tag = /<([A-Za-z][\w.:-]*)[^<]*$/.exec(t.slice(Math.max(0, m.index - 600), m.index))?.[1] || ''; else if (!APPLOOPS[e]) tag = TAG.exec(body)?.[1] || '';
      if (tag && pick(tag)) continue;
      const raw = m[1].trim(), inside = /Object\.(?:entries|values|keys)\(\s*([\w$.?]+)\s*(?:\?\?\s*\{\}\s*)?\)\s*$/.exec(raw); if (!inside && /Object\.(?:entries|values|keys|fromEntries)\(/.test(raw)) continue;
      const chain = (inside ? inside[1] : raw).replace(/\([^()]*\)/g, '').split(/\?\?|\|\|/)[0].trim().split(/\s+/).pop().split(/[^\w$]+/).filter(Boolean), last = chain[chain.length - 1]; if (!last || fixed.has(last) || /^[A-Z][A-Z_0-9]+$/.test(last) || APPLOOPS[e] && /^(?:allCases|entries|values)$/.test(last)) continue;
      const low = last.toLowerCase().replace(/_/g, ''), key = NOUN[low] ? last : PLAIN.test(last) && (low !== 'value' || chain.length > 1) ? [...chain.slice(0, -1)].reverse().find(w => NOUN[w.toLowerCase().replace(/_/g, '')]) || plainWord(t, m) : ''; if (!key || fixed.has(key) || given.has(last) && from.has(last)) continue;
      const word = key.toLowerCase().replace(/_/g, ''), state = NOUN[word]; if (MEANS[word] && !MEANS[word].test(t.slice(Math.max(0, m.index - 1500), m.index) + body)) continue;
      // read from a constants or content file, or written by the team itself: fixed things, never an empty list
      if (/constant|config|content|(?:^|\/)data(?:\/|$)|mock|static|site\b/.test(from.get(key) || '') || (word === 'posts' || word === 'products' || word === 'reviews' || word === 'events' || word === 'courses' || word === 'videos' || word === 'episodes') && (WRITTEN.test(f.path) || WRITTEN.test(t))) continue;
      if (literal.has(key.toLowerCase()) && !LOADED.test(t) || word === 'files' && /type=["']file["']|useDropzone|getInputProps|getRootProps/.test(t) || NOT[word]?.test(f.path + '\n' + t.slice(Math.max(0, m.index - 400), m.index) + body)) continue;
      const first = chain[0], parent = chain[chain.indexOf(key) - 1]; if (rows.some(([a, b, names]) => m.index > a && m.index < b && names.includes(first))) continue;      // a list inside a row of another list
      const part = parent && !HOLDS.test(parent) && !NOUN[parent.toLowerCase()]; if (part && PART.test(word)) continue;
      const near = new RegExp(EMPTY_NEAR(rx(key)).source + (last !== key ? '|' + EMPTY_NEAR(rx(last)).source : ''), 'i');
      const doubt = part ? 'part' : /^(?:members|users|teammates|collaborators|memberships)$/.test(word) ? 'people' : word === 'messages' && /conversation|chat|thread|detail/i.test(f.path) ? 'talk' : ADDS.test(t) ? 'adds' : new RegExp('\\{\\s*(?:[\\w$]+[?!]?\\.)*' + rx(key) + '\\??\\.length\\s*\\}|\\\\\\((?:\\w+\\.)*' + rx(key) + '\\.count\\)').test(t) ? 'zero' : '';
      (seen.get(state) || seen.set(state, []).get(state)).push({ f, i: m.index, key, doubt, here: general || near.test(t) || saidIn(word).test(t) });
    }
  }
  const viewText = seen.size ? view.map(f => f.path + '\n' + f.text).join('\n') : '', ONE = /^(?:inbox|cart|basket|wishlist|watchlist|todolist|activity|activitylog|auditlog|timeline|feed|staff)$/;
  // the names under which other files use this one: its components, or the name of a partial
  const gives = f => { const p = f.path.split('/'), base = p.pop().replace(/\.(?:blade\.php|html\.erb|\w+)$/, '').replace(/^_/, ''), own = /^(?:index|\+?page|\+?layout|show|edit|list)$/.test(base) ? p.pop() || base : base; return [...f.text.matchAll(/\b(?:function|const|class|struct|fun)\s+([A-Z]\w+)/g)].map(m => m[1]).concat(own, own.replace(/(?:^|[-_])(\w)/g, (m, c) => c.toUpperCase())).filter(n => n.length > 3); };
  for (const [state, hits] of seen) {
    // the answer can also stand in another file: in the words of the app, or in the parent that asks before it shows the list
    const words = [...new Set(hits.map(h => h.key))]; if (saidIn(ROWS[state]).test(viewText) || ALSO[state]?.test(viewText)) { done.set(state, TITLE[state]); continue; }
    for (const h of hits) if (!h.here) { const ask = EMPTY_NEAR(rx(h.key)), who = view.filter(g => g !== h.f && ask.test(g.text)), names = who.length ? gives(h.f) : []; if (who.some(g => names.some(n => g.text.includes(n)))) h.here = true; else if (who.length) SMALL.test(h.key.toLowerCase()) ? h.here = true : h.doubt ||= 'else'; }
    const left = hits.filter(h => !h.here); if (!left.length) { done.set(state, TITLE[state]); continue; }
    const sure = left.filter(h => !h.doubt), use = sure.length ? sure : left.filter(h => h.doubt === left[0].doubt), k = use[0].key, w = k.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase(), none = ONE.test(k.toLowerCase()) ? `When the ${w} is empty` : `When there are no ${w}`, page = app ? 'screen' : 'page';
    const why = { '': `${none}, this list stays blank.`, else: `${none}, this list stays blank. Another part of the app has an answer.`, part: `${none} yet, this part stays blank.`, adds: `${none}, people see a button and no word about it.`, people: 'When nobody else has joined yet, nothing here says so.', talk: `A new conversation begins empty. Does this ${page} say something then?`, zero: `${none}, people see a zero and nothing else.` }[use[0].doubt];
    for (const h of use) add(state, TITLE[state], why, 'Lists', h.f, h.i, '', !sure.length);
  }
  /* search without an answer for "nothing found" */
  const find = /type=["']search["']|placeholder=\{?["'`](?:Search|Find)\b|<SearchInput|<SearchBar|role=["']search["']|\.searchable\(|\b(?:Docked)?SearchBar\(|\bSearchDelegate\b|\bSearchAnchor\b/i, nothing = /ContentUnavailableView\.search|no (?:\w+ ){0,3}(?:results?|match(?:es|ing)?|found)|nothing (?:found|here|match)|not find any|0 results|CommandEmpty|noResults|no[-_]results|found for|try (?:another|a different) (?:word|search|term)/i, filters = /\.filter\(|\.includes\(|\.contains\(|searchParams|[?&](?:q|query|search|keyword)=|useDeferredValue|debounce|onSearch|onQueryChange|queries|\.where\b|\.searchable\(|SearchDelegate|SearchAnchor|SearchBar\(/i;
  if (find.test(all)) { if (nothing.test(all)) { done.set('no-results', 'No results'); open.delete('no-results'); } else { const l = view.map(f => [f, f.text.search(find)]).filter(h => h[1] >= 0), sure = l.filter(([f]) => filters.test(f.text)); if (l.length) open.delete('no-results'); for (const [f, i] of sure.length ? sure : l) add('no-results', 'No results', 'People can search here, and nothing tells them when there is no match.', 'Search', f, i, '', !sure.length); } }
  /* data that does not arrive */
  if (!open.has('something-went-wrong') && /\buseQuery\(|\buseSWR\(|\buseInfiniteQuery\(|\buseFetch\(|\buseAsyncData\(/.test(all) && !/throwOnError|QueryCache\(\s*\{[\s\S]{0,80}onError|interceptors\.response/.test(all)) {
    const l = view.map(f => [f, f.text.search(/\b(?:useQuery|useSWR|useInfiniteQuery|useFetch|useAsyncData)\(/)]).filter(([f, i]) => i >= 0 && !/queryCollection|queryContent/.test(f.text) && !/(?:const|function)\s+use[A-Z]\w*[^\n]*(?:\n[^\n]*){0,2}$/.test(f.text.slice(Math.max(0, i - 200), i))), bad = l.filter(([f]) => !/\b(?:isError|error|onError|catch)\b|NotFound|createError|\bv-else\b/.test(f.text)), good = l.length - bad.length;
    for (const [f, i] of bad.slice(0, 12)) add('something-went-wrong', 'Something went wrong', good ? 'Data is loaded here. What do people see when it does not arrive?' : 'Data is loaded here, and nothing shows when it does not arrive.', 'Data', f, i, '', good > 0);
    if (!bad.length && good) done.set('something-went-wrong', 'Something went wrong');
  }
  for (const r of RULES) {
    if (r.when && !r.when(kind, all, manifest)) continue;
    const hits = code.map(f => [f, r.after ? [...f.text.matchAll(new RegExp(r.need, 'gi'))].map(m => m.index).find(i => { const b = f.text.slice(Math.max(0, i - 260), i); return r.after.test(b) && !r.never.test(b); }) ?? -1 : f.text.search(r.need)]).filter(([f, i]) => i >= 0 && (!r.only || r.only.test(f.text) || r.path && r.only.test(f.path))); if (!hits.length) continue;
    if (r.has.test(all) || r.here && hits.some(([f]) => r.here.test(f.text))) { if (!r.maybe || r.has.test(all)) done.set(r.state, r.title); continue; }
    if (open.has(r.state)) continue;
    const doubt = !!r.maybe && hits.every(([f]) => r.maybe(f, done)); for (const [f, i] of hits.slice(0, 12)) add(r.state, r.title, doubt && r.or || r.why, r.group, f, r.at && f.text.search(r.at) >= 0 ? f.text.search(r.at) : i, r.id, doubt);
  }
  for (const s of open.keys()) done.delete(s);
  const order = ['Whole app', 'Data', 'Money', 'Search', 'Lists', 'Accounts', 'Files', 'AI', 'Device'];
  return { app: NAME[kind] || '', files: code.length, open: [...open.values()].sort((a, b) => !!a.maybe - !!b.maybe || order.indexOf(a.group) - order.indexOf(b.group) || b.places.length - a.places.length), done: [...done].map(([state, title]) => ({ state, title })) };
}
/** For people and agents who read a checklist instead of a scan. */
export const CHECKLIST = [['page-not-found', 'A wrong address'], ['something-went-wrong', 'A page crashes or data does not arrive'], ['no-results', 'A search or filter finds nothing'], ...Object.keys(TITLE).filter(s => s !== 'no-results').map(s => [s, 'A list is empty: ' + LISTS.match(new RegExp(s + ': (.*)'))[1].split(' ').slice(0, 3).join(', ')]), ...RULES.filter((r, i) => RULES.findIndex(x => x.state === r.state) === i && r.state !== 'something-went-wrong').map(r => [r.id || r.state, r.why])];
