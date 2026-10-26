// Renders a static copy of the live homepage (Navbar, HeroSearch, NetworkMetrics,
// CompanyMarquee, Join CTA, Footer) with the same Tailwind classes, so each
// template differs only in its .bg-layer. Data is today's public numbers.
(function () {
  const TEMPLATES = [
    { file: '0-current.html', name: 'Current', idea: 'Two decorative orbs, no link to IBA' },
    { file: '1-constellation.html', name: 'Alumni Constellation', idea: '349 stars, one per alum, in 11 batch clusters' },
    { file: '2-batch-rings.html', name: 'Batch Rings', idea: 'Growth rings: BBA 01 at the core, BBA 11 outermost' },
    { file: '3-padma-topography.html', name: 'Padma Topography', idea: 'Survey map of the Padma bank where RU stands' },
    { file: '4-nakshi-kantha.html', name: 'Nakshi Kantha', idea: 'Lotus medallions in running stitch, threads in the app colours' },
    { file: '5-rajshahi-everywhere.html', name: 'From Rajshahi, Everywhere', idea: 'Dot-matrix Bangladesh, routes out from Rajshahi' },
    { file: '6-trading-floor.html', name: 'Trading Floor', idea: 'Live candlestick chart with EMA and Bollinger bands' },
    { file: '7-case-room.html', name: 'Case Room', idea: 'Chalkboard of BBA frameworks and formulas' },
    { file: '8-financial-model.html', name: 'The Financial Model', idea: 'Three-statement model laid out as a spreadsheet floor' },
    { file: '9-boardroom.html', name: 'Boardroom', idea: 'Floor plan of a board meeting: lead, negotiate, network' },
    { file: '10-growth-dashboard.html', name: 'Growth Dashboard', idea: 'Marketing funnel, market share, CAGR, regression' },
    { file: '11-corporate-skyline.html', name: 'Corporate Skyline', idea: 'Office towers that are also a rising bar chart' },
    { file: '12-ticker-tapes.html', name: 'Ticker Tapes', idea: 'Exchange-style tickers of finance ratios' },
    { file: '13-compound-growth.html', name: 'Compound Growth', idea: 'FV = PV(1 + r)^n on graph paper' },
    { file: '14-guilloche.html', name: 'Guilloché', idea: 'Banknote and share-certificate engraving' },
    { file: '15-bid-ask.html', name: 'Bid & Ask', idea: 'Order book and depth chart: buyers and sellers meet' },
    { file: '16-org-chart.html', name: 'Org Chart', idea: 'Leadership tree from board to teams' },
    { file: '17-business-cycle.html', name: 'Business Cycle', idea: 'Expansion, peak, contraction, trough as aurora waves' },
    { file: '18-sales-funnel.html', name: 'Sales Funnel', idea: 'Leads fall through AIDA; few convert' },
    { file: '19-market-heatmap.html', name: 'Market Heatmap', idea: 'Sector treemap that changes colour with the market' },
    { file: '20-ledger.html', name: 'Ledger', idea: 'Journal entries on accounting paper' },
  ];

  const COMPANIES = [
    ['Unilever', 'ubl.png'],
    ['Banglalink', 'bl.png'],
    ['Marico', 'marico.png'],
    ['BAT', 'bat.webp'],
    ['bKash', 'bkash.png'],
    ['Grameenphone', 'gp.png'],
    ['Robi', 'robi.webp'],
  ];
  const LOGO_BASE = 'https://hstjsaktlmvhwiqbirgh.supabase.co/storage/v1/object/public/company-logos/';

  const METRICS = [
    { icon: 'users', color: 'text-[#38BDF8]', bg: 'bg-blue-500/10 border-blue-500/25', value: '349', label: 'People' },
    { icon: 'graduation-cap', color: 'text-[#C084FC]', bg: 'bg-purple-500/10 border-purple-500/25', value: '11', label: 'Batches' },
    { icon: 'briefcase', color: 'text-[#2DD4BF]', bg: 'bg-teal-500/10 border-teal-500/25', value: '7', label: 'Organizations' },
    { icon: 'chart-column', color: 'text-[#FB923C]', bg: 'bg-amber-500/10 border-amber-500/25', value: '7', label: 'Industries' },
  ];

  const navbar = `
  <header class="relative z-40 w-full bg-transparent">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div class="flex items-center justify-between h-20">
        <a href="#" class="flex items-center gap-3 cursor-pointer group select-none">
          <div class="w-10 h-10 rounded-lg flex items-center justify-center transition-transform group-hover:scale-105">
            <img src="assets/rulogo.png" alt="RU Logo" class="w-10 h-10 object-contain drop-shadow-sm" />
          </div>
          <div>
            <div class="font-extrabold text-white tracking-wider text-base leading-tight flex items-center gap-1.5">IBA RU</div>
            <p class="text-[10px] text-slate-400 font-mono tracking-[0.2em] uppercase font-medium">Alumni Network</p>
          </div>
        </a>
        <nav class="hidden lg:flex items-center gap-6">
          ${['Directory', 'Companies', 'Batches', 'Analytics'].map((l) => `<a href="#" class="text-sm transition-colors cursor-pointer relative py-1 text-slate-300 hover:text-white"><span>${l}</span></a>`).join('')}
        </nav>
        <div class="hidden lg:flex items-center gap-3">
          <div class="flex items-center gap-2 shrink-0">
            <a href="#" class="whitespace-nowrap flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[#0066FF] hover:bg-[#0055DD] text-white shadow-md shadow-blue-600/25 transition-all cursor-pointer">
              <span>Join the Network</span><i data-lucide="arrow-right" class="w-3.5 h-3.5 stroke-[2.5]"></i>
            </a>
            <a href="#" class="whitespace-nowrap flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-slate-300 hover:text-white bg-transparent border border-slate-800 hover:border-slate-600 transition-all cursor-pointer"><span>Log in</span></a>
          </div>
        </div>
        <div class="lg:hidden flex items-center">
          <button class="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/60"><i data-lucide="menu" class="w-6 h-6"></i></button>
        </div>
      </div>
    </div>
  </header>`;

  const hero = `
  <div class="relative w-full max-w-4xl mx-auto text-center pt-4 sm:pt-6 pb-0 px-4">
    <p class="text-[11px] sm:text-xs font-mono uppercase tracking-[0.28em] text-slate-400 font-semibold mb-3">ONE IBA. EVERY BATCH. ONE NETWORK.</p>
    <h1 class="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-white mb-3">Find your <span class="text-[#38BDF8]">IBA</span> people.</h1>
    <p class="text-slate-300 text-sm sm:text-base max-w-xl mx-auto mb-8 font-normal leading-relaxed">Discover where IBA graduates work, what they do, and how the network connects.</p>
    <div class="relative text-left max-w-2xl mx-auto z-30">
      <form class="relative" onsubmit="return false">
        <div class="relative flex items-center w-full rounded-full bg-white text-slate-900 shadow-2xl search-box-luminous transition-all duration-300 ring-2 ring-blue-400/30">
          <div class="pl-5 pr-2 text-slate-400"><i data-lucide="search" class="w-5 h-5 text-slate-500 stroke-[2.2]"></i></div>
          <input type="text" placeholder="Search by name, organization, batch, role, or Student ID" class="w-full py-4 pr-14 text-sm sm:text-base bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-none font-normal" />
          <button type="submit" class="absolute right-2 w-10 h-10 rounded-full bg-[#0066FF] hover:bg-[#0052CC] flex items-center justify-center text-white shadow-md shadow-blue-600/30 transition-transform active:scale-95 cursor-pointer"><i data-lucide="arrow-right" class="w-4 h-4 stroke-[2.5]"></i></button>
        </div>
      </form>
    </div>
  </div>`;

  const metrics = `
  <div class="w-full max-w-3xl mx-auto px-4 pt-7 sm:pt-8 pb-2">
    <div class="grid grid-cols-2 sm:grid-cols-4 overflow-hidden rounded-2xl border border-slate-800/80 bg-[#070D1F]/60 backdrop-blur-md shadow-[0_8px_32px_-12px_rgba(0,0,0,0.6)] divide-slate-800/80 [&>*:nth-child(odd)]:border-r [&>*:nth-child(-n+2)]:border-b sm:[&>*]:border-b-0 sm:[&>*]:border-r sm:[&>*:last-child]:border-r-0 [&>*]:border-slate-800/80">
      ${METRICS.map((m) => `
      <a href="#" class="group flex items-center gap-3 px-3.5 py-3.5 sm:px-5 sm:py-4 transition-colors hover:bg-white/[0.03]">
        <div class="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl border ${m.bg} transition-transform group-hover:scale-105">
          <i data-lucide="${m.icon}" class="h-[18px] w-[18px] ${m.color} stroke-[2]"></i>
        </div>
        <div class="min-w-0">
          <div class="text-xl sm:text-2xl font-extrabold leading-none tracking-tight text-white tabular-nums">${m.value}</div>
          <div class="mt-1 text-xs font-medium text-slate-400">${m.label}</div>
        </div>
      </a>`).join('')}
    </div>
  </div>`;

  const logoSet = COMPANIES.map(([name, file]) => `
    <div class="flex-shrink-0 flex items-center justify-center gap-2 px-4 py-2 opacity-85 hover:opacity-100 transition-all hover:scale-105 cursor-pointer">
      <div class="flex items-center justify-center flex-shrink-0 overflow-hidden"><img src="${LOGO_BASE}${file}" alt="${name}" class="w-7 h-7 max-w-full max-h-full object-contain" /></div>
      <span class="font-semibold text-xs text-white tracking-tight">${name}</span>
    </div>`).join('');

  const marquee = `
  <div class="w-full pt-10 pb-12 relative z-10">
    <div class="text-center mb-6"><span class="text-[11px] font-mono uppercase tracking-[0.25em] text-slate-400 font-medium">IBA ALUMNI WORK AT</span></div>
    <div class="relative max-w-7xl mx-auto px-4 sm:px-6">
      <div class="overflow-hidden mask-fade-edges py-2">
        <div class="animate-marquee flex items-center">
          ${[0, 1, 2, 3].map(() => `<div class="flex shrink-0 items-center gap-10 pr-10 sm:gap-14 sm:pr-14">${logoSet}</div>`).join('')}
        </div>
      </div>
    </div>
  </div>`;

  const cta = `
  <div class="mt-8 flex flex-col items-center gap-3 px-4">
    <a href="#" class="join-network-btn group relative overflow-hidden rounded-full px-14 py-4 text-lg font-bold tracking-wide text-white shadow-[0_0_32px_rgba(37,99,235,0.35)] transition-all duration-300 hover:shadow-[0_0_48px_rgba(37,99,235,0.5)] hover:scale-[1.03] active:scale-[0.98] cursor-pointer" style="background: linear-gradient(160deg, #1e3a5f 0%, #1d4ed8 45%, #3b82f6 100%);">
      <span class="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/15 to-transparent group-hover:animate-[shimmer_1.5s_ease-in-out_infinite]"></span>
      <span class="relative z-10 flex items-center gap-2">
        <svg class="w-5 h-5 opacity-90" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197" /></svg>
        Join the Network
      </span>
    </a>
    <div class="w-full max-w-[280px]">
      <a href="#" class="block text-center w-full rounded-full py-2.5 text-sm font-semibold text-slate-300 bg-white/[0.05] border border-slate-700/80 backdrop-blur-sm transition-all duration-200 hover:bg-white/[0.1] hover:border-slate-500 hover:text-white cursor-pointer">Log in</a>
    </div>
  </div>`;

  const footer = `
  <footer class="w-full flex-shrink-0 bg-gradient-to-b from-transparent to-[#040711]/80 text-slate-400 py-5 mt-8 relative z-10">
    <div class="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-slate-700/40 to-transparent"></div>
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div class="flex flex-col md:flex-row items-center justify-between gap-3 md:gap-6">
        <div class="text-center md:text-left">
          <span class="font-semibold text-slate-200 text-sm tracking-tight">IBA RU Alumni Directory</span>
          <p class="text-xs text-slate-500 mt-0.5">Institute of Business Administration (IBA)<br />University of Rajshahi, Rajshahi-6205, Bangladesh.</p>
        </div>
        <div class="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-slate-400">
          ${['Directory', 'Companies', 'Batches', 'Career Landscape', 'Sign up', 'Log in', 'Alumni'].map((l) => `<a href="#" class="hover:text-blue-400 transition-colors">${l}</a>`).join('')}
        </div>
      </div>
      <div class="mt-3 flex flex-wrap items-center justify-center md:justify-between gap-x-4 gap-y-1 text-[11px] text-slate-600">
        <span class="text-center md:text-left">© 2026 IBA RU Alumni Directory.<span class="hidden sm:inline"> A career intelligence network connecting graduates, organizations, and institutional leadership.</span></span>
        <a href="#" class="hover:text-blue-400 transition-colors">Privacy</a>
      </div>
    </div>
  </footer>`;

  const page = `
  <div class="min-h-svh flex flex-col">
    ${navbar}
    <main class="flex-1 relative z-20 flex flex-col justify-between w-full min-w-0">
      <div class="w-full flex-1 flex flex-col justify-between">
        <div class="my-auto py-4">${hero}${metrics}</div>
        <div class="pb-8 sm:pb-12">${marquee}${cta}</div>
      </div>
    </main>
  </div>
  ${footer}`;

  const app = document.getElementById('app');
  app.className = 'min-h-screen bg-[#040711] text-slate-100 flex flex-col relative selection:bg-blue-600 selection:text-white overflow-hidden';
  app.insertAdjacentHTML('beforeend', page);
  document.querySelectorAll('a[href="#"]').forEach((a) => a.addEventListener('click', (e) => e.preventDefault()));
  if (window.lucide) window.lucide.createIcons();

  // Preview-only switcher, hidden when the page is embedded in the gallery.
  const embedded = new URLSearchParams(location.search).has('embed');
  if (embedded) return;
  const current = location.pathname.split('/').pop();
  const idx = Math.max(0, TEMPLATES.findIndex((t) => t.file === current));
  const prev = TEMPLATES[(idx - 1 + TEMPLATES.length) % TEMPLATES.length];
  const next = TEMPLATES[(idx + 1) % TEMPLATES.length];
  const t = TEMPLATES[idx];
  document.body.insertAdjacentHTML('beforeend', `
    <div class="tpl-switcher" role="navigation" aria-label="Template preview">
      <a class="tpl-btn" href="${prev.file}" title="${prev.name} (←)">‹</a>
      <a class="tpl-btn" href="${next.file}" title="${next.name} (→)">›</a>
      <span class="tpl-name">${idx === 0 ? 'Current' : `${idx} / ${TEMPLATES.length - 1} · ${t.name}`}</span>
      <span class="tpl-idea">${t.idea}</span>
      <a class="tpl-all" href="index.html">All</a>
    </div>`);
  document.addEventListener('keydown', (e) => {
    if (e.target.closest && e.target.closest('input, textarea')) return;
    if (e.key === 'ArrowLeft') location.href = prev.file;
    if (e.key === 'ArrowRight') location.href = next.file;
  });
})();
