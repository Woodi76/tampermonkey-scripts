// ==UserScript==
// @name         Five Line Popup Navigation Modules B (18 11 26)
// @namespace    https://viayoo.com/fivedot
// @version      9.0.1
// @description  5 Lines + SWIPES: Right swipe opens Perplexity, Left swipe copies prompt & opens Grok. Reader: cycle fonts, adjust layout.
// @author       Me + Claude + Grok + Gemini
// @run-at       document-end
// @match        https://*/*
// @match        https://x.com/i/grok*
// @exclude      https://gemini.google.com/app?hl=en-GB
// @exclude      https://gemini.google.com/app*
// @grant        GM_setValue
// @grant        GM_getValue
// @require      https://raw.githubusercontent.com/mozilla/readability/main/Readability.js
// ==/UserScript==

/*
 * Five Line Popup — config.js
 * Shared sandbox namespace: window.FiveDot
 *
 * Tampermonkey runs every @require in the userscript sandbox, in order,
 * before the userscript body. `let`/`const` do not leak across files, so
 * each file publishes on window.FiveDot and reads the others from there.
 *
 * Load order (required):
 *   1. config.js   → FiveDot.config
 *   2. reader.js   → FiveDot.reader   (calls FiveDot.core when a gesture runs)
 *   3. core.js     → FiveDot.core     (calls FiveDot.reader when a dot runs)
 */

(function (root) {
    'use strict';

    var FiveDot = root.FiveDot = root.FiveDot || {};

    // ═══════════════════════════════════════════════════════════════════
    // ⚙️  SCRIPT 1: SMART AI CONFIG
    // ═══════════════════════════════════════════════════════════════════

    const SMART_AI_GESTURES = {
        summarize: { // Right swipe → Perplexity
            ai: 'https://www.perplexity.ai/search?q=',
            prompt: (title, url) => `Fully read the actual webpage (Prioritise what is actually written on this page; only use outside knowledge if clearly needed and label it as such, especially for recent or updated pages).

Then respond with exactly this three-part structure and no extra chatter:

• Core summary
  – Use as many concise, neutral bullet points as needed to capture everything important
  – One main idea per bullet, no jargon walls, most important points first
  – If the page has clear sections or themes, group related bullets under short subheadings

• Implications / What this actually means
  – 2–5 short bullets
  – Be direct and mildly opinionated (call out hype, winners/losers, second-order effects, etc.)

• Where to go from here (only if genuinely useful; otherwise skip this entire section silently)
  – 2–5 very short suggestions: deeper reads, related topics to search, things to monitor, quick experiments, etc.

Title: ${title}
URL: ${url}

Start now.`
        },

        explain: { // Left swipe → Copy prompt and open Grok
            ai: 'https://gemini.google.com/app?hl=en-GB',
            prompt: (title, url) => `Fully read the page content at the URL below (not just the title or your preexisting knowledge), then explain it deeply using this exact structure:

1. One-sentence core takeaway
2. Detailed breakdown – walk step-by-step through the main claims, quote or paraphrase the strongest evidence actually present on the page, expose the reasoning chain, and flag anything surprising, weak, or conspicuously missing
3. Broader context & related developments (be as opinionated as you want)
4. Strongest counterarguments or criticisms (steelman them; don't just strawman)
5. One bold, spicy, non-obvious prediction or take

Title: ${title}
URL: ${url}

Go.`
        }
    };

    //
        // ═══════════════════════════════════════════════════════════════════
    // ⚙️  UI POSITIONING (Tweak these for Tablets or other Browsers)
    // ═══════════════════════════════════════════════════════════════════

    const UI_POSITIONS = {
        dotsBottom: '84px', // Default height for the 5 dots
        popupsBottom: '122px', // Default height for the popups

        // Mojeek specific adjustments
        mojeekDotsBottom: '107px',
        mojeekPopupsBottom: '175px'
    };

    // Background color options
    const BG_COLORS = {
        'dark-grey': { bg: '#1a1a1a', text: '#e0e0e0', link: '#68b5ff' },
        'green-grey': { bg: '#292828', text: '#e8e8e8', link: '#68b5ff' },
        'charcoal-blue': { bg: '#2D3C51', text: '#e0e0e0', link: '#7EA2D4' },
        'blue-grey': { bg: '#253443', text: '#e0e0e0', link: '#68b5ff' },
        'dark-parchment': { bg: '#44403B', text: '#e8d5b7', link: '#a8c5e0' },
        'parchment': { bg: '#f4e8d0', text: '#3d2817', link: '#8b4513' },
        'white': { bg: '#ffffff', text: '#222222', link: '#0066cc' },
        'light-grey': { bg: '#d3d3d3', text: '#222222', link: '#0066cc' },
    };

   const BG_ORDER = ['dark-grey', 'green-grey', 'blue-grey', 'charcoal-blue', 'dark-parchment', 'parchment', 'white', 'light-grey'];

    // Reader font options
    const READER_FONTS = [
        { id: 'poppins',      label: 'Poppins',        stack: "'Poppins', sans-serif",       gfont: 'Poppins:ital,wght@0,400;0,500;0,600;0,700;1,400' },
        { id: 'roboto',       label: 'Roboto',         stack: "'Roboto', sans-serif",        gfont: 'Roboto:ital,wght@0,400;0,700;1,400' },
        { id: 'georgia',      label: 'Georgia',        stack: "'Georgia', serif" },
        { id: 'sourcesans',   label: 'Source Sans',    stack: "'Source Sans 3', sans-serif",  gfont: 'Source+Sans+3:ital,wght@0,400;0,700;1,400' },
        { id: 'lora',         label: 'Lora',           stack: "'Lora', serif",                gfont: 'Lora:ital,wght@0,400;0,700;1,400' },
        { id: 'exo2',         label: '🚀 Exo 2',       stack: "'Exo 2', sans-serif",          gfont: 'Exo+2:ital,wght@0,400;0,700;1,400' },
    ];
    const FONT_ORDER = READER_FONTS.map(f => f.id);

    // ═══════════════════════════════════════════════════════════════════
    // ⚙️  SCRIPT 1: ORIGINAL CONFIG
    // ═══════════════════════════════════════════════════════════════════

    const CONFIG = {
        searchEngines: [
            { name: 'Google', url: 'https://www.google.com/search?q=' },
            { name: 'Startpage', url: 'https://www.startpage.com/sp/search?query=' },
            { name: 'Freespoke', url: 'https://freespoke.com/search?q=' },
            { name: 'Duckduckgo', url: 'https://duckduckgo.com/?q=' },
            { name: 'Ecosia', url: 'https://www.ecosia.org/search?q=' },
            { name: 'Qwant', url: 'https://www.qwant.com/?q=' },
            { name: 'Brave', url: 'https://search.brave.com/search?q=' },
            { name: 'Bing', url: 'https://www.bing.com/search?q=' },
            { name: 'Yandex', url: 'https://yandex.com/search/?text=' }
        ],
        readingPrimary: {
            column1: [
                { name: 'RBC Ukraine', url: 'https://newsukraine.rbc.ua/' },
                { name: 'BBC News', url: 'https://www.bbc.co.uk/news' },
                { name: 'Sky News', url: 'https://news.sky.com/' },
                { name: 'NewsNow', url: 'https://www.newsnow.co.uk/h/UK' },
                { name: 'Ground N', url: 'https://ground.news/' },
                { name: 'BritBrief', url: 'https://britbrief.co.uk/politics.html' },
                { name: 'Spectator', url: 'https://www.spectator.co.uk/' },
                { name: 'Telegraph', url: 'https://www.telegraph.co.uk/' },
                { name: 'X', url: 'https://x.com/home' }
            ],
            column2: [
                { name: 'Phil Break', url: 'https://philosophybreak.com/articles/' },
                { name: 'Phil Now', url: 'https://philosophynow.org/' },
                { name: 'Engelsberg', url: 'https://engelsbergideas.com/essays/' },
                { name: 'Refind', url: 'https://refind.com/' },
                { name: 'Aeon', url: 'https://aeon.co/' },
                { name: 'Farout', url: 'https://faroutmagazine.co.uk/articles/music/from-the-vault-category/' },
                { name: 'Raindrop io', url: 'https://app.raindrop.io/my/70331645' },
                { name: 'Britannica', url: 'https://www.britannica.com/' },
                { name: 'Grokipedia', url: 'https://grokipedia.com/' },
            ]
        },
        readingAlternate: {
            column1: [
                { name: 'Esteemed K', url: 'https://esteemedkompany.com/' },
                { name: 'Sky ManCity', url: 'https://www.skysports.com/manchester-city' },
                { name: 'West Ham', url: 'https://www.claretandhugh.info/' },
                { name: 'Athletic', url: 'https://www.nytimes.com/athletic/uk/' },
                { name: 'Flashscore', url: 'https://www.flashscore.com/football/england/premier-league/news/' },
                { name: 'All Out RL', url: 'https://www.alloutrugbyleague.co.uk/' },
                { name: 'Warrington', url: 'https://www.warringtonguardian.co.uk/sport/wolves/' },
                { name: 'Cronulla', url: 'https://www.sharks.com.au/' },
                { name: 'Darts News', url: 'https://dartsnews.com/' }
            ],
            column2: [
                { name: 'TechRadar', url: 'https://www.techradar.com/uk' },
                { name: 'Sci Daily', url: 'https://www.sciencedaily.com/' },
                { name: 'Live Sci', url: 'https://www.livescience.com/' },
                { name: 'Phys.org', url: 'https://phys.org/' },
                { name: 'SciTecDaily', url: 'https://scitechdaily.com/' },
                { name: 'Nautilus', url: 'https://nautil.us/' },
                { name: 'New Atlas', url: 'https://newatlas.com/' },
                { name: 'Ars Technic', url: 'https://arstechnica.com/' },
                { name: 'Pop Mech', url: 'https://www.popularmechanics.com/' }
            ]
        },
        aiTools: [
            { name: 'Lumo', url: 'https://lumo.proton.me/u/1/' },
            { name: 'Pi', url: 'https://pi.ai/talk' },
            { name: 'Claude', url: 'https://claude.ai/new' },
            { name: 'Vibe', url: 'https://chat.mistral.ai/chat' },
            { name: 'Grok', url: 'https://grok.com/' },
            { name: 'Perplexity', url: 'https://www.perplexity.ai/' },
            { name: 'Gemini', url: 'https://gemini.google.com/app?hl=en-GB' },
            { name: 'CoPilot', url: 'https://copilot.microsoft.com/' },
            { name: 'ChatGPT', url: 'https://chat.openai.com/' }
        ]
    };

    // ═══════════════════════════════════════════════════════════════════
    // ⚙️  SCRIPT 2: THEMES & STATE (MERGED)
    // ═══════════════════════════════════════════════════════════════════
    const MAX_NOTE_ITEMS = 50;

    const THEMES = [
    { id: 'matrix',     bg: '#000',     fg: '#00FF00',  border: '#00FF00', dotSrc: 'fg', shadow: '0 0 3px rgba(0, 255, 0, 0.6)' },
    { id: 'ecosia',     bg: '#243027',     fg: '#fff',  border: '#647049', dotSrc: 'fg', shadow: '0 0 5px rgba(87, 104, 64, 0.5)' },
    { id: 'emerald',      bg: '#000', fg: '#00FF99', border: '#33FFBB', dotSrc: 'fg', shadow: '0 0 7px rgba(0, 255, 153, 0.9)' },
    { id: 'solar-flare',    bg: '#0A0A0A', fg: '#FF4500', border: '#FF7300', dotSrc: 'fg', shadow: '0 0 9px rgba(255,69,0,0.9)' },
    { id: 'acid-lime',    bg: '#000', fg: '#CCFF00', border: '#CCFF00', dotSrc: 'fg', shadow: '0 0 7px rgba(204, 255, 0, 0.9)' },
    { id: 'neon',       bg: '#000',     fg: '#FF00FF',  border: '#FF00FF', dotSrc: 'fg' },
    { id: 'cosmic',     bg: '#110022',  fg: '#DDA0DD',  border: '#DDA0DD', dotSrc: 'fg' },
    { id: 'retro',      bg: '#4B0000',  fg: '#FFFFFF',  border: '#FFFFFF', dotSrc: 'bg' },
    { id: 'westham-iron',      bg: '#4A001E', fg: '#00BFFF', border: '#00DFFF', dotSrc: 'fg', shadow: '0 0 11px rgba(0,191,255,1)' },
    { id: 'wolves-classic',    bg: '#001F3F', fg: '#FFD700', border: '#FFEA00', dotSrc: 'fg', shadow: '0 0 10px rgba(255,215,0,1)' },
    { id: 'wolves-electric',   bg: '#000F33', fg: '#FFD700', border: '#FFFF00', dotSrc: 'fg', shadow: '0 0 11px rgba(255,215,0,1)' },
    { id: 'galactic',   bg: '#001133',  fg: '#CCFFCC',  border: '#CCFFCC', dotSrc: 'fg' },
    { id: 'tron',       bg: '#001122',  fg: '#00FFFF',  border: '#00FFFF', dotSrc: 'fg' },
    { id: 'electric-blue',bg: '#000011', fg: '#00CCFF', border: '#00FFFF', dotSrc: 'fg', shadow: '0 0 7px rgba(0, 255, 255, 0.9)' },
    { id: 'city-nights', bg: '#001428', fg: '#6CABDD', border: '#8EC5F7', dotSrc: 'fg', shadow: '0 0 10px rgba(110,171,221,1)' },
    { id: 'steel-sky', bg: '#141414', fg: '#6CABDD', border: '#B0D9F4', dotSrc: 'fg', shadow: '0 0 7px rgba(176,217,244,0.9)' },
    { id: 'gunmetal', bg: '#111827', fg: '#E5E7EB', border: '#4B5563', dotSrc: 'fg', shadow: 'none' },
    { id: 'grey',       bg: '#222222',  fg: '#fff',     border: '#3b3b3b', dotSrc: 'fg' },
    { id: 'soft-charcoal', bg: '#141414', fg: '#F5F5F5', border: '#3B3B3B', dotSrc: 'fg', shadow: '0 0 4px rgba(0,0,0,0.9)' },
    { id: 'black',      bg: '#000',     fg: '#fff',     border: '#555',    dotSrc: 'fg' },
    { id: 'white',      bg: '#fff',     fg: '#000',     border: '#000',    dotSrc: 'bg' },
];

    FiveDot.config = {
        SMART_AI_GESTURES: SMART_AI_GESTURES,
        UI_POSITIONS: UI_POSITIONS,
        BG_COLORS: BG_COLORS,
        BG_ORDER: BG_ORDER,
        READER_FONTS: READER_FONTS,
        FONT_ORDER: FONT_ORDER,
        sites: CONFIG,
        MAX_NOTE_ITEMS: MAX_NOTE_ITEMS,
        THEMES: THEMES
    };
})(typeof window !== 'undefined' ? window : this);
//# sourceURL=fivedot-config.js

