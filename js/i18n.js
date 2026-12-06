/* i18n.js — bilingual dictionary (fa default RTL, en LTR) + helpers.
   Environment-safe for Node-based checks: browser globals are guarded. */
const fa = {
  'app.tagline': 'مرکز فرماندهی مدل‌های هوش مصنوعی',
  'brand.sub': 'استودیوی فرمان هوش مصنوعی',

  'nav.home': 'خانه', 'nav.hub': 'مرکز مدل‌ها', 'nav.chat': 'گفت‌وگو', 'nav.prompts': 'پرامپت‌ها',
  'nav.optimizer': 'بهینه‌ساز', 'nav.benchmark': 'بنچمارک', 'nav.debate': 'مناظره', 'nav.routing': 'مسیریاب',
  'nav.monitor': 'پایش', 'nav.history': 'تاریخچه', 'nav.settings': 'تنظیمات', 'nav.about': 'درباره',
  'nav.local': 'مدل‌های محلی', 'nav.more': 'بیشتر',

  'common.search': 'جست‌وجو…', 'common.save': 'ذخیره', 'common.cancel': 'انصراف', 'common.delete': 'حذف',
  'common.edit': 'ویرایش', 'common.close': 'بستن', 'common.ok': 'تأیید', 'common.copy': 'کپی',
  'common.copied': 'کپی شد', 'common.export': 'خروجی', 'common.exported': 'خروجی گرفته شد',
  'common.import': 'ورودی', 'common.imported': 'ورودی شد', 'common.loading': 'در حال بارگذاری…',
  'common.error': 'خطا', 'common.empty': 'فعلاً چیزی اینجا نیست.', 'common.unknown': 'نامشخص',
  'common.run': 'اجرا', 'common.stop': 'توقف', 'common.send': 'ارسال', 'common.time': 'زمان',
  'common.kind': 'نوع', 'common.provider': 'سرویس‌دهنده',
  'common.deleted': 'حذف شد', 'common.saved': 'ذخیره شد',

  'theme.dark': 'تیره', 'theme.light': 'روشن',
  'lang.switched': 'زبان تغییر کرد',
  'net.online': 'آنلاین', 'net.offline': 'آفلاین', 'net.back': 'اتصال برقرار شد',
  'sw.checking': 'بررسی به‌روزرسانی…', 'sw.na': 'Service Worker در دسترس نیست', 'sw.ready': 'نسخهٔ جدید آماده است — صفحه را دوباره باز کنید',

  'sec.title': 'شفافیت امنیتی: کلیدهای API',
  'sec.body': 'این برنامه کاملاً در مرورگر اجرا می‌شود و هیچ سرور backend ندارد. کلیدهای API فقط روی همین دستگاه (localStorage) ذخیره می‌شوند و مستقیماً از مرورگر شما به سرویس‌دهندهٔ انتخابی ارسال می‌شوند. هیچ کلیدی به سرور دیگری فرستاده یا در لاگی ثبت نمی‌شود؛ با این حال امنیت در سطح یک backend امن وجود ندارد و هرکس به مرورگر باز شما دسترسی داشته باشد می‌تواند داده‌های ذخیره‌شده را ببیند.',
  'sec.body2': 'پیشنهاد: از کلیدهای آزمایشی/رایگان استفاده کنید، سقف هزینه بگذارید و از ذخیرهٔ کلیدهای حساس روی دستگاه مشترک پرهیز کنید.',
  'sec.ack': 'متوجه شدم',

  'home.welcome': 'خوش آمدید',
  'home.providersReady': 'سرویس فعال', 'home.providersKeys': 'کلید ذخیره‌شده',
  'home.modelsLive': 'مدل در فهرست زنده', 'home.storage': 'حجم داده',
  'home.device': 'قابلیت‌های دستگاه', 'home.deviceNote': 'مدل‌های محلی به WebGPU نیاز دارند؛ روی دستگاه‌های ناسازگار به‌طور صادقانه علامت داده می‌شوند.',
  'home.checklistTitle': 'شروع سریع',
  'home.step1': '۱. افزودن کلید API یک سرویس‌دهنده',
  'home.step2': '۲. تست اتصال (واقعی)',
  'home.step3': '۳. انتخاب مدل از مرکز مدل‌ها',
  'home.step4': '۴. شروع گفت‌وگو',
  'home.recent': 'فعالیت اخیر',

  'hub.title': 'مرکز مدل‌ها',
  'hub.desc': 'کشف مدل‌های محلی (بدون کلید)، رایگان با کلید، و تجاری — همه با فهرست زنده و تاریخ راستی‌آزمایی، بدون هیچ دادهٔ ساختگی.',
  'hub.tab.local': 'محلی (بدون کلید)', 'hub.tab.free': 'رایگان با کلید', 'hub.tab.paid': 'تجاری', 'hub.tab.open': 'وزن باز',
  'hub.device': 'قابلیت‌های دستگاه', 'hub.webgpuOk': 'پشتیبانی می‌شود', 'hub.webgpuNo': 'پشتیبانی نمی‌شود',
  'hub.ram': 'حافظه', 'hub.localNote': 'مدل‌های محلی با WebLLM (WebGPU) یا Transformers.js (WASM/WebGPU) در همین مرورگر اجرا می‌شوند؛ بارگیری اولیه از CDN انجام می‌شود.',
  'hub.needsWebGPU': 'نیاز به WebGPU', 'hub.maybeHeavy': 'احتمالاً سنگین است', 'hub.compatible': 'سازگار',
  'hub.size': 'حجم ≈', 'hub.license': 'مجوز', 'hub.load': 'بارگیری', 'hub.loaded': 'بارگیری شد', 'hub.notLoaded': 'بارگیری نشده',
  'hub.source': 'منبع', 'hub.fetchLive': 'دریافت زنده', 'hub.lastVerified': 'آخرین راستی‌آزمایی',
  'hub.modelsCount': 'مدل', 'hub.noResults': 'چیزی یافت نشد.', 'hub.free': 'رایگان', 'hub.tier3': 'تجاری',
  'hub.chat': 'گفت‌وگو', 'hub.requireKey': 'کلید لازم است', 'hub.freeSource': 'فهرست زندهٔ مدل‌های رایگان OpenRouter',
  'hub.paidSource': 'فهرست زندهٔ مدل‌های تجاری OpenRouter', 'hub.openTitle': 'مدل‌های متن‌باز پرطرفدار (Hugging Face)',
  'hub.openNote': 'فهرست زنده از API عمومی Hugging Face؛ مجوز هر مدل نمایش داده می‌شود.',

  'chat.title': 'گفت‌وگوی چندمدلی',
  'chat.desc': 'یک پرسش، چند مدل؛ پاسخ‌ها به‌صورت موازی و زنده پخش می‌شوند تا مقایسه کنید.',
  'chat.newChat': 'گفت‌وگوی جدید', 'chat.selectModels': 'انتخاب مدل‌ها', 'chat.addModel': 'افزودن مدل',
  'chat.maxModels': 'حداکثر ۴ مدل', 'chat.noModels': 'هنوز مدلی انتخاب نشده است.',
  'chat.system': 'پرامپت سیستمی (اختیاری)', 'chat.systemPh': 'مثلاً: تو یک دستیار دقیق هستی؛ اگر چیزی را نمی‌دانی صریح بگو.',
  'chat.empty': 'اولین پیام را بنویسید.',
  'chat.inputPh': 'پیام خود را بنویسید…', 'chat.markBest': 'علامت‌گذاری بهترین پاسخ',
  'chat.best': 'بهترین پاسخ', 'chat.untitled': 'گفت‌وگوی بی‌عنوان',

  'prompts.title': 'استودیوی پرامپت', 'prompts.desc': 'ساخت، نسخه‌بندی و مدیریت کتابخانهٔ پرامپت‌ها — با خروجی/ورودی کامل.',
  'prompts.name': 'عنوان', 'prompts.body': 'متن پرامپت', 'prompts.tags': 'برچسب‌ها',
  'prompts.new': 'پرامپت جدید', 'prompts.edit': 'ویرایش پرامپت', 'prompts.titlePh': 'عنوان پرامپت',
  'prompts.bodyPh': 'متن پرامپت… می‌توانید از {{متغیر}} استفاده کنید.', 'prompts.tagPh': 'برچسب‌ها با کاما',
  'prompts.empty': 'کتابخانه خالی است.', 'prompts.fav': 'علاقه‌مندی', 'prompts.use': 'استفاده در گفت‌وگو',
  'prompts.fillVars': 'پُرکردن متغیرها', 'prompts.varsHint': 'مقدار متغیرهای {{…}} را وارد کنید.',
  'prompts.bench': 'به بنچمارک', 'prompts.optimize': 'به بهینه‌ساز', 'prompts.confirmDelete': 'این پرامپت حذف شود؟',
  'prompts.untitled': 'بی‌عنوان', 'prompts.imported': 'پرامپت ورودی شد', 'prompts.saveToLib': 'ذخیره در کتابخانه',

  'optimizer.title': 'بهینه‌ساز پرامپت',
  'optimizer.desc': 'بهبود قاعده‌محور (آفلاین و شفاف) یا بازنویسی با AI (واقعی و نیاز به مدل).',
  'optimizer.ph': 'پرامپت خام را اینجا بنویسید یا از استودیوی پرامپت بیاورید…',
  'optimizer.rules': 'قواعد اعمالی', 'optimizer.heuristic': 'تحلیل قاعده‌محور', 'optimizer.heuristicDone': 'قواعد اعمال شد',
  'optimizer.aiAssist': 'بازنویسی با AI', 'optimizer.aiDone': 'بازنویسی انجام شد', 'optimizer.aiLocalUnsupported': 'برای بازنویسی AI یک مدل ابری انتخاب کنید',
  'optimizer.needInput': 'ابتدا متن پرامپت را وارد کنید.', 'optimizer.outputPh': 'نسخهٔ بهبودیافته اینجا ظاهر می‌شود…',
  'optimizer.output': 'خروجی', 'optimizer.savedTitle': 'پرامپت بهینه‌شده', 'optimizer.savedTag': 'بهینه‌شده',
  'optimizer.noteTitle': 'صداقت در روش', 'optimizer.note': 'تحلیل قاعده‌محور، بازنویسی هوشمند نیست؛ فقط قالب و ساختار را اصلاح می‌کند. بازنویسی با AI از مدل انتخابی شما استفاده می‌کند و همان چیزی است که مدل برمی‌گرداند.',

  'bench.title': 'بنچمارک مدل‌ها',
  'bench.desc': 'اندازه‌گیری واقعی TTFT، زمان کل، توکن و هزینه — «امتیاز کیفیت AI» صریحاً برآوردی است.',
  'bench.selectModels': 'مدل‌های تحت سنجش', 'bench.promptSet': 'مجموعه پرامپت‌ها', 'bench.addPromptPh': 'پرامپت دلخواه…',
  'bench.addPrompt': 'افزودن', 'bench.runsPerPrompt': 'تعداد اجرا برای هر پرامپت', 'bench.judgeNote': 'امتیاز کیفیت توسط اولین مدل انتخابی به‌عنوان داور داده می‌شود (برآورد AI، نه معیار رسمی).',
  'bench.run': 'شروع سنجش', 'bench.noModels': 'هیچ مدلی انتخاب نشده است.', 'bench.needPrompt': 'حداقل یک پرامپت لازم است.',
  'bench.prompt': 'پرامپت', 'bench.judgeFail': 'داوری ناموفق', 'bench.done': 'سنجش کامل شد',
  'bench.results': 'نتایج', 'bench.model': 'مدل', 'bench.ttft': 'TTFT', 'bench.total': 'زمان کل',
  'bench.tokPerSec': 'توکن/ثانیه', 'bench.cost': 'هزینه', 'bench.qualityAI': 'امتیاز AI (برآوردی)',
  'bench.disclaimer': 'ستون‌های TTFT/زمان/هزینه از اجرای واقعی می‌آیند؛ «امتیاز AI» فقط ارزیابی یک مدل داور است و جایگزین معیار رسمی نیست.',

  'debate.title': 'مناظرهٔ مدل‌ها',
  'debate.desc': '۲-۳ مدل به یک پرسش پاسخ می‌دهند، سپس پاسخ هم را نقد و اصلاح می‌کنند؛ داور AI جمع‌بندی می‌کند.',
  'debate.ph': 'پرسش مناظره…', 'debate.selectModels': 'مشارکت‌کنندگان (۲-۳ مدل)', 'debate.needTwo': 'حداقل دو مدل لازم است.',
  'debate.round2Note': 'دور دوم: هر مدل پاسخ دیگران را می‌بیند و نقد/اصلاح می‌کند.', 'debate.start': 'شروع مناظره',
  'debate.needQuestion': 'پرسش را وارد کنید.', 'debate.round1': 'دور ۱ — پاسخ‌ها', 'debate.round2': 'دور ۲ — نقد و اصلاح',
  'debate.done': 'مناظره ثبت شد', 'debate.judge': 'داوری AI', 'debate.verdict': 'حکم داور',
  'debate.verdictNote': 'این حکم از یک مدل AI می‌آید و ذهنی/برآوردی است.',

  'routing.title': 'مسیریاب هوشمند',
  'routing.desc': 'پیشنهاد مدل بر اساس قواعد شفاف + فرادادهٔ زنده (قیمت، طول زمینه) و اولویت شما.',
  'routing.needProviders': 'ابتدا در تنظیمات یک سرویس‌دهنده را فعال کنید.', 'routing.task': 'نوع کار',
  'routing.taskChat': 'گفت‌وگو', 'routing.taskCode': 'کدنویسی', 'routing.taskTranslate': 'ترجمه',
  'routing.taskSummarize': 'خلاصه‌سازی', 'routing.taskLongCtx': 'زمینهٔ طولانی', 'routing.taskCheap': 'ارزان‌ترین',
  'routing.taskFast': 'سریع‌ترین', 'routing.taskPrivate': 'خصوصی (آفلاین)',
  'routing.prefs': 'اولویت سرویس‌دهنده‌ها', 'routing.autoTitle': 'شفافیت منطق',
  'routing.autoNote': 'پیشنهادها با قواعد قطعی روی دادهٔ واقعی ساخته می‌شوند؛ هیچ ابرمدار مجازی وجود ندارد.',
  'routing.reasonPriority': 'اولویت {n}', 'routing.reasonFree': 'مدل رایگان', 'routing.reasonCtx': 'زمینهٔ',
  'routing.reasonFast': 'سرویس سریع', 'routing.reasonPrivateRemote': 'برای کار خصوصی، مدل ابری توصیه نمی‌شود',
  'routing.privateTitle': 'کار خصوصی → اجرای محلی', 'routing.privateNote': 'برای حریم خصوصی کامل، مدل محلی (بدون ارسال داده) توصیه می‌شود.',
  'routing.noCandidates': 'کاندیدایی یافت نشد. کلید/فعال‌سازی را بررسی کنید.', 'routing.openInChat': 'شروع در گفت‌وگو',
  'router.never': 'هنوز بررسی نشده',

  'monitor.title': 'پایش و مصرف',
  'monitor.desc': 'سلامت واقعی سرویس‌دهنده‌ها (GET /models) و گزارش مصرف/هزینه از درخواست‌های واقعی.',
  'monitor.health': 'سلامت سرویس‌دهنده‌ها', 'monitor.runHealth': 'بررسی همه', 'monitor.done': 'بررسی انجام شد',
  'monitor.usage': 'مصرف تجمعی', 'monitor.requests': 'درخواست', 'monitor.tokensIn': 'توکن ورودی',
  'monitor.tokensOut': 'توکن خروجی', 'monitor.totalCost': 'هزینه (شناخته‌شده)', 'monitor.errors': 'خطاها',
  'monitor.reqLog': 'گزارش درخواست‌ها', 'monitor.status': 'وضعیت', 'monitor.cost': 'هزینه', 'monitor.fail': 'خطا',

  'history.title': 'تاریخچه و پشتیبان',
  'history.desc': 'گفت‌وگوها، بنچمارک‌ها و مناظره‌ها؛ پشتیبان JSON بدون کلیدهای API.',
  'history.chats': 'گفت‌وگوها', 'history.benchmarks': 'بنچمارک‌ها', 'history.debates': 'مناظره‌ها',
  'history.open': 'بازکردن', 'history.view': 'نمایش', 'history.turns': 'نوبت',
  'history.modelsLabel': 'مدل', 'history.confirmDelete': 'این مورد حذف شود؟',
  'history.backup': 'پشتیبان‌گیری و بازیابی', 'history.storageUsed': 'حجم ذخیره‌سازی',
  'history.keysExcluded': 'کلیدهای API هرگز در پشتیبان قرار نمی‌گیرند.',
  'history.exportAll': 'پشتیبان کامل', 'history.restore': 'بازیابی', 'history.wipe': 'پاک‌کردن همهٔ داده‌ها',
  'history.wipeConfirm': 'همهٔ داده‌های محلی پاک شود؟ کلیدهای API هم حذف می‌شوند. این کار بازگشت‌پذیر نیست.',
  'history.wiped': 'همهٔ داده‌ها پاک شد', 'history.restored': 'بازیابی انجام شد',

  'settings.title': 'تنظیمات', 'settings.desc': 'کلیدها، زبان، پوسته، داده‌ها و خودآزمایی.',
  'settings.general': 'عمومی', 'settings.language': 'زبان', 'settings.theme': 'پوسته',
  'settings.providers': 'سرویس‌دهنده‌ها (سازگار با OpenAI)', 'settings.providersNote': 'کلید فقط روی همین دستگاه ذخیره می‌شود. «تست اتصال» یک درخواست واقعی می‌زند و نتیجهٔ واقعی (شامل خطای CORS) را نشان می‌دهد.',
  'settings.docs': 'مستندات', 'settings.getKey': 'گرفتن کلید', 'settings.keyPh': 'کلید API…',
  'settings.keyStored': 'ذخیره شد (روی این دستگاه)', 'settings.keyReplace': 'جایگزینی کلید', 'settings.keyRemove': 'حذف کلید',
  'settings.keyNeeded': 'ابتدا کلید را ذخیره کنید.', 'settings.enabled': 'فعال', 'settings.test': 'تست اتصال',
  'settings.testOk': 'اتصال برقرار است', 'settings.testFail': 'اتصال ناموفق',
  'settings.corsHint': 'احتمالاً سرویس‌دهنده فراخوانی مستقیم از مرورگر را مجاز نمی‌داند.',
  'settings.data': 'داده‌ها', 'settings.app': 'برنامه', 'settings.install': 'نصب برنامه (PWA)',
  'settings.installed': 'نصب شد', 'settings.installHint': 'نصب از منوی مرورگر: «Add to Home screen» یا آیکن نصب در نوار آدرس.',
  'settings.updates': 'بررسی به‌روزرسانی', 'settings.selfCheck': 'خودآزمایی', 'settings.noKeys': 'هیچ کلیدی ذخیره نشده است.',
  'settings.checkI18n': 'پوشش ترجمه', 'settings.checkStorage': 'ذخیره‌سازی', 'settings.checkProviders': 'صحت سرویس‌دهنده‌ها',
  'settings.checkCost': 'محاسبهٔ هزینه', 'settings.checkDevice': 'تشخیص دستگاه',

  'provider.browserOk': 'CORS مرورگر: بله', 'provider.browserUnknown': 'CORS مرورگر: نامشخص — تست کنید',

  'about.title': 'درباره', 'about.dev': 'توسعه‌دهنده', 'about.devName': 'توسعه‌دهنده',
  'about.phone': 'تلفن / واتس‌اپ', 'about.whatsapp': 'واتس‌اپ', 'about.location': 'موقعیت',
  'about.version': 'نسخه', 'about.license': 'مجوز', 'about.features': 'قابلیت‌ها',
  'about.limits': 'محدودیت‌ها (صادقانه)', 'about.pwa': 'نصب به‌عنوان PWA', 'about.repo': 'مخزن GitHub',
  'about.creditLine': 'AI Command Studio — توسعه: امیر اتحاد (Amir Ettehad) · مشهد، خراسان رضوی · 09358800328'
};

