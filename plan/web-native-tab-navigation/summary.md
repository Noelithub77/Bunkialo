# Web Native Tab Navigation

## Goal

Use the same `MaterialTopTabNavigator` on web and native while keeping the web
sidebar on desktop and bottom navigation on smaller screens.

## Approach

The web layout will render a custom responsive navigation chrome outside the
native navigator. The navigator will render the tab screens and own horizontal
swipe handling on web. Its `swipeEnabled` value will use the existing gesture
store so mess and timetable carousels can temporarily take priority.

## Tradeoffs

- Pros: one tab swipe implementation, native and web route state stay aligned,
  and the existing responsive web navigation remains visible.
- Cons: the web navigation buttons stay separate from the navigator's built-in
  tab bar and must continue to map route names to links.

## Web navigation performance

Web navigation links prefetch their target screens. The pager keeps
`animationEnabled: false`, because its spring runs in JavaScript and stutters
while a tab loads. `useTabSlide` slides the tabs with a 320 ms browser transition
instead, and turns it off while a finger holds the page, while the window changes
size and for people who ask for reduced motion.
See `plan/web-login-performance/summary.md` for measurement conditions and
regression commands.
