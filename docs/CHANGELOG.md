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