const en = {
  'app.tagline': 'Command center for AI models',
  'brand.sub': 'AI Command Studio',

  'nav.home': 'Home', 'nav.hub': 'Model Hub', 'nav.chat': 'Chat', 'nav.prompts': 'Prompts',
  'nav.optimizer': 'Optimizer', 'nav.benchmark': 'Benchmark', 'nav.debate': 'Debate', 'nav.routing': 'Router',
  'nav.monitor': 'Monitor', 'nav.history': 'History', 'nav.settings': 'Settings', 'nav.about': 'About',
  'nav.local': 'Local models', 'nav.more': 'More',

  'common.search': 'Search…', 'common.save': 'Save', 'common.cancel': 'Cancel', 'common.delete': 'Delete',
  'common.edit': 'Edit', 'common.close': 'Close', 'common.ok': 'OK', 'common.copy': 'Copy',
  'common.copied': 'Copied', 'common.export': 'Export', 'common.exported': 'Exported',
  'common.import': 'Import', 'common.imported': 'imported', 'common.loading': 'Loading…',
  'common.error': 'Error', 'common.empty': 'Nothing here yet.', 'common.unknown': 'Unknown',
  'common.run': 'Run', 'common.stop': 'Stop', 'common.send': 'Send', 'common.time': 'Time',
  'common.kind': 'Kind', 'common.provider': 'Provider',
  'common.deleted': 'Deleted', 'common.saved': 'Saved',

  'theme.dark': 'Dark', 'theme.light': 'Light',
  'lang.switched': 'Language switched',
  'net.online': 'Online', 'net.offline': 'Offline', 'net.back': 'Connection restored',
  'sw.checking': 'Checking for updates…', 'sw.na': 'Service Worker not available', 'sw.ready': 'New version ready — reload the page',

  'sec.title': 'Security transparency: API keys',
  'sec.body': 'This app runs entirely in your browser and has no backend server. API keys are stored only on this device (localStorage) and are sent directly from your browser to the provider you choose. No key is ever sent to any other server or written to any log; however, there is no server-grade security, and anyone using your unlocked browser can read stored data.',
  'sec.body2': 'Advice: use trial/free-tier keys, set spending caps, and avoid storing sensitive keys on shared devices.',
  'sec.ack': 'Got it',

  'home.welcome': 'Welcome',
  'home.providersReady': 'providers ready', 'home.providersKeys': 'keys stored',
  'home.modelsLive': 'models in live list', 'home.storage': 'data size',
  'home.device': 'Device capabilities', 'home.deviceNote': 'Local models require WebGPU; unsupported devices are honestly flagged.',
  'home.checklistTitle': 'Quick start',
  'home.step1': '1. Add a provider API key',
  'home.step2': '2. Run a real connection test',
  'home.step3': '3. Pick models in the Hub',
  'home.step4': '4. Start chatting',
  'home.recent': 'Recent activity',

  'hub.title': 'Model Hub',
  'hub.desc': 'Discover local (no-key), free-with-key and paid models — live catalogs with verification timestamps, zero fabricated data.',
  'hub.tab.local': 'Local (no key)', 'hub.tab.free': 'Free + key', 'hub.tab.paid': 'Paid', 'hub.tab.open': 'Open weights',
  'hub.device': 'Device capabilities', 'hub.webgpuOk': 'supported', 'hub.webgpuNo': 'not supported',
  'hub.ram': 'RAM', 'hub.localNote': 'Local models run in this browser via WebLLM (WebGPU) or Transformers.js (WASM/WebGPU); first download comes from CDN.',
  'hub.needsWebGPU': 'needs WebGPU', 'hub.maybeHeavy': 'may be heavy', 'hub.compatible': 'compatible',
  'hub.size': 'size ≈', 'hub.license': 'license', 'hub.load': 'Load', 'hub.loaded': 'loaded', 'hub.notLoaded': 'not loaded',
  'hub.source': 'Source', 'hub.fetchLive': 'Fetch live', 'hub.lastVerified': 'last verified',
  'hub.modelsCount': 'models', 'hub.noResults': 'No matches.', 'hub.free': 'free', 'hub.tier3': 'paid',
  'hub.chat': 'Chat', 'hub.requireKey': 'key required', 'hub.freeSource': 'OpenRouter live free-model list',
  'hub.paidSource': 'OpenRouter live paid-model list', 'hub.openTitle': 'Trending open-weight models (Hugging Face)',
  'hub.openNote': 'Live list from the public Hugging Face API; each model\u2019s license is shown.',

  'chat.title': 'Multi-model chat',
  'chat.desc': 'One question, several models — answers stream in parallel for comparison.',
  'chat.newChat': 'New chat', 'chat.selectModels': 'Select models', 'chat.addModel': 'Add model',
  'chat.maxModels': 'Max 4 models', 'chat.noModels': 'No models selected yet.',
  'chat.system': 'System prompt (optional)', 'chat.systemPh': 'e.g. You are a precise assistant; say so explicitly when unsure.',
  'chat.empty': 'Write your first message.',
  'chat.inputPh': 'Type your message…', 'chat.markBest': 'Mark best answer',
  'chat.best': 'best answer', 'chat.untitled': 'Untitled chat',

  'prompts.title': 'Prompt Studio', 'prompts.desc': 'Create, version and manage your prompt library — with full export/import.',
  'prompts.name': 'Title', 'prompts.body': 'Prompt text', 'prompts.tags': 'Tags',
  'prompts.new': 'New prompt', 'prompts.edit': 'Edit prompt', 'prompts.titlePh': 'Prompt title',
  'prompts.bodyPh': 'Prompt text… use {{variables}} if needed.', 'prompts.tagPh': 'tags, comma separated',
  'prompts.empty': 'Library is empty.', 'prompts.fav': 'favorite', 'prompts.use': 'Use in chat',
  'prompts.fillVars': 'Fill variables', 'prompts.varsHint': 'Enter values for the {{…}} variables.',
  'prompts.bench': 'Benchmark', 'prompts.optimize': 'Optimize', 'prompts.confirmDelete': 'Delete this prompt?',
  'prompts.untitled': 'Untitled', 'prompts.imported': 'prompts imported', 'prompts.saveToLib': 'Save to library',

  'optimizer.title': 'Prompt Optimizer',
  'optimizer.desc': 'Rule-based improvement (offline, transparent) or an AI-assisted rewrite (real, needs a model).',
  'optimizer.ph': 'Paste or type your raw prompt here…',
  'optimizer.rules': 'Applied rules', 'optimizer.heuristic': 'Rule-based pass', 'optimizer.heuristicDone': 'Rules applied',
  'optimizer.aiAssist': 'AI-assisted rewrite', 'optimizer.aiDone': 'Rewrite complete', 'optimizer.aiLocalUnsupported': 'Pick a cloud model for AI-assisted rewrite',
  'optimizer.needInput': 'Enter the prompt text first.', 'optimizer.outputPh': 'The improved version will appear here…',
  'optimizer.output': 'Output', 'optimizer.savedTitle': 'Optimized prompt', 'optimizer.savedTag': 'optimized',
  'optimizer.noteTitle': 'Method honesty', 'optimizer.note': 'The rule-based pass is not intelligence — it only fixes structure and wording. The AI rewrite calls your chosen model and returns exactly what that model produces.',

  'bench.title': 'Model benchmark',
  'bench.desc': 'Real measurements of TTFT, total time, tokens and cost — the "AI quality score" is explicitly an estimate.',
  'bench.selectModels': 'Models under test', 'bench.promptSet': 'Prompt set', 'bench.addPromptPh': 'Custom prompt…',
  'bench.addPrompt': 'Add', 'bench.runsPerPrompt': 'Runs per prompt', 'bench.judgeNote': 'Quality is judged by the first selected model (AI-estimated, not an official metric).',
  'bench.run': 'Start benchmark', 'bench.noModels': 'No models selected.', 'bench.needPrompt': 'At least one prompt is required.',
  'bench.prompt': 'prompt', 'bench.judgeFail': 'judging failed', 'bench.done': 'Benchmark complete',
  'bench.results': 'Results', 'bench.model': 'Model', 'bench.ttft': 'TTFT', 'bench.total': 'Total',
  'bench.tokPerSec': 'tok/s', 'bench.cost': 'Cost', 'bench.qualityAI': 'AI score (est.)',
  'bench.disclaimer': 'TTFT/time/cost columns come from real runs; the "AI score" is one judge model\u2019s subjective estimate and never replaces official metrics.',

  'debate.title': 'Model debate',
  'debate.desc': '2-3 models answer the same question, then critique and correct each other; an AI judge summarizes.',
  'debate.ph': 'Debate question…', 'debate.selectModels': 'Participants (2-3 models)', 'debate.needTwo': 'At least two models are required.',
  'debate.round2Note': 'Round 2: each model sees the others\u2019 answers and critiques/corrects.', 'debate.start': 'Start debate',
  'debate.needQuestion': 'Enter the question.', 'debate.round1': 'Round 1 — answers', 'debate.round2': 'Round 2 — critique & correction',
  'debate.done': 'Debate saved', 'debate.judge': 'AI verdict', 'debate.verdict': 'Judge\u2019s verdict',
  'debate.verdictNote': 'This verdict comes from an AI model and is subjective/estimated.',

  'routing.title': 'Smart router',
  'routing.desc': 'Model suggestions from transparent rules + live metadata (price, context) and your priorities.',
  'routing.needProviders': 'Enable a provider in Settings first.', 'routing.task': 'Task',
  'routing.taskChat': 'Chat', 'routing.taskCode': 'Code', 'routing.taskTranslate': 'Translate',
  'routing.taskSummarize': 'Summarize', 'routing.taskLongCtx': 'Long context', 'routing.taskCheap': 'Cheapest',
  'routing.taskFast': 'Fastest', 'routing.taskPrivate': 'Private (offline)',
  'routing.prefs': 'Provider priorities', 'routing.autoTitle': 'Logic transparency',
  'routing.autoNote': 'Suggestions are built with deterministic rules over real data; there is no hidden super-router.',
  'routing.reasonPriority': 'priority {n}', 'routing.reasonFree': 'free model', 'routing.reasonCtx': 'context',
  'routing.reasonFast': 'fast provider', 'routing.reasonPrivateRemote': 'remote models are not recommended for private work',
  'routing.privateTitle': 'Private task → local execution', 'routing.privateNote': 'For full privacy, a local model (no data leaves the device) is recommended.',
  'routing.noCandidates': 'No candidates found. Check keys/enablement.', 'routing.openInChat': 'Open in chat',
  'router.never': 'Not checked yet',

  'monitor.title': 'Monitor & usage',
  'monitor.desc': 'Real provider health (GET /models) and usage/cost reports from real requests.',
  'monitor.health': 'Provider health', 'monitor.runHealth': 'Check all', 'monitor.done': 'Check complete',
  'monitor.usage': 'Cumulative usage', 'monitor.requests': 'requests', 'monitor.tokensIn': 'tokens in',
  'monitor.tokensOut': 'tokens out', 'monitor.totalCost': 'cost (known)', 'monitor.errors': 'errors',
  'monitor.reqLog': 'Request log', 'monitor.status': 'status', 'monitor.cost': 'cost', 'monitor.fail': 'failed',

  'history.title': 'History & backup',
  'history.desc': 'Chats, benchmarks and debates; JSON backup without API keys.',
  'history.chats': 'Chats', 'history.benchmarks': 'Benchmarks', 'history.debates': 'Debates',
  'history.open': 'Open', 'history.view': 'View', 'history.turns': 'turns',
  'history.modelsLabel': 'models', 'history.confirmDelete': 'Delete this item?',
  'history.backup': 'Backup & restore', 'history.storageUsed': 'storage used',
  'history.keysExcluded': 'API keys are never included in backups.',
  'history.exportAll': 'Full backup', 'history.restore': 'Restore', 'history.wipe': 'Wipe all data',
  'history.wipeConfirm': 'Delete all local data? API keys will be removed too. This cannot be undone.',
  'history.wiped': 'All data wiped', 'history.restored': 'Restore complete',

  'settings.title': 'Settings', 'settings.desc': 'Keys, language, theme, data and self-check.',
  'settings.general': 'General', 'settings.language': 'Language', 'settings.theme': 'Theme',
  'settings.providers': 'Providers (OpenAI-compatible)', 'settings.providersNote': 'The key is stored only on this device. "Test" fires a real request and reports the real result (including CORS errors).',
  'settings.docs': 'Docs', 'settings.getKey': 'Get key', 'settings.keyPh': 'API key…',
  'settings.keyStored': 'stored (on this device)', 'settings.keyReplace': 'Replace key', 'settings.keyRemove': 'Remove key',
  'settings.keyNeeded': 'Save the key first.', 'settings.enabled': 'Enabled', 'settings.test': 'Test',
  'settings.testOk': 'Connection OK', 'settings.testFail': 'Connection failed',
  'settings.corsHint': 'The provider likely blocks direct browser calls.',
  'settings.data': 'Data', 'settings.app': 'App', 'settings.install': 'Install app (PWA)',
  'settings.installed': 'Installed', 'settings.installHint': 'Install from the browser menu: "Add to Home screen" or the install icon in the address bar.',
  'settings.updates': 'Check updates', 'settings.selfCheck': 'Self-check', 'settings.noKeys': 'No keys stored yet.',
  'settings.checkI18n': 'Translation coverage', 'settings.checkStorage': 'Storage', 'settings.checkProviders': 'Provider integrity',
  'settings.checkCost': 'Cost math', 'settings.checkDevice': 'Device detection',

  'provider.browserOk': 'browser CORS: yes', 'provider.browserUnknown': 'browser CORS: unknown — test it',

  'about.title': 'About', 'about.dev': 'Developer', 'about.devName': 'Developer',
  'about.phone': 'Phone / WhatsApp', 'about.whatsapp': 'WhatsApp', 'about.location': 'Location',
  'about.version': 'Version', 'about.license': 'License', 'about.features': 'Features',
  'about.limits': 'Honest limitations', 'about.pwa': 'Install as PWA', 'about.repo': 'GitHub repository',
  'about.creditLine': 'AI Command Studio — developed by Amir Ettehad (امیر اتحاد) · Mashhad, Razavi Khorasan · 09358800328'
};