/*
 * Five Line Popup — reader.js
 * Shared sandbox namespace: window.FiveDot
 *
 * Tampermonkey runs every @require in the userscript sandbox, in order,
 * before the userscript body. `let`/`const` do not leak across files, so
 * each file publishes on window.FiveDot and reads the others from there.
 *
 * Load order (required):
 *   1. config.js   → FiveDot.config
 *   2. reader.js   → FiveDot.reader   (calls FiveDot.core when a gesture runs)
 *   3. core.js     → FiveDot.core     (calls FiveDot.reader when a dot runs)
 */

(function (root) {
    'use strict';

    var FiveDot = root.FiveDot = root.FiveDot || {};
    if (!FiveDot.config) {
        console.error('[FiveDot] config.js must be @require\'d before reader.js');
        return;
    }

    var BG_COLORS = FiveDot.config.BG_COLORS;
    var BG_ORDER = FiveDot.config.BG_ORDER;
    var READER_FONTS = FiveDot.config.READER_FONTS;
    var FONT_ORDER = FiveDot.config.FONT_ORDER;

    let readerState = {
        fontSize: localStorage.getItem('tm_reader_font_size') || '18',
        lineHeight: localStorage.getItem('tm_reader_line_height') || '1.5',
        maxWidth: localStorage.getItem('tm_reader_max_width') || '800',
        sidePadding: localStorage.getItem('tm_reader_side_padding') || '35',
        bgColor: localStorage.getItem('tm_reader_bg_color') || 'blue-grey',
        fontId: localStorage.getItem('tm_reader_font_id') || 'poppins'
    };

    // Load Google Fonts lazily
    const _loadedFonts = new Set(['georgia']);
    function loadGFont(fontObj) {
        if (!fontObj.gfont || _loadedFonts.has(fontObj.id)) return;
        _loadedFonts.add(fontObj.id);
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = `https://fonts.googleapis.com/css2?family=${fontObj.gfont}&display=swap`;
        document.head.appendChild(link);
    }

    const readerStyle = document.createElement('style');
    const initialColors = BG_COLORS[readerState.bgColor];
    const initialFont = READER_FONTS.find(f => f.id === readerState.fontId) || READER_FONTS[0];
    loadGFont(initialFont);
    readerStyle.innerHTML = `
    :root {
        --tm-font-size: ${readerState.fontSize}px;
        --tm-line-height: ${readerState.lineHeight};
        --tm-max-width: ${readerState.maxWidth}px;
        --tm-side-padding: ${readerState.sidePadding}px;
        --tm-bg-color: ${initialColors.bg};
        --tm-text-color: ${initialColors.text};
        --tm-link-color: ${initialColors.link};
        --tm-font-family: ${initialFont.stack};
    }

    #tm-reader-view {
        position: fixed; top: 0; left: 0; width: 100%; height: 100%;
        background-color: var(--tm-bg-color);
        color: var(--tm-text-color);
        z-index: 1000000; overflow-y: auto;
        padding: 20px var(--tm-side-padding) !important;
        font-family: var(--tm-font-family) !important;
        line-height: var(--tm-line-height) !important;
        display: none;
        transition: background-color 0.3s, color 0.3s;
        box-sizing: border-box !important;

        /* --- Dark Reader Bypass --- */
        isolation: isolate !important;
        filter: none !important;
    }

    #tm-reader-content {
        max-width: var(--tm-max-width) !important;
        margin: 60px auto 100px auto;
        font-size: var(--tm-font-size) !important;
    }

    #tm-reader-content p,
    #tm-reader-content li,
    #tm-reader-content span,
    #tm-reader-content div {
        font-size: 1em !important;
        line-height: var(--tm-line-height) !important;
        color: inherit !important;
    }

    /* ADDED: Explicit margins to ensure blank lines between paragraphs */
    #tm-reader-content p {
        margin-top: 0 !important;
        margin-bottom: 1.5em !important;
    }

    #tm-reader-content li {
        margin-bottom: 0.5em !important;
    }








    #tm-reader-content h1 { font-size: 1.8em !important; line-height: 1.2; font-weight: bold; margin-bottom: 0.5em; }
    #tm-reader-content h2 { font-size: 1.4em !important; font-weight: bold; margin-top: 1.5em; margin-bottom: 0.5em; }
    #tm-reader-content a { color: var(--tm-link-color) !important; text-decoration: underline; }

    #tm-reader-content img, #tm-reader-content video, #tm-reader-content iframe {
        max-width: 100% !important; height: auto !important;
        display: block !important; margin: 1.5em auto !important;
        border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.1);
    }

    /* ═══ READER MODE CLOSE BUTTON ═══ */
    #tm-reader-close {
        position: fixed; top: 10px; right: 10px;
        background: rgba(0,0,0,0.1); color: inherit;
        border: 1px solid rgba(128,128,128,0.3);
        padding: 2px 8px; border-radius: 25px;
        z-index: 1000001; cursor: pointer; font-weight: bold;
        backdrop-filter: blur(2px); -webkit-backdrop-filter: blur(2px);
    }

    #tm-progress-bar { position: fixed; top: 0; left: 0; height: 4px; background: #007bff; width: 0%; z-index: 1000002; }

    /* CONTROLS FIXES */
    .tm-slider-container {
        padding: 12px 16px !important;
        display: flex !important;
        flex-direction: column !important;
        gap: 8px !important;
        border-bottom: 1px solid rgba(128,128,128,0.15);
        box-sizing: border-box !important;
    }
    .tm-slider-header {
        display: flex !important;
        justify-content: space-between !important;
        font-size: 12px !important;
        font-weight: 350 !important;
        font-family: Arial, sans-serif !important;
        opacity: 0.8; margin-bottom: 4px !important;
        color: var(--popup-text);
        line-height: normal !important;
    }

    /* Range Input Reset */
    .tm-slider {
        -webkit-appearance: none !important;
        appearance: none !important;
        width: 100% !important;
        height: 24px !important; /* Height of thumb + room */
        background: transparent !important;
        outline: none !important;
        margin: 0 !important;
        padding: 0 !important;
        display: block !important;
        border: none !important;
        cursor: pointer !important;
    }

    /* The Track (The Line) - WebKit */
    .tm-slider::-webkit-slider-runnable-track {
        width: 100% !important;
        height: 4px !important;
        background: var(--popup-border) !important;
        border-radius: 2px !important;
        border: none !important;
        cursor: pointer !important;
    }

    /* The Thumb (The Dot) - WebKit */
    .tm-slider::-webkit-slider-thumb {
        -webkit-appearance: none !important;
        appearance: none !important;
        height: 20px !important;
        width: 20px !important;
        border-radius: 50% !important;
        background: var(--popup-text) !important;
        border: 2px solid var(--popup-border) !important;
        cursor: pointer !important;
        margin-top: -8px !important;
        box-shadow: 0 2px 4px rgba(0,0,0,0.2) !important;
    }

    /* Firefox Specific Styles */
    .tm-slider::-moz-range-track {
        width: 100% !important;
        height: 4px !important;
        background: var(--popup-border) !important;
        border-radius: 2px !important;
        border: none !important;
        cursor: pointer !important;
    }
    .tm-slider::-moz-range-thumb {
        height: 20px !important;
        width: 20px !important;
        border: 2px solid var(--popup-border) !important;
        border-radius: 50% !important;
        background: var(--popup-text) !important;
        cursor: pointer !important;
        box-shadow: 0 2px 4px rgba(0,0,0,0.2) !important;
    }

    /* Checkbox Reset */
    .tm-checkbox {
        appearance: none !important;
        -webkit-appearance: none !important;
        width: 20px !important;
        height: 20px !important;
        min-width: 20px !important;
        min-height: 20px !important;
        max-width: 20px !important;
        max-height: 20px !important;
        margin-left: auto !important;
        border: 2px solid var(--popup-border) !important;
        border-radius: 4px !important;
        background: transparent !important;
        position: relative !important;
        cursor: pointer !important;
        box-sizing: border-box !important;
        padding: 0 !important;
        display: inline-block !important;
    }
    .tm-checkbox:checked { background: var(--popup-text) !important; }
    .tm-checkbox:checked::after {
        content: '✔'; position: absolute; top: 50%; left: 50%;
        transform: translate(-50%, -50%); color: var(--popup-bg); font-size: 12px;
        line-height: 1 !important;
    }
`;
    document.head.appendChild(readerStyle);

    // ═══════════════════════════════════════════════════════════════════
    // 🛠️  READER MODE FUNCTIONS
    // ═══════════════════════════════════════════════════════════════════

    let readerView, isReaderActive = false;
    const hostname = window.location.hostname;
    let autoSites = [];

    // Load auto-sites from localStorage
    try {
        autoSites = JSON.parse(localStorage.getItem('tm_auto_reader_sites') || '[]');
    } catch(e) {
        autoSites = [];
    }

    function createReaderView() {
        const rv = document.createElement('div');
        rv.id = 'tm-reader-view';
        rv.setAttribute('data-darkreader-ignore', ''); // Prevents Dark Reader interference
        rv.innerHTML = `
            <div id="tm-progress-bar"></div>
            <button id="tm-reader-close">✕</button>
            <div id="tm-reader-content"></div>
        `;
        document.body.appendChild(rv);

        document.getElementById('tm-reader-close').onclick = () => toggleReaderMode();

        return rv;
    }

    function cycleReaderBackground() {
        const currentIndex = BG_ORDER.indexOf(readerState.bgColor);
        const nextIndex = (currentIndex + 1) % BG_ORDER.length;
        const nextBgKey = BG_ORDER[nextIndex];

        readerState.bgColor = nextBgKey;
        localStorage.setItem('tm_reader_bg_color', nextBgKey);

        const colors = BG_COLORS[nextBgKey];
        const root = document.documentElement.style;
        const readerView = document.getElementById('tm-reader-view');
        const readerContent = document.getElementById('tm-reader-content');

        root.setProperty('--tm-bg-color', colors.bg);
        root.setProperty('--tm-text-color', colors.text);
        root.setProperty('--tm-link-color', colors.link);

        // Handle light mode overrides for light backgrounds
        const isLightBg = ['white', 'light-grey', 'parchment'].includes(nextBgKey);
        if (readerView) {
            readerView.style.forcedColorAdjust = isLightBg ? 'none' : '';
            readerView.style.webkitPrintColorAdjust = isLightBg ? 'exact' : '';
            readerView.style.colorScheme = isLightBg ? 'only light' : '';
        }
        if (readerContent) {
            readerContent.style.forcedColorAdjust = isLightBg ? 'none' : '';
            readerContent.style.webkitPrintColorAdjust = isLightBg ? 'exact' : '';
        }

        // Show toast with current background name
        const bgNames = {
            'dark-grey': 'Dark Grey',
            'green-grey': 'Green Grey',
            'charcoal-blue': 'Charcoal Blue',
            'white': 'White',
            'light-grey': 'Light Grey',
            'blue-grey': 'Blue Grey',
            'dark-parchment': 'Dark Parchment',
            'parchment': 'Parchment'
        };
        FiveDot.core.toast(`Background: ${bgNames[nextBgKey]}`);
    }

    function applyFontToReader(fontStack) {
        document.documentElement.style.setProperty('--tm-font-family', fontStack);
        const targets = document.querySelectorAll(
            '#tm-reader-view, #tm-reader-content, #tm-reader-content p, ' +
            '#tm-reader-content li, #tm-reader-content span, #tm-reader-content div, ' +
            '#tm-reader-content h1, #tm-reader-content h2, #tm-reader-content h3, ' +
            '#tm-reader-content h4, #tm-reader-content blockquote'
        );
        targets.forEach(el => { el.style.setProperty('font-family', fontStack, 'important'); });
    }

    function cycleReaderFont() {
        const currentIndex = FONT_ORDER.indexOf(readerState.fontId);
        const nextIndex = (currentIndex + 1) % FONT_ORDER.length;
        const nextFontId = FONT_ORDER[nextIndex];
        const nextFont = READER_FONTS[nextIndex];

        loadGFont(nextFont);

        readerState.fontId = nextFontId;
        localStorage.setItem('tm_reader_font_id', nextFontId);

        applyFontToReader(nextFont.stack);
        FiveDot.core.toast(`Font: ${nextFont.label}`);
    }

    function toggleReaderMode() {
        if (!readerView) readerView = createReaderView();

        if (isReaderActive) {
            readerView.style.display = 'none';
            document.body.style.overflow = '';
            isReaderActive = false;
            FiveDot.core.hideAllPopups();
            return;
        }

        let articleContent;
        let articleTitle;

        // --- SMART EXTRACTION LOGIC ---

        if (hostname.includes('spectator') || hostname.includes('telegraph')) {
            try {
                const docClone = document.cloneNode(true);
                const reader = new Readability(docClone);
                const parsed = reader.parse();
                if (parsed && parsed.content) {
                    articleContent = parsed.content;
                    articleTitle = parsed.title;
                }
            } catch (e) { console.error("Paywall clone Readability failed", e); }
        }

        if (!articleContent) {
            try {
                const reader = new Readability(document.cloneNode(true));
                const parsed = reader.parse();
                if (parsed && parsed.content && parsed.textContent.length > 200) {
                    articleContent = parsed.content;
                    articleTitle = parsed.title;
                }
            } catch (e) {
                console.error("Readability Parsing Failed", e);
            }
        }

        if (!articleContent) {
            const targetContainer =
                document.querySelector('.entry-content') ||
                document.querySelector('.article-content') ||
                document.querySelector('[data-testid="article-body"]') ||
                document.querySelector('.post-content') ||
                document.querySelector('article') ||
                document.querySelector('main');

            if (targetContainer) {
                const tempDiv = document.createElement('div');
                tempDiv.innerHTML = targetContainer.innerHTML;
                articleContent = tempDiv.innerHTML;
                articleTitle = document.querySelector('h1')?.textContent || document.title;
            }
        }
        // ---------------------------

        if (articleContent) {
            const tempDiv = document.createElement('div');
            tempDiv.innerHTML = articleContent;

            const selectorsToRemove = [
                'nav', 'header', 'footer', 'aside', '.sidebar',
                '.author-bio', '.related-articles', '.ad-slot',
                '.inline-cta', '.comment-count', '.share-tools',
                '.social-share', '.subscribe-banner', '.login-prompt',
                '[class*="related"]', '[class*="share"]', '[class*="ad-"]',
                'button', '.video-player', 'figure.caption',
                '.ad-container', '[class*="advert"]', '[id*="ad-"]',
                '.ads', 'ins', 'script', 'style', '.comments-area'
            ];

            selectorsToRemove.forEach(selector => {
                tempDiv.querySelectorAll(selector).forEach(el => el.remove());
            });

            const content = document.getElementById('tm-reader-content');
            content.innerHTML = `<h1>${articleTitle}</h1><hr style="border:0;border-top:1px solid rgba(128,128,128,0.2);margin:1.5em 0;">${tempDiv.innerHTML}`;

            const colors = BG_COLORS[readerState.bgColor];
            const root = document.documentElement.style;
            root.setProperty('--tm-bg-color', colors.bg);
            root.setProperty('--tm-text-color', colors.text);
            root.setProperty('--tm-link-color', colors.link);

            const isLightBg = ['white', 'light-grey', 'parchment'].includes(readerState.bgColor);
            readerView.style.forcedColorAdjust = isLightBg ? 'none' : '';
            readerView.style.webkitPrintColorAdjust = isLightBg ? 'exact' : '';
            readerView.style.colorScheme = isLightBg ? 'only light' : '';

            content.style.forcedColorAdjust = isLightBg ? 'none' : '';
            content.style.webkitPrintColorAdjust = isLightBg ? 'exact' : '';

            readerView.style.display = 'block';
            document.body.style.overflow = 'hidden';
            isReaderActive = true;

            const currentFont = READER_FONTS.find(f => f.id === readerState.fontId) || READER_FONTS[0];
            applyFontToReader(currentFont.stack);
            FiveDot.core.hideAllPopups();

            if (FiveDot.core.buttonsVisible) {
                FiveDot.core.hideButtons();
                FiveDot.core.buttonsVisible = false;
            }

            const pb = document.getElementById('tm-progress-bar');
            readerView.onscroll = () => {
                const scrolled = (readerView.scrollTop / (readerView.scrollHeight - readerView.clientHeight)) * 100;
                pb.style.width = `${scrolled}%`;
            };
        } else {
            FiveDot.core.toast('No article found to read.');
        }
    }


    function toggleAutoRead(isChecked) {
        let sites = JSON.parse(localStorage.getItem('tm_auto_reader_sites') || '[]');
        if (isChecked && !sites.includes(hostname)) {
            sites.push(hostname);
            FiveDot.core.toast(`Auto-read enabled for ${hostname}`);
        } else if (!isChecked) {
            sites = sites.filter(s => s !== hostname);
            FiveDot.core.toast(`Auto-read disabled for ${hostname}`);
        }
        localStorage.setItem('tm_auto_reader_sites', JSON.stringify(sites));
        autoSites = sites;
    }

    function updateFontSize(size) {
        readerState.fontSize = size;
        document.documentElement.style.setProperty('--tm-font-size', size + 'px');
        localStorage.setItem('tm_reader_font_size', size);
    }

    function updateLineHeight(size) {
        readerState.lineHeight = size;
        document.documentElement.style.setProperty('--tm-line-height', size);
        localStorage.setItem('tm_reader_line_height', size);
    }

    function updateMaxWidth(size) {
        readerState.maxWidth = size;
        document.documentElement.style.setProperty('--tm-max-width', size + 'px');
        localStorage.setItem('tm_reader_max_width', size);
    }

    function updateSidePadding(size) {
        readerState.sidePadding = size;
        document.documentElement.style.setProperty('--tm-side-padding', size + 'px');
        localStorage.setItem('tm_reader_side_padding', size);
    }

    // Initialize CSS vars
    document.documentElement.style.setProperty('--tm-font-size', readerState.fontSize + 'px');
    document.documentElement.style.setProperty('--tm-line-height', readerState.lineHeight);
    document.documentElement.style.setProperty('--tm-max-width', readerState.maxWidth + 'px');
    document.documentElement.style.setProperty('--tm-side-padding', readerState.sidePadding + 'px');
    const initColors = BG_COLORS[readerState.bgColor];
    document.documentElement.style.setProperty('--tm-bg-color', initColors.bg);
    document.documentElement.style.setProperty('--tm-text-color', initColors.text);
    document.documentElement.style.setProperty('--tm-link-color', initColors.link);
    const initFont = READER_FONTS.find(f => f.id === readerState.fontId) || READER_FONTS[0];
    document.documentElement.style.setProperty('--tm-font-family', initFont.stack);

    // Auto-open reader mode if enabled for this site
    if (autoSites.includes(hostname) && window.location.pathname.length > 2) {
        setTimeout(function () { if (FiveDot.core) toggleReaderMode(); }, 1500);
    }

    function copyReaderText() {
        const contentDiv = document.getElementById('tm-reader-content');
        if (!contentDiv || !isReaderActive) {
            FiveDot.core.toast('Reader mode is empty or inactive.');
            return;
        }

        const textToCopy = contentDiv.innerText;

        FiveDot.core.reliableCopy(textToCopy, () => {
            FiveDot.core.toast('Reader text copied!');
        }, () => {
            FiveDot.core.toast('Failed to copy text.');
        });
    }

    FiveDot.reader = {
        get state() { return readerState; },
        get isActive() { return isReaderActive; },
        get hostname() { return hostname; },
        get autoSites() { return autoSites; },
        loadGFont: loadGFont,
        toggleReaderMode: toggleReaderMode,
        toggleAutoRead: toggleAutoRead,
        cycleReaderBackground: cycleReaderBackground,
        cycleReaderFont: cycleReaderFont,
        updateFontSize: updateFontSize,
        updateLineHeight: updateLineHeight,
        updateMaxWidth: updateMaxWidth,
        updateSidePadding: updateSidePadding,
        copyReaderText: copyReaderText,
        applyFontToReader: applyFontToReader
    };
})(typeof window !== 'undefined' ? window : this);
//# sourceURL=fivedot-reader.js

