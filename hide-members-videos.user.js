// ==UserScript==
// @name         YouTube Hide Members and Paid Videos
// @namespace    https://github.com/turquoise-turtle/youtube-hide-members-videos
// @version      2.1.1
// @description  Hides "Members only" / "Members first" videos, shelves, filter chips and Join buttons, "Pay to watch" / "Buy" / "Buy or rent" films, Primetime Channels titles such as Crunchyroll, and YouTube Premium promo shelves. "Free with ads" films stay visible.
// @author       turquoise-turtle (based on umbertoragone's original)
// @homepageURL  https://github.com/turquoise-turtle/youtube-hide-members-videos
// @supportURL   https://github.com/turquoise-turtle/youtube-hide-members-videos/issues
// @downloadURL  https://raw.githubusercontent.com/turquoise-turtle/youtube-hide-members-videos/main/hide-members-videos.user.js
// @updateURL    https://raw.githubusercontent.com/turquoise-turtle/youtube-hide-members-videos/main/hide-members-videos.user.js
// @license      MIT
// @match        https://www.youtube.com/*
// @match        https://m.youtube.com/*
// @grant        none
// @run-at       document-start
// ==/UserScript==

// A rewrite of umbertoragone/youtube-hide-members-videos. When this was written (October 2026)
// the original removed nodes and rescanned the whole page on every DOM mutation and every
// scroll event. Removing nodes
// YouTube still manages can break its recycled lists, and the rescans were the main cost. This
// version hides rather than removes, and runs one throttled scan at most every 300 ms.

