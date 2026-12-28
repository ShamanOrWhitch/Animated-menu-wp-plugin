# Changelog

## 0.5.0 — menu orbits the eyes

- The pivot (eye point) is placed at the stage centre; the menu orbits the eyes, not the picture.
- Menu items never cover the face: each label keeps a gap from the round head mask.
- Layout tries side arcs, then a full ring, then rows above/below the head (phones), and only then shrinks the head.
- The head turns towards the hovered/focused item around the eye point; a soft gaze ray goes from the head edge to the item.
- The host (`.cover`) is no longer forced to 180×180 inline; its size comes from `.wya-menu-host` CSS, which a theme can override.
- Fix: the item float animation no longer fights a CSS transform transition (items used to crawl out of the centre and sit on the face).
- New filter `wya_menu_items` lets a theme add its own items (the WalkingYog theme adds "Yoga class").
- Defaults: head 190/130 px, label 13 px, label width 160 px. On upgrade the geometry resets once (marker v3); media, pivot and items are kept.

## 0.6.0 — branches: a site tree inside the menu

- An item may carry `children` (set by a theme through the `wya_menu_items` filter): a tree of pages `[{title, url, description, new_tab, children}]`.
- Hovering such an item opens its branches next to it; hovering a branch opens its pages in the next column, like a folder tree. The panel is placed on the side with room and kept inside the stage.
- The pointer can travel from the item into the branches without them closing; leaving closes them after a short pause.
- Touch: the first tap on the item opens the branches, a tap on a branch with pages expands it in place, the second tap follows the link. On narrow stages the branches open as a sheet across the stage.
- Branch links are real anchors in the page (navigation, search engines, keyboard).
- Items with branches show the tree instead of the hover preview.

## 0.7.0 — Trobot lives in the menu

- New item «Тробот» with the page `/trobot/`: the real desk of the trading robot (palms and storm clouds on the chart), running wholly in the guest's browser. Play money only; no wallet, no key, no password, nothing is sent to the site.
- The files are in `robot/`. They are built, not written by hand: `node tools/guest.mjs <plugin>/robot` in the repository TRoBot.
- The preview of a low item opens under it (or beside it), never over the face.
- The item stands after the theme's own line-up; a checkbox in «Пункты меню» hides it.