/*
 * Five Line Popup — core.js
 * Install THIS file as the userscript. Host config.js and reader.js,
 * then replace YOUR_HOST in the two @require lines above.
 * Do not @require this file (that would run it twice).
 *
 * Shared sandbox namespace: window.FiveDot
 * Load order: config.js → reader.js → core.js
 *   FiveDot.config  data only
 *   FiveDot.reader  reader mode (calls FiveDot.core when a gesture runs)
 *   FiveDot.core    dots, notes, swipes (calls FiveDot.reader when a dot runs)
 */

(function (root) {
    'use strict';

    var FiveDot = root.FiveDot = root.FiveDot || {};
    if (!FiveDot.config || !FiveDot.reader) {
        console.error('[FiveDot] @require order must be config.js, then reader.js, before this script.');
        return;
    }

    var SMART_AI_GESTURES = FiveDot.config.SMART_AI_GESTURES;
    var UI_POSITIONS = FiveDot.config.UI_POSITIONS;
    var CONFIG = FiveDot.config.sites;
    var MAX_NOTE_ITEMS = FiveDot.config.MAX_NOTE_ITEMS;
    var THEMES = FiveDot.config.THEMES;

    let state = GM_getValue('parking_box', {
        tabs: [],
        notes: [],
        theme: 'default',
        dotStyle: 'fixed'
    });
    let saveTimer;

    // ═══════════════════════════════════════════════════════════════════
    // 🛠️  SCRIPT 2: THEME INJECTION
    // ═══════════════════════════════════════════════════════════════════

    function addStyle(css) {
        const style = document.createElement('style');
        style.textContent = css;
        (document.head || document.documentElement).appendChild(style);
    }

    let themeCSS = ':root {';
themeCSS += `
    --dot-color-theme: #00FF00;
    --dot-color-search: #0066FF;
    --dot-color-reading: #666666;
    --dot-color-ai: #CC00FF;
    --dot-color-note: #FF6600;
    --dot-hover-theme: #00DD00;
    --dot-hover-search: #0055DD;
    --dot-hover-reading: #555555;
    --dot-hover-ai: #BB00DD;
    --dot-hover-note: #DD5500;
    --popup-text-shadow: none;
`;

THEMES.forEach((theme, index) => {
    const shadowRule = theme.shadow ? `text-shadow: ${theme.shadow};` : 'text-shadow: none;';

    if (index === 0) {
        themeCSS += `
            --popup-bg: ${theme.bg};
            --popup-text: ${theme.fg};
            --popup-border: ${theme.border};
            --popup-hover: rgba(255,255,255,0.1);
            --popup-focus-shadow: 0 0 0 2px ${theme.border};
            --popup-note-btn-bg: ${theme.bg};
        `;
    }
    themeCSS += `
        &[data-fivedot-theme="${theme.id}"] {
            --popup-bg: ${theme.bg};
            --popup-text: ${theme.fg};
            --popup-border: ${theme.border};
            --popup-hover: rgba(255,255,255,0.1);
            --popup-focus-shadow: 0 0 0 2px ${theme.border};
            --popup-note-btn-bg: ${theme.bg};
            --popup-text-shadow: ${theme.shadow || 'none'};
        }
    `;
});
themeCSS += `
    &[data-fivedot-theme="original_white"] {
        --popup-hover: rgba(0,0,0,0.1);
    }
`;
themeCSS += '}';
addStyle(themeCSS);

    addStyle(`
    [data-fivedot-element="true"] {
        forced-color-adjust: none !important;
        -webkit-print-color-adjust: exact !important;
        color-scheme: only light !important;
    }

    [data-fivedot-element="true"][id="theme-dot"] > div {
        box-shadow: 0 2px 6px rgba(0,0,0,0.3) !important;
        background: var(--dot-color-theme) !important;
    }

    [data-fivedot-element="true"][id="search-dot"] > div {
        box-shadow: 0 2px 6px rgba(0,0,0,0.3) !important;
        background: var(--dot-color-search) !important;
    }

    [data-fivedot-element="true"][id="reading-dot"] > div {
        box-shadow: 0 2px 6px rgba(0,0,0,0.3) !important;
        background: var(--dot-color-reading) !important;
    }

    [data-fivedot-element="true"][id="ai-dot"] > div {
        box-shadow: 0 2px 6px rgba(0,0,0,0.3) !important;
        background: var(--dot-color-ai) !important;
    }

    [data-fivedot-element="true"][id="note-dot"] > div {
        box-shadow: 0 2px 6px rgba(0,0,0,0.3) !important;
        background: var(--dot-color-note) !important;
    }

    @media (hover: hover) {
        [data-fivedot-element="true"][id="theme-dot"]:hover > div {
            background: var(--dot-hover-theme) !important;
        }
        [data-fivedot-element="true"][id="search-dot"]:hover > div {
            background: var(--dot-hover-search) !important;
        }
        [data-fivedot-element="true"][id="reading-dot"]:hover > div {
            background: var(--dot-hover-reading) !important;
        }
        [data-fivedot-element="true"][id="ai-dot"]:hover > div {
            background: var(--dot-hover-ai) !important;
        }
        [data-fivedot-element="true"][id="note-dot"]:hover > div {
            background: var(--dot-hover-note) !important;
        }
    }

    [data-fivedot-element="true"][id$="-dot"][aria-expanded="true"] > div {
        box-shadow: 0 0 0 3px #FF9800, 0 2px 6px rgba(0,0,0,0.3) !important;
    }

    [data-fivedot-element="true"][id$="-dot"].active > div {
        box-shadow: 0 0 0 3px #FF9800, 0 2px 6px rgba(0,0,0,0.3) !important;
    }

    [data-fivedot-element="true"][role="menuitem"],
    [data-fivedot-element="true"] textarea,
    [data-fivedot-element="true"] input {
         text-shadow: var(--popup-text-shadow) !important;
    }
`);

function applyTheme(themeId) {
    const theme = THEMES.find(t => t.id === themeId) || THEMES[0];
    state.theme = theme.id;
    document.documentElement.setAttribute('data-fivedot-theme', theme.id);

    // Grab the inner visual dot elements directly from the DOM
    const themeDotDiv = document.querySelector('#theme-dot > div');
    const searchDotDiv = document.querySelector('#search-dot > div');
    const readingDotDiv = document.querySelector('#reading-dot > div');
    const aiDotDiv = document.querySelector('#ai-dot > div');
    const noteDotDiv = document.querySelector('#note-dot > div');

    if (state.dotStyle === 'themed') {
        const sourceColor = theme.dotSrc === 'fg' ? theme.fg : theme.bg;

        // Set CSS variables
        ['theme', 'search', 'reading', 'ai', 'note'].forEach(name => {
            document.documentElement.style.setProperty(`--dot-color-${name}`, sourceColor);
            document.documentElement.style.setProperty(`--dot-hover-${name}`, theme.border);
        });

        // Directly apply matched theme color to all five dots (with !important to beat stylesheet)
        if (themeDotDiv) themeDotDiv.style.setProperty('background', sourceColor, 'important');
        if (searchDotDiv) searchDotDiv.style.setProperty('background', sourceColor, 'important');
        if (readingDotDiv) readingDotDiv.style.setProperty('background', sourceColor, 'important');
        if (aiDotDiv) aiDotDiv.style.setProperty('background', sourceColor, 'important');
        if (noteDotDiv) noteDotDiv.style.setProperty('background', sourceColor, 'important');

    } else {
        // Fixed mode: restore distinct multi-coloured palette
        document.documentElement.style.setProperty('--dot-color-theme', '#00FF00');
        document.documentElement.style.setProperty('--dot-color-search', '#0066FF');
        document.documentElement.style.setProperty('--dot-color-reading', '#666666');
        document.documentElement.style.setProperty('--dot-color-ai', '#CC00FF');
        document.documentElement.style.setProperty('--dot-color-note', '#FF6600');

        // Directly restore individual fixed colors (forcing first dot to green #00FF00)
        if (themeDotDiv) themeDotDiv.style.setProperty('background', '#00FF00', 'important');
        if (searchDotDiv) searchDotDiv.style.setProperty('background', '#0066FF', 'important');
        if (readingDotDiv) readingDotDiv.style.setProperty('background', '#666666', 'important'); // or keep as below

        if (aiDotDiv) aiDotDiv.style.setProperty('background', '#CC00FF', 'important');
        if (noteDotDiv) noteDotDiv.style.setProperty('background', '#FF6600', 'important');
    }




}


    function reliableCopy(text, successCallback, errorCallback) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(successCallback).catch(() => {
                fallbackCopy(text, successCallback, errorCallback);
            });
        } else {
            fallbackCopy(text, successCallback, errorCallback);
        }
    }

    function fallbackCopy(text, successCallback, errorCallback) {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'absolute';
        ta.style.left = '-9999px';
        ta.style.top = '0';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        try {
            const successful = document.execCommand('copy');
            if (successful) {
                successCallback();
            } else {
                errorCallback();
            }
        } catch (err) {
            errorCallback();
        }
        document.body.removeChild(ta);
    }

    // ═══════════════════════════════════════════════════════════════════
    // 🛠️  SCRIPT 1: MOBILE SWIPE SYSTEM
    // ═══════════════════════════════════════════════════════════════════

    let touchStartX = 0;
    let touchStartY = 0;
    let touchStartTime = 0;
    let doubleTapLastTap = 0;
    let swipeInProgress = false;

    function flashDotError(dot) {
        const visualDot = dot.querySelector('div');
        if (visualDot) {
            const originalColor = visualDot.style.background;
            const originalShadow = visualDot.style.boxShadow;
            visualDot.style.background = '#FF9800';
            visualDot.style.boxShadow = '0 0 0 3px #FF9800';
            setTimeout(() => {
                visualDot.style.background = originalColor;
                visualDot.style.boxShadow = originalShadow;
            }, 800);
        }
    }

    function addMobileSwipes(dot) {
        dot.addEventListener('touchstart', (e) => {
            touchStartX = e.touches[0].clientX;
            touchStartY = e.touches[0].clientY;
            touchStartTime = Date.now();
            swipeInProgress = false;
        }, { passive: false });

        dot.addEventListener('touchmove', (e) => {
            if (swipeInProgress) {
                e.preventDefault();
                return;
            }
            const touchCurrentX = e.touches[0].clientX;
            const touchCurrentY = e.touches[0].clientY;
            const deltaX = touchCurrentX - touchStartX;
            const deltaY = touchCurrentY - touchStartY;
            if (Math.abs(deltaX) > 30 && Math.abs(deltaX) > Math.abs(deltaY) * 1.5) {
                e.preventDefault();
                swipeInProgress = true;
            }
        }, { passive: false });

        dot.addEventListener('touchend', (e) => {
            if (!swipeInProgress) return;
            const touchEndX = e.changedTouches[0].clientX;
            const deltaX = touchEndX - touchStartX;
            const duration = Date.now() - touchStartTime;

            if (Math.abs(deltaX) > 60 && duration < 400) {
                e.preventDefault();
                e.stopPropagation();
                const title = document.title || window.location.href;
                const url = window.location.href;

                if (deltaX > 0) {
                    const perplexityPrompt = SMART_AI_GESTURES.summarize.prompt(title, url);
                    window.open(`${SMART_AI_GESTURES.summarize.ai}${encodeURIComponent(perplexityPrompt)}`, '_blank');
                } else {
                    const grokPrompt = SMART_AI_GESTURES.explain.prompt(title, url);
                    reliableCopy(grokPrompt, () => {
                        toast('Prompt copied! Opening Grok...');
                        setTimeout(() => {
                            window.open(SMART_AI_GESTURES.explain.ai, '_blank');
                        }, 500);
                    }, () => {
                        toast('Copy failed');
                        flashDotError(dot);
                    });
                }
                hideAllPopups();
                swipeInProgress = false;
            } else {
                swipeInProgress = false;
            }
        }, { passive: false });
    }

    // ═══════════════════════════════════════════════════════════════════
    // 🛠️  SCRIPT 2: NOTE & SAVE UTILITIES
    // ═══════════════════════════════════════════════════════════════════

    function isValidURL(url) {
        return url && url.match(/^https?:\/\/.+/);
    }

    function save() {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => {
            try {
                GM_setValue('parking_box', state);
            } catch(e) {
                console.error('FiveDot Script: Save failed', e);
                toast('Save failed');
            }
        }, 300);
    }

    function toast(msg) {
        const t = document.createElement('div');
        t.textContent = msg;
        t.setAttribute('role', 'status');
        t.setAttribute('aria-live', 'polite');
        t.style.cssText = `
            position:fixed !important; bottom: 50% !important; left: 50% !important;
            transform: translate(-50%, -50%) !important;
            background: var(--popup-bg) !important; color: var(--popup-text) !important;
            padding: 10px 20px !important; border: 2px solid var(--popup-border) !important;
            border-radius: 8px !important; font: 14px 'Courier New' !important;
            z-index: 2147483647 !important; opacity: 0; transition:opacity .4s !important;
        `;
        masterContainer.appendChild(t)
        setTimeout(() => t.style.opacity = '1', 50);
        setTimeout(() => {
            t.style.opacity = '0';
            setTimeout(() => t.remove(), 400);
        }, 1500);
    }

    function addNote(text) {
        if (state.tabs.length + state.notes.length >= MAX_NOTE_ITEMS) {
            toast(`Max capacity (${MAX_NOTE_ITEMS} items)`);
            return;
        }
        state.notes.push({ text, timestamp: Date.now() });
        save();
        renderNotePopup();
    }

    function parkTab() {
        const url = location.href;
        if (!isValidURL(url)) {
            toast('Invalid URL');
            return;
        }
        if (state.tabs.some(t => t.url === url)) {
            toast('Already parked');
            return;
        }
        if (state.tabs.length + state.notes.length >= MAX_NOTE_ITEMS) {
            toast(`Max capacity (${MAX_NOTE_ITEMS} items)`);
            return;
        }
        const title = document.title || 'Untitled';
        const favicon = [...document.querySelectorAll('link[rel*="icon"]')]
            .map(l => l.href).find(h => h) || '';
        state.tabs.push({
            url,
            title,
            favicon,
            timestamp: Date.now()
        });
        save();
        toast(`Parked: ${title.slice(0,25)}…`);
        renderNotePopup();
    }

    function unparkTab(i) {
        const tab = state.tabs[i];
        if (!isValidURL(tab.url)) {
            toast('Invalid URL');
            return;
        }
        window.open(tab.url, '_blank');
        state.tabs.splice(i, 1);
        save();
        renderNotePopup();
    }

    function removeParkedTab(i) {
        state.tabs.splice(i, 1);
        save();
        renderNotePopup();
        toast('Tab trashed');
    }

    function removeNote(i) {
        state.notes.splice(i, 1);
        save();
        renderNotePopup();
        toast('Note trashed');
    }

    function copyNote(text) {
        reliableCopy(text, () => {
            toast('Copied to clipboard');
        }, () => {
            toast('Copy failed');
        });
    }

    function clearAllNotes() {
        if (state.notes.length === 0 && state.tabs.length === 0) return;
        if (confirm('Clear all notes and parked tabs?')) {
            state.notes = [];
            state.tabs = [];
            save();
            renderNotePopup();
            toast('All cleared');
        }
    }

    function btnEl(text, click, _unusedBg) {
        const el = document.createElement('div');
        el.textContent = text;
        el.setAttribute('role', 'button');
        el.setAttribute('tabindex', '0');
        el.style.cssText = `
            display:block; margin:6px 0; padding:8px;
            background: transparent;
            border: 1px solid var(--popup-border);
            color: var(--popup-text);
            cursor:pointer; text-align:center;
            border-radius: 22px;
            font-size: 14px !important;
            font-weight: 350 !important;
            font-family: Arial, sans-serif !important;
            transition: background 0.2s ease;
        `;
        el.onclick = click;

        el.addEventListener('mouseenter', () => el.style.background = 'var(--popup-hover)');
        el.addEventListener('mouseleave', () => el.style.background = 'transparent');

        el.onkeydown = (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                click();
            }
        };
        return el;
    }

    function typeNote() {
        hideAllPopups();
        const overlay = document.createElement('div');
        overlay.id = 'note-type-overlay';
        overlay.setAttribute('data-fivedot-element', 'true');
        overlay.style.cssText = `
            position:fixed !important; inset:0 !important; background:rgba(0,0,0,0.8) !important;
            z-index:2147483647 !important; display:flex !important; align-items:center !important; justify-content:center !important;
        `;
        const box = document.createElement('div');
        box.style.cssText = `
            width:90% !important; max-width:400px !important; background:var(--popup-bg) !important; color:var(--popup-text) !important;
            border:2px solid var(--popup-border) !important; border-radius:22px !important; padding:16px !important;
            font:14px Arial, sans-serif !important; font-weight: 350 !important;
        `;
        const ta = document.createElement('textarea');
        ta.placeholder = 'Type your note…';
        ta.style.cssText = `
            width:100% !important; height:120px !important; background:var(--popup-note-btn-bg) !important; color:var(--popup-text) !important;
            border:1px solid var(--popup-border) !important; resize:none !important; font:inherit !important; margin-bottom: 12px !important;
        `;
        const btns = document.createElement('div');
        btns.style.cssText = 'text-align:right !important; display: flex; gap: 8px;';
        const saveBtn = btnEl('Save', () => {
            const txt = ta.value.trim();
            if (txt) addNote(txt);
            else toast('Empty note discarded');
            overlay.remove();
        }, null);
        saveBtn.style.flex = '1';
        const cancelBtn = btnEl('Cancel', () => {
            overlay.remove();
        }, null);
        cancelBtn.style.flex = '1';
        btns.appendChild(cancelBtn);
        btns.appendChild(saveBtn);
        box.append(ta, btns);
        overlay.appendChild(box);
        masterContainer.appendChild(overlay)
        ta.focus();
    }


    //     // ═══════════════════════════════════════════════════════════════════
    // 🛠️  SCRIPT 1: CORE LOGIC
    // ═══════════════════════════════════════════════════════════════════

    // --- 🛡️ ZOOM IMMUNITY CONTAINER ---
    let masterContainer = document.getElementById('fivedot-master');
    if (!masterContainer) {
        masterContainer = document.createElement('div');
        masterContainer.id = 'fivedot-master';
        masterContainer.setAttribute('data-fivedot-element', 'true');
        masterContainer.style.cssText = `
            position: fixed !important; inset: 0 !important;
            pointer-events: none !important; z-index: 2147483647 !important;
            transform-origin: bottom center !important;
            width: 100vw !important; height: 100vh !important;
        `;
        document.documentElement.appendChild(masterContainer);

        // Mathematically reverse the browser's viewport zoom
        function applyZoomImmunity() {
            const isPortrait = window.innerHeight >= window.innerWidth;
            const trueWidth = isPortrait ? Math.min(screen.width, screen.height) : Math.max(screen.width, screen.height);
            let scale = window.innerWidth / trueWidth;
            scale = Math.max(0.4, Math.min(scale, 1.5)); // Keep within safe limits
            masterContainer.style.transform = `scale(${scale})`;
        }
        window.addEventListener('resize', applyZoomImmunity);
        applyZoomImmunity();
    }
    // ----------------------------------

    let lastScrollY = window.scrollY;
    let buttonsVisible = true;
    let scrollHandlerEnabled = false;
    let activePopup = null;
    let scrollTicking = false;

    let pressTimer;
    let isLongPress = false;
    let longPressFiredAt = 0;
    let lastTouchAt = 0;
    const LONG_PRESS_DURATION = 300;
    const STORAGE_KEY = 'threedot_manually_hidden';

    let themeDot, searchDot, readingDot, aiDot, noteDot;
    let searchPopup, readingPopup, aiPopup, altReadingPopup, notePopup;
    const dotIds = ['theme-dot', 'search-dot', 'reading-dot', 'ai-dot', 'note-dot'];
    const popupIds = ['search-popup', 'reading-popup', 'ai-popup', 'alt-reading-popup', 'note-popup'];

    const isMojeekSearch = window.location.hostname.includes('mojeek.com') && window.location.search.includes('q=');

    // Now these pull directly from the UI_POSITIONS config at the top of your script
    const DOT_BOTTOM_POS = isMojeekSearch ? UI_POSITIONS.mojeekDotsBottom : UI_POSITIONS.dotsBottom;
    const POPUP_BOTTOM_POS = isMojeekSearch ? UI_POSITIONS.mojeekPopupsBottom : UI_POSITIONS.popupsBottom;

    let manuallyHidden = false;
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved !== null) manuallyHidden = saved === 'true';
    } catch (e) { console.warn('Could not access localStorage:', e); }

    function extractArticleHeadline() {
        const headlines = [
            document.querySelector('h1'),
            document.querySelector('meta[property="og:title"]'),
            document.querySelector('meta[name="twitter:title"]'),
            document.querySelector('title')
        ];
        for (let element of headlines) {
            if (element) {
                let text = element.content || element.textContent || element.innerText;
                if (text && text.length > 0) {
                    text = text.replace(/\|.*$/, '').replace(/-.*News.*$/i, '').replace(/^BBC\s+/i, '').replace(/^Reuters\s+/i, '').replace(/\d{4}-\d{2}-\d{2}/, '').trim();
                    if (text.length > 3) return text;
                }
            }
        }
        return null;
    }
    function extractArticleSlug() {
        const pathname = window.location.pathname;
        const parts = pathname.split('/');
        let slug = parts[parts.length - 1];
        if (!slug || slug.length === 0) slug = parts[parts.length - 2];
        if (slug && slug.length > 0) {
            slug = slug.replace(/\.(html|htm|php|asp|aspx)$/i, '');
            return slug.replace(/-/g, ' ').trim();
        }
        return null;
    }
    function getCurrentQuery() {
        const urlParams = new URLSearchParams(window.location.search);
        let query = urlParams.get('query') || urlParams.get('q') || urlParams.get('p') || urlParams.get('search') || urlParams.get('text');
        if (query) return query.trim();
        const input = document.querySelector('input[name="query"], input[name="q"], input[type="search"], input#q, input#search, input[name="p"], input#sb_form_q, input[aria-label*="Search"], input[placeholder*="search" i], input[placeholder*="Search"]');
        if (input && input.value.trim() !== '' && input.value.trim().toLowerCase() !== 'search') return input.value.trim();
        let title = document.title;
        const searchPattern = /(search results for|search|search for|query|find) ["']?(.+?)["']? -/i;
        let match = title.match(searchPattern);
        if (match && match[2]) return match[2].trim();
        const headline = extractArticleHeadline();
        if (headline) return headline;
        const slug = extractArticleSlug();
        if (slug) return slug;
        return null;
    }

    function createDot(id, leftOffset, size = 'normal') {
        const dot = document.createElement('div');
        dot.id = id;
        dot.setAttribute('role', 'button');
        dot.setAttribute('tabindex', '0');
        dot.setAttribute('data-fivedot-element', 'true');
        dot.setAttribute('aria-expanded', 'false');

        let ariaLabel = 'Menu';
        if (id === 'search-dot') ariaLabel = 'Search menu';
        else if (id === 'reading-dot') ariaLabel = 'Reading menu';
        else if (id === 'ai-dot') ariaLabel = 'AI tools menu';
        else if (id === 'theme-dot') ariaLabel = 'Cycle themes';
        else if (id === 'note-dot') {
            ariaLabel = 'Open notes and parked tabs';
            dot.setAttribute('aria-haspopup', 'true');
        }
        dot.setAttribute('aria-label', ariaLabel);

        const leftPosition = isMojeekSearch ? `calc(50% - 3px + ${leftOffset}px)` : `calc(50% + ${leftOffset}px)`;
        dot.style.cssText = `
            position: fixed !important; bottom: ${DOT_BOTTOM_POS} !important;
            left: ${leftPosition} !important; transform: translateX(-50%) !important;
            width: 26px !important; height: 35px !important;
            display: flex !important; align-items: center !important; justify-content: center !important;
            box-sizing: border-box !important; padding: 0 !important; margin: 0 !important;
            border: none !important;
            z-index: 2147483647 !important;
            transition: transform 0.25s ease-in-out !important;
            cursor: pointer !important; opacity: 1 !important;
            background: transparent !important; touch-action: pan-y !important;
            outline: none !important; pointer-events: auto !important;
        `; // Added pointer-events: auto here

        const visualDot = document.createElement('div');
        const lineWidth = (size === 'small') ? '16px' : '24px';
        const lineHeight = '7px';

        visualDot.style.cssText = `
            width: ${lineWidth} !important; height: ${lineHeight} !important;
            border-radius: 2px !important;
            transition: background 0.2s ease, box-shadow 0.2s ease !important;
            pointer-events: none !important;
        `;

        dot.appendChild(visualDot);
        masterContainer.appendChild(dot); // Attach to master container instead of body
        return dot;
    }

    function createPopupButton(text, url) {
        const button = document.createElement('div');
        button.innerHTML = text;
        button.setAttribute('role', 'menuitem');
        button.setAttribute('tabindex', '0');
        button.style.cssText = `
            height: 44px !important; width: 100px !important;
            background: transparent !important; color: var(--popup-text) !important;
            display: flex !important; justify-content: center !important; align-items: center !important;
            font-size: 14px !important; font-weight: 350 !important;
            font-family: Arial, sans-serif !important; line-height: 1.1 !important;
            box-sizing: border-box !important; padding: 0 6px !important; margin: 0 !important;
            text-align: center !important; border: none !important;
            cursor: pointer !important; transition: background 0.2s ease !important;
            border-radius: 22px !important; outline: none !important;
        `;

        button.addEventListener('mouseenter', () => button.style.background = 'var(--popup-hover)');
        button.addEventListener('mouseleave', () => button.style.background = 'transparent');
        button.addEventListener('focus', () => {
            button.style.background = 'var(--popup-hover)';
            button.style.boxShadow = 'var(--popup-focus-shadow)';
        });
        button.addEventListener('blur', () => {
            button.style.background = 'transparent';
            button.style.boxShadow = 'none';
        });

        const clickHandler = (e) => {
            e.stopPropagation();
            window.open(url, '_blank', 'noopener,noreferrer');
            hideAllPopups();
        };
        button.addEventListener('click', clickHandler);
        button.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                clickHandler(e);
            }
        });
        return button;
    }

    function createSearchPopup() {
        const popup = document.createElement('div');
        popup.id = 'search-popup';
        popup.setAttribute('role', 'menu');
        popup.setAttribute('data-fivedot-element', 'true');
        const leftPosition = isMojeekSearch ? 'calc(50% - 43px)' : 'calc(50% - 40px)';
        popup.style.cssText = `
            position: fixed !important; bottom: ${POPUP_BOTTOM_POS} !important;
            left: ${leftPosition} !important; transform: translateX(-50%) translateY(20px) !important;
            background: var(--popup-bg) !important; border: 2px solid var(--popup-border) !important;
            border-radius: 22px !important; padding: 6px !important; margin: 0 !important;
            z-index: 2147483646 !important;
            box-shadow: 0 2px 6px rgba(0,0,0,0.3) !important;
            opacity: 0 !important; pointer-events: none !important;
            transition: opacity 0.2s ease, transform 0.2s ease, background 0.2s ease, border 0.2s ease !important;
            display: flex !important; flex-direction: column !important; gap: 0 !important;
        `;
        const query = getCurrentQuery();
        const encodedQuery = query ? encodeURIComponent(query) : '';
        if (!query) {
            const noQueryMsg = document.createElement('div');
            noQueryMsg.textContent = '(No query detected)';
            noQueryMsg.style.cssText = `color: var(--popup-text) !important; opacity: 0.7; font-size: 13px !important; padding: 10px !important; text-align: center !important; font-family: Arial, sans-serif !important;`;
            popup.appendChild(noQueryMsg);
        }
        CONFIG.searchEngines.forEach(engine => {
            const btn = createPopupButton(engine.name, engine.url + encodedQuery);
            if (!query) {
                btn.style.opacity = '0.5';
                btn.style.cursor = 'not-allowed';
                btn.style.pointerEvents = 'none';
            }
            popup.appendChild(btn);
        });
        masterContainer.appendChild(popup)
        return popup;
    }

    function createReadingPopup() {
        const popup = document.createElement('div');
        popup.id = 'reading-popup';
        popup.setAttribute('role', 'menu');
        popup.setAttribute('data-fivedot-element', 'true');
        const leftPosition = isMojeekSearch ? 'calc(50% - 3px)' : '50%';
        popup.style.cssText = `
            position: fixed !important; bottom: ${POPUP_BOTTOM_POS} !important;
            left: ${leftPosition} !important; transform: translateX(-50%) translateY(20px) !important;
            background: var(--popup-bg) !important; border: 2px solid var(--popup-border) !important;
            border-radius: 22px !important; padding: 6px !important; margin: 0 !important;
            z-index: 2147483646 !important;
            box-shadow: 0 2px 6px rgba(0,0,0,0.3) !important;
            opacity: 0 !important; pointer-events: none !important;
            transition: opacity 0.2s ease, transform 0.2s ease, background 0.2s ease, border 0.2s ease !important;
            display: flex !important; flex-direction: row !important; gap: 6px !important;
        `;
        const col1 = document.createElement('div');
        col1.style.cssText = `display: flex !important; flex-direction: column !important; gap: 0 !important;`;
        CONFIG.readingPrimary.column1.forEach(site => col1.appendChild(createPopupButton(site.name, site.url)));
        const col2 = document.createElement('div');
        col2.style.cssText = `display: flex !important; flex-direction: column !important; gap: 0 !important;`;
        CONFIG.readingPrimary.column2.forEach(site => col2.appendChild(createPopupButton(site.name, site.url)));
        popup.appendChild(col1);
        popup.appendChild(col2);
        masterContainer.appendChild(popup)
        return popup;
    }

    function createAltReadingPopup() {
        const popup = document.createElement('div');
        popup.id = 'alt-reading-popup';
        popup.setAttribute('role', 'menu');
        popup.setAttribute('data-fivedot-element', 'true');
        const leftPosition = isMojeekSearch ? 'calc(50% - 3px)' : '50%';
        popup.style.cssText = `
            position: fixed !important; bottom: ${POPUP_BOTTOM_POS} !important;
            left: ${leftPosition} !important; transform: translateX(-50%) translateY(20px) !important;
            background: var(--popup-bg) !important; border: 2px solid var(--popup-border) !important;
            border-radius: 22px !important; padding: 6px !important; margin: 0 !important;
            z-index: 2147483646 !important;
            box-shadow: 0 2px 6px rgba(0,0,0,0.3) !important;
            opacity: 0 !important; pointer-events: none !important;
            transition: opacity 0.2s ease, transform 0.2s ease, background 0.2s ease, border 0.2s ease !important;
            display: flex !important; flex-direction: row !important; gap: 6px !important;
        `;
        const col1 = document.createElement('div');
        col1.style.cssText = `display: flex !important; flex-direction: column !important; gap: 0 !important;`;
        CONFIG.readingAlternate.column1.forEach(site => col1.appendChild(createPopupButton(site.name, site.url)));
        const col2 = document.createElement('div');
        col2.style.cssText = `display: flex !important; flex-direction: column !important; gap: 0 !important;`;
        CONFIG.readingAlternate.column2.forEach(site => col2.appendChild(createPopupButton(site.name, site.url)));
        popup.appendChild(col1);
        popup.appendChild(col2);
        masterContainer.appendChild(popup)
        return popup;
    }

    function createAIPopup() {
        const popup = document.createElement('div');
        popup.id = 'ai-popup';
        popup.setAttribute('role', 'menu');
        popup.setAttribute('data-fivedot-element', 'true');
        const leftPosition = isMojeekSearch ? 'calc(50% + 37px)' : 'calc(50% + 40px)';
        popup.style.cssText = `
            position: fixed !important; bottom: ${POPUP_BOTTOM_POS} !important;
            left: ${leftPosition} !important; transform: translateX(-50%) translateY(20px) !important;
            background: var(--popup-bg) !important; border: 2px solid var(--popup-border) !important;
            border-radius: 22px !important; padding: 6px !important; margin: 0 !important;
            z-index: 2147483646 !important;
            box-shadow: 0 2px 6px rgba(0,0,0,0.3) !important;
            opacity: 0 !important; pointer-events: none !important;
            transition: opacity 0.2s ease, transform 0.2s ease, background 0.2s ease, border 0.2s ease !important;
            display: flex !important; flex-direction: column !important; gap: 0 !important;
        `;
        CONFIG.aiTools.forEach(tool => popup.appendChild(createPopupButton(tool.name, tool.url)));
        masterContainer.appendChild(popup)
        return popup;
    }

    function createNotePopup() {
        const p = document.createElement('div');
        p.id = 'note-popup';
        p.setAttribute('role', 'dialog');
        p.setAttribute('aria-label', 'Reader Menu');
        p.setAttribute('data-fivedot-element', 'true');
        const leftPosition = isMojeekSearch ? 'calc(50% - 3px)' : '50%';
        p.style.cssText = `
            position:fixed !important; bottom: ${POPUP_BOTTOM_POS} !important;
            left: ${leftPosition} !important;
            transform: translateX(-50%) translateY(20px) !important;
            width:220px !important; max-height:420px !important; overflow-y:auto !important;
            background: var(--popup-bg) !important; color: var(--popup-text) !important;
            border: 2px solid var(--popup-border) !important; border-radius: 22px !important;
            padding: 8px 0 !important;
            font-size: 14px !important;
            font-weight: 350 !important;
            font-family: Arial, sans-serif !important;
            z-index: 2147483646 !important;
            opacity:0 !important; pointer-events:none !important;
            transition: opacity 0.25s, transform 0.25s, background 0.2s ease, border 0.2s ease, color 0.2s ease !important;
            box-sizing:border-box !important;
        `;
        const content = document.createElement('div');
        content.id = 'note-popup-content';
        p.appendChild(content);
        masterContainer.appendChild(p)
        return p;
    }

    function createReaderMenuItem(icon, text, action, type = 'button', isChecked = false, noAutoClose = false) {
        const div = document.createElement('div');
        div.className = 'tm-menu-item';
        div.style.cssText = `
    display: flex; align-items: center; gap: 12px; padding: 12px 16px;
    font-size: 14px !important;
    font-weight: 350 !important;
    font-family: Arial, sans-serif !important;
    line-height: 1.1 !important;
    cursor: pointer;
            border-bottom: 1px solid rgba(128,128,128,0.05);
            color: var(--popup-text);
        `;

        const label = document.createElement('span');
label.textContent = `${icon} ${text}`;
label.style.cssText = `
    font-size: 14px !important;
    font-weight: 350 !important;
    font-family: Arial, sans-serif !important;
    line-height: 1.1 !important;
`;
div.appendChild(label);

        if (type === 'checkbox') {
            const cb = document.createElement('input');
            cb.type = 'checkbox';
            cb.className = 'tm-checkbox';
            cb.checked = isChecked;
            cb.onchange = (e) => {
                e.stopPropagation();
                action(e.target.checked);
            };
            div.appendChild(cb);

            div.onclick = (e) => {
                if (e.target !== cb) {
                    cb.checked = !cb.checked;
                    action(cb.checked);
                }
            };
        } else {
            div.onclick = () => {
                action();
                if (!noAutoClose) {
                    hideAllPopups();
                }
            };
        }

        return div;
    }

    function renderNotePopup() {
        const p = document.getElementById('note-popup-content');
        if (!p) return;
        p.innerHTML = '';

        // Font Size Slider
        const sliderWrap = document.createElement('div');
        sliderWrap.className = 'tm-slider-container';
        sliderWrap.innerHTML = `
            <div class="tm-slider-header"><span>Font Size</span><span id="tm-fs-val">${FiveDot.reader.state.fontSize}px</span></div>
            <input type="range" class="tm-slider" min="12" max="25" value="${FiveDot.reader.state.fontSize}">
        `;
        const slider = sliderWrap.querySelector('input');
        slider.addEventListener('input', (e) => {
            const val = e.target.value;
            document.getElementById('tm-fs-val').innerText = val + 'px';
            FiveDot.reader.updateFontSize(val);
        });
        p.appendChild(sliderWrap);

        // Line Height Slider
        const lhWrap = document.createElement('div');
        lhWrap.className = 'tm-slider-container';
        lhWrap.innerHTML = `
            <div class="tm-slider-header"><span>Line Height</span><span id="tm-lh-val">${FiveDot.reader.state.lineHeight}</span></div>
            <input type="range" class="tm-slider" min="1.0" max="2.5" step="0.1" value="${FiveDot.reader.state.lineHeight}">
        `;
        const lhSlider = lhWrap.querySelector('input');
        lhSlider.addEventListener('input', (e) => {
            const val = parseFloat(e.target.value).toFixed(1);
            document.getElementById('tm-lh-val').innerText = val;
            FiveDot.reader.updateLineHeight(val);
        });
        p.appendChild(lhWrap);

        // Reading Width Slider
        const rwWrap = document.createElement('div');
        rwWrap.className = 'tm-slider-container';
        rwWrap.innerHTML = `
            <div class="tm-slider-header"><span>Reading Width</span><span id="tm-rw-val">${FiveDot.reader.state.maxWidth}px</span></div>
            <input type="range" class="tm-slider" min="400" max="1400" step="20" value="${FiveDot.reader.state.maxWidth}">
        `;
        const rwSlider = rwWrap.querySelector('input');
        rwSlider.addEventListener('input', (e) => {
            const val = e.target.value;
            document.getElementById('tm-rw-val').innerText = val + 'px';
            FiveDot.reader.updateMaxWidth(val);
        });
        p.appendChild(rwWrap);

        // Side Margin Slider
        const padWrap = document.createElement('div');
        padWrap.className = 'tm-slider-container';
        padWrap.innerHTML = `
            <div class="tm-slider-header"><span>Side Margin</span><span id="tm-pad-val">${FiveDot.reader.state.sidePadding}px</span></div>
            <input type="range" class="tm-slider" min="0" max="150" step="5" value="${FiveDot.reader.state.sidePadding}">
        `;
        const padSlider = padWrap.querySelector('input');
        padSlider.addEventListener('input', (e) => {
            const val = e.target.value;
            document.getElementById('tm-pad-val').innerText = val + 'px';
            FiveDot.reader.updateSidePadding(val);
        });
        p.appendChild(padWrap);

        // Menu Items
        p.appendChild(createReaderMenuItem('🟢', 'Reader Mode', () => FiveDot.reader.toggleReaderMode()));
        p.appendChild(createReaderMenuItem('🔵', 'Auto-Open', FiveDot.reader.toggleAutoRead, 'checkbox', FiveDot.reader.autoSites.includes(FiveDot.reader.hostname)));
        p.appendChild(createReaderMenuItem('⚫', 'Background', () => FiveDot.reader.cycleReaderBackground(), 'button', false, true));
        p.appendChild(createReaderMenuItem('🟣', 'Font Style', () => FiveDot.reader.cycleReaderFont(), 'button', false, true));

        p.appendChild(createReaderMenuItem('🟠', 'Copy Text', () => FiveDot.reader.copyReaderText()));
    }

    function showPopup(popupId) {
        hideAllPopups();
        const popup = document.getElementById(popupId);
        if (popup) {
            if (popupId === 'note-popup') {
                renderNotePopup();
                popup.style.transform = 'translateX(-50%) translateY(0)';
            } else {
                popup.style.transform = 'translateX(-50%) translateY(0)';
            }

            popup.style.opacity = '1';
            popup.style.pointerEvents = 'auto';
            activePopup = popupId;

            if (popupId === 'search-popup' && searchDot) searchDot.setAttribute('aria-expanded', 'true');
            else if ((popupId === 'reading-popup' || popupId === 'alt-reading-popup') && readingDot) readingDot.setAttribute('aria-expanded', 'true');
            else if (popupId === 'ai-popup' && aiDot) aiDot.setAttribute('aria-expanded', 'true');
            else if (popupId === 'note-popup' && noteDot) noteDot.setAttribute('aria-expanded', 'true');
        }
    }

    function hideAllPopups() {
        popupIds.forEach(id => {
            const popup = document.getElementById(id);
            if (popup) {
                popup.style.opacity = '0';
                popup.style.pointerEvents = 'none';
                if (id === 'note-popup') {
                    popup.style.transform = 'translateX(-50%) translateY(20px)';
                } else {
                    popup.style.transform = 'translateX(-50%) translateY(20px)';
                }
            }
        });
        const noteOverlay = document.getElementById('note-type-overlay');
        if (noteOverlay) noteOverlay.remove();

        activePopup = null;

        if (searchDot) searchDot.setAttribute('aria-expanded', 'false');
        if (readingDot) readingDot.setAttribute('aria-expanded', 'false');
        if (aiDot) aiDot.setAttribute('aria-expanded', 'false');
        if (noteDot) noteDot.setAttribute('aria-expanded', 'false');
    }

    function hideButtons() {
        dotIds.forEach(id => {
            const dot = document.getElementById(id);
            if (dot) {
                dot.style.transform = `translateX(-50%) translateY(200px)`;
                dot.style.pointerEvents = 'none';
            }
        });
        hideAllPopups();
    }

    function showButtons() {
        dotIds.forEach(id => {
            const dot = document.getElementById(id);
            if (dot) {
                dot.style.transform = `translateX(-50%) translateY(0)`;
                dot.style.pointerEvents = 'auto';
            }
        });
    }

    function toggleButtons() {
        if (buttonsVisible) {
            hideButtons();
            buttonsVisible = false;
            manuallyHidden = true;
        } else {
            showButtons();
            buttonsVisible = true;
            manuallyHidden = false;
        }
        try {
            localStorage.setItem(STORAGE_KEY, manuallyHidden.toString());
        } catch (e) { console.warn('Could not save to localStorage:', e); }
    }

    function handleScroll() {
        if (!scrollHandlerEnabled || manuallyHidden) return;
        if (!scrollTicking) {
            window.requestAnimationFrame(() => {
                const currentScrollY = window.scrollY;
                if (currentScrollY > lastScrollY && buttonsVisible) {
                    hideButtons();
                    buttonsVisible = false;
                } else if (currentScrollY < lastScrollY && !buttonsVisible) {
                    showButtons();
                    buttonsVisible = true;
                }
                lastScrollY = currentScrollY;
                scrollTicking = false;
            });
            scrollTicking = true;
        }
    }

    function handleThemeLongPress() {
        isLongPress = true;
        state.dotStyle = (state.dotStyle === 'fixed') ? 'themed' : 'fixed';
        save();
        applyTheme(state.theme);
        toast(`Dots: ${state.dotStyle === 'themed' ? 'Matched' : 'Fixed'}`);
        if (themeDot) {
             const visualDot = themeDot.querySelector('div');
             if(visualDot) {
                 visualDot.style.boxShadow = '0 0 0 3px #fff';
                 setTimeout(() => visualDot.style.boxShadow = '', 300);
             }
        }
    }

    function handleSearchLongPress() {
        isLongPress = true;
        const query = getCurrentQuery();
        if (query) {
            const randomEngine = CONFIG.searchEngines[Math.floor(Math.random() * CONFIG.searchEngines.length)];
            window.open(randomEngine.url + encodeURIComponent(query), '_blank', 'noopener,noreferrer');
            hideAllPopups();
        }
    }

    function handleReadingLongPress() {
        isLongPress = true;
        if (activePopup !== 'alt-reading-popup') showPopup('alt-reading-popup');
    }

    function handleAILongPress() {
        isLongPress = true;
        const query = getCurrentQuery();
        if (query) {
            const aiHostnames = CONFIG.aiTools.map(tool => { try { return new URL(tool.url).hostname; } catch (err) { return ''; } }).filter(Boolean);
            const currentHostname = window.location.hostname;
            const isOnAISite = aiHostnames.some(host => currentHostname.includes(host));
            if (!isOnAISite) {
                const url = window.location.href;
                const textToCopy = `${query}\n${url}`;
                reliableCopy(textToCopy, () => {
                    toast('Query and URL copied - paste in AI');
                    const visualDot = aiDot.querySelector('div');
                    if (visualDot) {
                        visualDot.style.background = '#0f8a98';
                        setTimeout(() => visualDot.style.background = 'var(--dot-color)', 300);
                    }
                }, () => {
                    console.warn('Could not copy query and URL');
                    toast('Copy failed');
                    flashDotError(aiDot);
                });
            }
        }
        if (activePopup !== 'ai-popup') showPopup('ai-popup');
    }

    function handleNoteLongPress() {
        isLongPress = true;
        FiveDot.reader.toggleReaderMode();
        hideAllPopups();
    }

    function attachEventListeners() {
        const startPressTimer = (handler) => {
            if (swipeInProgress) return;
            clearTimeout(pressTimer);
            isLongPress = false;
            touchStartTime = Date.now();
            pressTimer = setTimeout(handler, LONG_PRESS_DURATION);
        };
        const clearPressTimer = () => {
            clearTimeout(pressTimer);
            if (Date.now() - touchStartTime < LONG_PRESS_DURATION) { isLongPress = false; }
            if (swipeInProgress) { isLongPress = false; }
        };

        if (themeDot) addMobileSwipes(themeDot);
        if (searchDot) addMobileSwipes(searchDot);
        if (readingDot) addMobileSwipes(readingDot);
        if (aiDot) addMobileSwipes(aiDot);
        if (noteDot) addMobileSwipes(noteDot);

        if (themeDot) {
            themeDot.addEventListener('mousedown', () => startPressTimer(handleThemeLongPress));
            themeDot.addEventListener('touchstart', () => startPressTimer(handleThemeLongPress), { passive: true });
            themeDot.addEventListener('mouseup', clearPressTimer);
            themeDot.addEventListener('mouseleave', clearPressTimer);
            themeDot.addEventListener('touchend', clearPressTimer, { passive: true });
            themeDot.addEventListener('touchcancel', clearPressTimer, { passive: true });

            themeDot.onclick = (e) => {
                if (swipeInProgress) return;
                e.stopPropagation();
                if (isLongPress) { isLongPress = false; return; }

                const idx = THEMES.findIndex(t => t.id === state.theme);
                const next = THEMES[(idx + 1) % THEMES.length];
                state.theme = next.id;
                save();
                applyTheme(next.id);
                toast(`Theme: ${next.id}`);
                themeDot.classList.add('active');
                setTimeout(() => themeDot.classList.remove('active'), 2000);
            };
            themeDot.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); themeDot.click(); }
            });
        }

        if (searchDot) {
            searchDot.addEventListener('mousedown', () => startPressTimer(handleSearchLongPress));
            searchDot.addEventListener('touchstart', () => startPressTimer(handleSearchLongPress), { passive: true });
            searchDot.addEventListener('mouseup', clearPressTimer);
            searchDot.addEventListener('mouseleave', clearPressTimer);
            searchDot.addEventListener('touchend', clearPressTimer, { passive: true });
            searchDot.addEventListener('touchcancel', clearPressTimer, { passive: true });
            searchDot.onclick = (e) => {
                if (swipeInProgress) return;
                e.stopPropagation();
                if (isLongPress) { isLongPress = false; return; }
                activePopup === 'search-popup' ? hideAllPopups() : showPopup('search-popup');
            };
            searchDot.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activePopup === 'search-popup' ? hideAllPopups() : showPopup('search-popup'); }
            });
        }

        if (readingDot) {
            readingDot.addEventListener('mousedown', () => startPressTimer(handleReadingLongPress));
            readingDot.addEventListener('touchstart', () => startPressTimer(handleReadingLongPress), { passive: true });
            readingDot.addEventListener('mouseup', clearPressTimer);
            readingDot.addEventListener('mouseleave', clearPressTimer);
            readingDot.addEventListener('touchend', clearPressTimer, { passive: true });
            readingDot.addEventListener('touchcancel', clearPressTimer, { passive: true });
            readingDot.onclick = (e) => {
                if (swipeInProgress) return;
                e.stopPropagation();
                if (isLongPress) { isLongPress = false; return; }
                if (activePopup === 'reading-popup') hideAllPopups();
                else if (activePopup === 'alt-reading-popup') showPopup('reading-popup');
                else showPopup('reading-popup');
            };
            readingDot.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activePopup === 'reading-popup' ? hideAllPopups() : showPopup('reading-popup'); }
            });
        }

        if (aiDot) {
            aiDot.addEventListener('mousedown', () => startPressTimer(handleAILongPress));
            aiDot.addEventListener('touchstart', () => startPressTimer(handleAILongPress), { passive: true });
            aiDot.addEventListener('mouseup', clearPressTimer);
            aiDot.addEventListener('mouseleave', clearPressTimer);
            aiDot.addEventListener('touchend', clearPressTimer, { passive: true });
            aiDot.addEventListener('touchcancel', clearPressTimer, { passive: true });
            aiDot.onclick = (e) => {
                if (swipeInProgress) return;
                e.stopPropagation();
                if (isLongPress) { isLongPress = false; return; }
                activePopup === 'ai-popup' ? hideAllPopups() : showPopup('ai-popup');
            };
            aiDot.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activePopup === 'ai-popup' ? hideAllPopups() : showPopup('ai-popup'); }
            });
        }

        if (noteDot) {
            const handleNoteLongPressMenu = () => {
                isLongPress = true;
                longPressFiredAt = Date.now();
                if (activePopup !== 'note-popup') showPopup('note-popup');
            };

            noteDot.addEventListener('mousedown', () => {
                // ignore emulated mouse events that follow a touch
                if (Date.now() - lastTouchAt < 800) return;
                startPressTimer(handleNoteLongPressMenu);
            });
            noteDot.addEventListener('touchstart', () => {
                lastTouchAt = Date.now();
                startPressTimer(handleNoteLongPressMenu);
            }, { passive: true });
            noteDot.addEventListener('touchend', () => { lastTouchAt = Date.now(); clearPressTimer(); }, { passive: true });
            noteDot.addEventListener('mouseup', clearPressTimer);
            noteDot.addEventListener('mouseleave', clearPressTimer);
            noteDot.addEventListener('touchcancel', clearPressTimer, { passive: true });

            // Short click toggles Reader Mode; long press opens the popup menu
            noteDot.onclick = (e) => {
                if (swipeInProgress) return;
                e.stopPropagation();
                // swallow the click that trails a long press
                if (isLongPress || Date.now() - longPressFiredAt < 800) {
                    isLongPress = false;
                    return;
                }
                FiveDot.reader.toggleReaderMode();
            };
            noteDot.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); FiveDot.reader.toggleReaderMode(); }
            });
        }
    }

    function checkAndReinsertElements() {
        let shouldReattachListeners = false;

        if (!document.getElementById('theme-dot')) { themeDot = createDot('theme-dot', -56, 'small'); shouldReattachListeners = true; }
        if (!document.getElementById('search-dot')) { searchDot = createDot('search-dot', -30); shouldReattachListeners = true; }
        if (!document.getElementById('reading-dot')) { readingDot = createDot('reading-dot', 0); shouldReattachListeners = true; }
        if (!document.getElementById('ai-dot')) { aiDot = createDot('ai-dot', 30); shouldReattachListeners = true; }
        if (!document.getElementById('note-dot')) { noteDot = createDot('note-dot', 56, 'small'); shouldReattachListeners = true; }

        if (!document.getElementById('search-popup')) { searchPopup = createSearchPopup(); }
        if (!document.getElementById('reading-popup')) { readingPopup = createReadingPopup(); }
        if (!document.getElementById('ai-popup')) { aiPopup = createAIPopup(); }
        if (!document.getElementById('alt-reading-popup')) { altReadingPopup = createAltReadingPopup(); }
        if (!document.getElementById('note-popup')) { notePopup = createNotePopup(); }

        if (shouldReattachListeners) {
            attachEventListeners();
            applyTheme(state.theme);
            if (manuallyHidden) {
                hideButtons();
                buttonsVisible = false;
            }
        }
    }

    function setupMutationObserver() {
        const observer = new MutationObserver(mutationsList => {
            let wasElementRemoved = false;
            for (const mutation of mutationsList) {
                if (mutation.type === 'childList' && mutation.removedNodes.length) {
                    for (const removedNode of mutation.removedNodes) {
                        if (removedNode.nodeType === 1 && removedNode.hasAttribute &&
                            removedNode.hasAttribute('data-fivedot-element')) {
                            wasElementRemoved = true;
                            break;
                        }
                    }
                    if (wasElementRemoved) break;
                }
            }
            if (wasElementRemoved) {
                setTimeout(checkAndReinsertElements, 100);
            }
        });
        observer.observe(document.body, { childList: true, subtree: false });
    }

    function initialize() {
        if (window.self !== window.top) return;

        themeDot = createDot('theme-dot', -56, 'small');
        searchDot = createDot('search-dot', -30);
        readingDot = createDot('reading-dot', 0);
        aiDot = createDot('ai-dot', 30);
        noteDot = createDot('note-dot', 56, 'small');

        applyTheme(state.theme);

        searchPopup = createSearchPopup();
        readingPopup = createReadingPopup();
        aiPopup = createAIPopup();
        altReadingPopup = createAltReadingPopup();
        notePopup = createNotePopup();

        if (manuallyHidden) {
            hideButtons();
            buttonsVisible = false;
        }

        attachEventListeners();

        document.addEventListener('click', function(e) {
            if (activePopup && !e.target.closest('[data-fivedot-element="true"]')) {
                hideAllPopups();
            }
        });

        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape' && activePopup) {
                hideAllPopups();
            }
        });

        document.addEventListener('dblclick', toggleButtons);

        document.addEventListener('touchend', function(e) {
            if (swipeInProgress) return;
            const now = Date.now();
            const timeSinceLastTap = now - doubleTapLastTap;
            if (timeSinceLastTap < 300 && timeSinceLastTap > 0) {
                e.preventDefault();
                toggleButtons();
                doubleTapLastTap = 0;
            } else {
                doubleTapLastTap = now;
            }
        });

        setTimeout(() => {
            scrollHandlerEnabled = true;
            window.addEventListener('scroll', handleScroll, { passive: true });
        }, 100);

        setupMutationObserver();
    }

    FiveDot.core = {
        get buttonsVisible() { return buttonsVisible; },
        set buttonsVisible(value) { buttonsVisible = value; },
        hideButtons: hideButtons,
        hideAllPopups: hideAllPopups,
        toast: toast,
        reliableCopy: reliableCopy
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initialize);
    } else {
        initialize();
    }

})(typeof window !== 'undefined' ? window : this);
//# sourceURL=fivedot-core.js