const DICTS = { fa, en };
let current = 'fa';
try {
  current = (typeof localStorage !== 'undefined' && localStorage.getItem('acs.v1.settings'))
    ? ((JSON.parse(localStorage.getItem('acs.v1.settings')) || {}).lang || 'fa')
    : 'fa';
} catch { current = 'fa'; }

export function getLang() { return current; }

export function setLang(lang) {
  current = lang === 'en' ? 'en' : 'fa';
  if (typeof document !== 'undefined') {
    document.documentElement.lang = current;
    document.documentElement.dir = current === 'fa' ? 'rtl' : 'ltr';
  }
}

export function t(key) {
  const d = DICTS[current] || DICTS.fa;
  return d[key] ?? DICTS.fa[key] ?? key;
}

/* fills every element with [data-i18n] and [data-i18n-ph] inside root */
export function applyStatic(root = (typeof document !== 'undefined' ? document : null)) {
  if (!root) return;
  root.querySelectorAll('[data-i18n]').forEach((n) => { n.textContent = t(n.getAttribute('data-i18n')); });
  root.querySelectorAll('[data-i18n-ph]').forEach((n) => { n.setAttribute('placeholder', t(n.getAttribute('data-i18n-ph'))); });
}

export function i18nStats() {
  const faKeys = new Set(Object.keys(DICTS.fa));
  const enKeys = new Set(Object.keys(DICTS.en));
  const missing = [...faKeys].filter((k) => !enKeys.has(k))
    .concat([...enKeys].filter((k) => !faKeys.has(k)));
  return { fa: faKeys.size, en: enKeys.size, missing };
}
