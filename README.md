# YouTube Hide Members and Paid Videos

A userscript that hides YouTube's members-only and paid content. It is a rewrite of [umbertoragone/youtube-hide-members-videos](https://github.com/umbertoragone/youtube-hide-members-videos), which only handles members videos.

It sends nothing anywhere and makes no network requests.

## Installing

1. Install a userscript manager such as [Tampermonkey](https://www.tampermonkey.net/) or [Violentmonkey](https://violentmonkey.github.io/). In Chrome, Tampermonkey also needs "Allow User Scripts" switched on in the extension's details page.
2. Open [hide-members-videos.user.js](https://raw.githubusercontent.com/turquoise-turtle/youtube-hide-members-videos/main/hide-members-videos.user.js) and confirm the install. The manager checks that address for updates.

If you have umbertoragone's original installed, turn it off: both scripts hide the same things in different ways.

## What it hides

- videos with a "Members only" or "Members first" badge, in about 85 languages
- members-only shelves, the members promo on channel pages, the "Members only" filter chip, and the shelf thanking a channel's members
- the Join button under videos and on channel pages, and the "Join" perks line in the channel header
- films, shows and channels badged "Pay to watch", "Buy" or "Buy or rent"
- Primetime Channels titles, such as Crunchyroll episodes, which need a paid add-on subscription. They carry a blue badge with a lock icon and the channel's name.
- YouTube Premium promotions on the home page: the "only with YouTube Premium" video shelf and the full-width Premium banner. These are matched by element name (`ytd-brand-video-shelf-renderer`, `ytd-statement-banner-renderer`), so any other YouTube promotion that uses the same shelf or banner is hidden too.

"Free with ads" titles stay visible.

## How it decides

Most reliable first:

1. **Badge style.** Tiles carry YouTube's own data, including each badge's internal style name, which is the same in every language. Grid tiles expose it as `element.data`, and the newer lockup tiles (the watch-page sidebar, and the home page) through `element.rawProps.data()`. Members videos use `BADGE_MEMBERS_ONLY`. Paid titles use `BADGE_STYLE_TYPE_YPC`. Primetime Channels titles use `BADGE_SIMPLE_BLUE_ICON` with a `LOCK` icon; the lock is required, so other blue-icon badges stay visible. "Free with ads" uses `BADGE_STYLE_TYPE_YPC` too, so a paid-style badge whose text says "free" is left alone.
2. **Page structure.** Join buttons, the channel-header perks line, members shelves and the Premium promotions are hidden by CSS rules that match YouTube's element names, not text, so they work in every language.
3. **Badge text.** Tiles whose data cannot be read are matched on the badge's text: "Members only" and its translations, and the exact words "Pay to watch", "Buy", "Rent" and "Buy or rent".
4. **The lock icon as drawn.** A Primetime Channels badge shows the channel's name, so its text cannot be matched. Instead a CSS rule hides any tile holding a blue-icon badge (`ytBadgeShapeSimpleBlueIcon`) whose icon is YouTube's 12 px lock, recognised by the start of its SVG path. It covers tiles whose data is missing or has changed shape, and stops working if YouTube redraws the icon.
5. **Older layouts.** These put a membership class on the badge, which a CSS rule hides before any script runs.

The current "Members only" badge has the generic class `ytBadgeShapeCommerce`, which is deliberately not used for video tiles. The class alone does not say whether a badge means members, paid or free.

A scan runs at most once every 300 ms and takes a few milliseconds. Elements are hidden, never removed, because YouTube reuses tiles for other videos. Anything the scan hid is checked again on each pass and shown if it no longer qualifies.

## Testing status

- Checked against live YouTube in October 2026: members-only videos and the "Members only" chip on a channel's Videos tab, "Pay to watch" shows on the Movies & TV page, and an Australian watch page of a "Free with ads" film, where the film and all 20 "Free with ads" recommendations stayed visible.
- Paid films ("Buy", "Buy or rent") and paid channels were confirmed in the page data as using the paid badge style, but not watched being hidden on screen.
- Primetime Channels (version 2.1.0): on an Australian watch page of a Crunchyroll episode in December 2026, the decision code run against the live sidebar marked all 17 locked Crunchyroll tiles for hiding and kept all 3 "Free with ads" tiles. The full script has not been run there yet.
- Lock badge as drawn (version 2.1.1): a Paramount+ film tile from the signed-in home page was still showing under 2.1.0. The full script was run in December 2026 against a copy of that tile and eight control tiles: locked tiles were hidden whether the lock came from the drawn icon, the tile data or the lockup data, and a blue badge with a different icon, a "Free with ads" tile and an ordinary tile stayed visible. Not yet confirmed on the live home page, where the badge only appears when signed in.
- The Join-button, perks-line, members-shelf and Premium-promo rules (version 2.0.0) were checked in Chrome against copies of YouTube's page structure, not yet on live YouTube.

## Licence

MIT, as for the original. See [LICENSE](LICENSE).