(() => {
    "use strict";

    const ATTR = "data-hide-members";

    // Older layouts set a membership-specific class on the badge, so CSS can hide those tiles
    // before the first scan. The current layout renders "Members only" with the generic
    // ytBadgeShapeCommerce class, which is deliberately not matched here: the class alone does
    // not say whether the badge means members, paid or free with ads.
    const BADGE = [
        ".badge-style-type-members-only",
        ".badge-style-type-members-first",
        ".yt-badge-shape--membership",
        ".ytBadgeShapeMembership"
    ].join(", ");

    // Outermost first: hiding the grid cell avoids leaving an empty gap in the grid.
    const CONTAINERS = [
        "ytd-rich-item-renderer",
        "ytd-grid-video-renderer",
        "ytd-video-renderer",
        "ytd-compact-video-renderer",
        "ytd-grid-movie-renderer",
        "ytd-movie-renderer",
        "ytd-compact-movie-renderer",
        "ytd-grid-show-renderer",
        "ytd-show-renderer",
        "ytd-grid-channel-renderer",
        "ytd-playlist-video-renderer",
        "ytd-playlist-panel-video-renderer",
        "ytm-video-with-context-renderer",
        "ytm-compact-video-renderer",
        "yt-lockup-view-model"
    ];

    // Tiles carry their renderer data, including each badge's internal style name, which is the
    // same in every language. Polymer tiles (ytd-*) expose it as element.data. Lockups, such as
    // the watch-page sidebar, expose it through element.rawProps.data(), seen December 2026; if
    // that goes away they fall back to the badge text.
    const DATA_CONTAINERS = CONTAINERS.filter((selector) => selector.startsWith("ytd-")).join(", ");

    const lockupData = (lockup) => {
        try {
            return typeof lockup.rawProps?.data === "function" ? lockup.rawProps.data() : null;
        } catch {
            return null;
        }
    };

    // Seen live in October 2026: BADGE_MEMBERS_ONLY on channel pages, and BADGE_STYLE_TYPE_YPC
    // ("YouTube paid content") for Pay to watch, Buy, and Buy or rent on the Movies page.
    const MEMBERS_STYLE = /^BADGE(_STYLE_TYPE)?_MEMBERS/;
    const PAID_STYLE = /^BADGE(_STYLE_TYPE)?_YPC/;

    // Primetime Channels titles (Crunchyroll and similar add-on subscriptions) carry a blue badge
    // with a lock icon and the channel's name, seen December 2026. The lock is required so that
    // any other blue-icon badge stays visible.
    const LOCKED_STYLE = /^BADGE(_STYLE_TYPE)?_SIMPLE_BLUE_ICON$/;

    // The same lock badge as rendered, for tiles whose data cannot be read or no longer names
    // the icon where badgeHides looks. A Paramount+ film on the signed-in home page was still
    // showing under 2.1.0 (December 2026). Matched on the start of the 12 px lock icon's path,
    // so it works in every language but breaks if YouTube redraws the icon.
    const LOCK_BADGE = "badge-shape.ytBadgeShapeSimpleBlueIcon path[d^=\"M6 .5A2.5 2.5 0 003.5 3v1.5\"]";

    // "Free with ads" shares BADGE_STYLE_TYPE_YPC with paid titles (seen October 2026), so only
    // its text keeps it visible.
    const FREE_TEXT = /\b(free|gratis|gratuit|kostenlos|gratuito)\b/i;

    // Matched against the whole, short text of a badge, chip or shelf title, never against video
    // titles. Most translations come from upstream v1.2.10. Its single words "membri", "abbonati"
    // and "membros" are left out: they also mean "members"/"subscribers" in ordinary shelf titles.
    const MEMBER_TEXTS = [
        "members only", // English
        "members-only",
        "members first",
        "videos available to members",
        "slegs lede", // Afrikaans
        "yalnız üzvlər", // Azerbaijani
        "khusus pelanggan", // Indonesian
        "ahli sahaja", // Malay
        "samo za članove", // Bosnian, Croatian, Serbian
        "només per a abonats", // Catalan
        "pouze členové", // Czech
        "kun for medlemmer", // Danish
        "nur für kanalmitglieder", // German
        "nur für mitglieder",
        "ainult liikmetele", // Estonian
        "solo para miembros", // Spanish (Spain)
        "solo miembros", // Spanish (Latin America)
        "miembros del canal",
        "kideentzat soilik", // Basque
        "mga miyembro lang", // Filipino
        "réservé aux membres", // French
        "réservée aux membres", // French (Canada)
        "membres uniquement",
        "abonnés uniquement",
        "só membros", // Galician
        "amalungu kuphela", // Zulu
        "meðlimir eingöngu", // Icelandic
        "riservato agli abbonati", // Italian
        "anteprima per abbonati",
        "solo per abbonati",
        "solo abbonati",
        "wanachama pekee", // Swahili
        "tikai dalībniekiem", // Latvian
        "tik nariams", // Lithuanian
        "csak tagoknak", // Hungarian
        "alleen voor leden", // Dutch
        "bare medlemmer", // Norwegian
        "faqat homiylar", // Uzbek
        "tylko wspierający", // Polish
        "apenas apoiantes", // Portuguese (Portugal)
        "só para membros", // Portuguese (Brazil)
        "somente membros",
        "exclusivo para membros",
        "membros exclusivos",
        "numai pentru membri", // Romanian
        "vetëm anëtarët", // Albanian
        "len pre členov", // Slovak
        "samo člani", // Slovenian
        "vain jäsenille", // Finnish
        "endast medlemmar", // Swedish
        "chỉ dành cho hội viên", // Vietnamese
        "üyelere özel", // Turkish
        "μόνο για συνδρομητές", // Greek
        "только для спонсоров", // Russian
        "члены канала",
        "միայն անդամների համար", // Armenian
        "בלעדי למועדון", // Hebrew
        "صرف اراکین", // Urdu
        "الأعضاء فقط", // Arabic
        "مختص اعضا", // Persian
        "सदस्यहरू मात्र", // Nepali
        "फक्त सदस्य", // Marathi
        "सिर्फ़ सदस्यों के लिए", // Hindi
        "কেৱল সদস্যৰ বাবে", // Assamese
        "শুধুমাত্র মেম্বারদের জন্য", // Bengali
        "ਸਿਰਫ਼ ਮੈਂਬਰ", // Punjabi
        "માત્ર સભ્યો", // Gujarati
        "କେବଳ ସଦସ୍ୟମାନେ", // Odia
        "உறுப்பினர்களுக்கு மட்டும்", // Tamil
        "మెంబర్‌లు మాత్రమే", // Telugu
        "ಸದಸ್ಯರು ಮಾತ್ರ", // Kannada
        "അംഗങ്ങൾക്ക് മാത്രം", // Malayalam
        "සාමාජිකයින් පමණි", // Sinhala
        "เฉพาะสมาชิก", // Thai
        "ສະມາຊິກເທົ່ານັ້ນ", // Lao
        "အဖွဲ့ဝင်သီးသန့်", // Burmese
        "მხოლოდ წევრებისთვის", // Georgian
        "አባላት ብቻ", // Amharic
        "សមាជិកតែប៉ុណ្ណោះ", // Khmer
        "会员专享", // Chinese (Simplified)
        "頻道會員專屬", // Chinese (Traditional)
        "僅限會員", // Chinese (Hong Kong)
        "メンバー限定", // Japanese
        "チャンネル メンバー",
        "会員限定",
        "회원 전용" // Korean
    ];

    // Exact matches only: "Buy" as a substring would catch far too much.
    const PAID_TEXTS = ["pay to watch", "buy", "buy or rent", "rent", "rent or buy"];

    const normalise = (text) => (text || "").toLowerCase().replace(/\s+/g, " ").trim();

    const isMemberText = (text) => {
        const lower = normalise(text);
        return lower.length > 0 && lower.length < 80 && MEMBER_TEXTS.some((memberText) => lower.includes(memberText));
    };

    const isPaidText = (text) => PAID_TEXTS.includes(normalise(text));

    // Rich-grid sections that are YouTube's own promotions rather than recommendations: the
    // members promo on channel pages, and the YouTube Premium shelf and banner seen on the
    // signed-in home page in November 2026 (both badged "YouTube featured"). Matched by element
    // name, not text, so this works in every language.
    const PROMO_SECTIONS = [
        "ytd-brand-video-singleton-renderer",
        "ytd-brand-video-shelf-renderer",
        "ytd-statement-banner-renderer"
    ];

    // Membership upsells outside video tiles, from upstream v1.2.10 (October 2026). They are
    // matched by page structure, not text, so they work in every language. Plain CSS also keeps
    // them hidden on the watch page, which YouTube keeps mounted across in-app navigation.
    const CHANNEL_ACTION = ".ytPageHeaderViewModelFlexibleActions .ytFlexibleActionsViewModelAction";
    const MEMBERSHIP_PROMOS = [
        // Join button beside Subscribe under the video.
        "ytd-watch-metadata #owner #sponsor-button",
        // Join button in the channel header. It is a plain button that opens a dialog. Subscribe
        // has its own element, and the owner's Customize channel and Manage videos buttons are
        // links, so neither matches. Upstream hides links too; that would hide the owner's buttons.
        CHANNEL_ACTION + ":has(> button-view-model):not(:has(yt-subscribe-button-view-model, a[href]))",
        CHANNEL_ACTION + ":has(a[href$=\"/join\"], a[href*=\"/join?\"], a[href*=\"/channel_memberships\"])",
        // "Join" perks line in the channel header.
        "yt-attribution-view-model.ytPageHeaderViewModelAttribution:has(badge-shape.ytBadgeShapeCommerce)",
        // Shelf thanking a channel's members.
        "ytd-recognition-shelf-renderer"
    ];

    // One rule per selector: a browser drops a whole rule if any selector in its list is one it
    // cannot parse, which would otherwise switch off every rule at once.
    const css = [
        ...CONTAINERS.map((container) => container + ":has(" + BADGE + ")"),
        ...CONTAINERS.map((container) => container + ":has(" + LOCK_BADGE + ")"),
        ...PROMO_SECTIONS.map((section) => "ytd-rich-section-renderer:has(" + section + ")"),
        ...MEMBERSHIP_PROMOS,
        "[" + ATTR + "]"
    ].map((selector) => selector + " { display: none !important; }").join("\n");

    const addStyle = () => {
        const style = document.createElement("style");
        style.textContent = css;
        (document.head || document.documentElement).appendChild(style);
    };

    // The icon name has been seen at icon.iconType and at ytIcon.sources[0].clientResource
    // .imageName. Searching the whole badge, which is a few keys deep at most, also covers
    // wherever YouTube moves it next.
    const namesLock = (node, depth) => node === "LOCK"
        || (node !== null && typeof node === "object" && depth < 8 && Object.values(node).some((value) => namesLock(value, depth + 1)));

    // Covers both badge shapes: badgeViewModel { badgeStyle, badgeText } and the older
    // metadataBadgeRenderer { style, label }.
    const badgeHides = (node) => {
        const style = typeof node.badgeStyle === "string" ? node.badgeStyle : typeof node.style === "string" ? node.style : "";
        if (!style.startsWith("BADGE")) {
            return false;
        }
        if (MEMBERS_STYLE.test(style)) {
            return true;
        }
        if (LOCKED_STYLE.test(style) && namesLock(node, 0)) {
            return true;
        }
        const text = node.badgeText || node.label || "";
        return PAID_STYLE.test(style) && !FREE_TEXT.test(text);
    };

    // Keyed by the data object, not the element: when YouTube reuses a tile for another video it
    // assigns a new data object, so a stale answer is never reused.
    const dataVerdicts = new WeakMap();

    const dataHides = (data) => {
        if (dataVerdicts.has(data)) {
            return dataVerdicts.get(data);
        }
        let found = false;
        const walk = (node, depth) => {
            if (found || !node || typeof node !== "object" || depth > 40) {
                return;
            }
            if (badgeHides(node)) {
                found = true;
                return;
            }
            for (const value of Object.values(node)) {
                walk(value, depth + 1);
            }
        };
        walk(data, 0);
        dataVerdicts.set(data, found);
        return found;
    };

    const hideContainerOf = (element) => {
        for (const selector of CONTAINERS) {
            const container = element.closest(selector);
            if (container) {
                return container;
            }
        }
        return null;
    };

    // Anything this scan hid is checked again on every pass and shown if it no longer qualifies,
    // because YouTube reuses tiles for different videos.
    let hidden = new Set();

    const scan = () => {
        const nowHidden = new Set();
        const mark = (element) => {
            if (element) {
                nowHidden.add(element);
            }
        };

        for (const tile of document.querySelectorAll(DATA_CONTAINERS)) {
            const data = tile.data;
            if (data && typeof data === "object" && dataHides(data)) {
                mark(tile);
            }
        }

        for (const lockup of document.querySelectorAll("yt-lockup-view-model")) {
            const data = lockupData(lockup);
            if (data && typeof data === "object" && dataHides(data)) {
                mark(hideContainerOf(lockup));
            }
        }

        for (const badge of document.querySelectorAll("badge-shape, yt-badge-shape, yt-badge-view-model, .badge-shape-wiz__text, ytd-badge-supported-renderer .badge")) {
            const text = badge.textContent;
            const label = badge.getAttribute("aria-label");
            if (isMemberText(text) || isMemberText(label) || isPaidText(text) || isPaidText(label)) {
                mark(hideContainerOf(badge));
            }
        }

        for (const shelf of document.querySelectorAll("ytd-shelf-renderer, ytd-rich-section-renderer, ytd-reel-shelf-renderer")) {
            const title = shelf.querySelector("#title, #title-text, h2");
            if (title && isMemberText(title.textContent)) {
                mark(shelf);
            }
        }

        for (const chip of document.querySelectorAll("yt-chip-cloud-chip-renderer, .ytChipBarViewModelChipWrapper, chip-shape")) {
            if (isMemberText(chip.textContent) || isMemberText(chip.getAttribute("aria-label"))) {
                mark(chip);
            }
        }

        for (const element of hidden) {
            if (!nowHidden.has(element)) {
                element.removeAttribute(ATTR);
            }
        }
        for (const element of nowHidden) {
            if (!element.hasAttribute(ATTR)) {
                element.setAttribute(ATTR, "");
            }
        }
        hidden = nowHidden;
    };

    // Mutations arrive in bursts of hundreds while YouTube renders; run at most one scan per
    // interval, plus one trailing scan so the last change in a burst is never missed.
    const MIN_INTERVAL_MS = 300;
    let lastRun = 0;
    let timer = null;
    const schedule = () => {
        if (timer !== null) {
            return;
        }
        const wait = Math.max(0, lastRun + MIN_INTERVAL_MS - Date.now());
        timer = setTimeout(() => {
            timer = null;
            lastRun = Date.now();
            scan();
        }, wait);
    };

    addStyle();
    // The scan's own attribute writes are not observed (no attributes option), so it cannot loop.
    new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
    document.addEventListener("yt-navigate-finish", schedule);
    schedule();
})();