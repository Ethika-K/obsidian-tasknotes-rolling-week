# TaskNotes Rolling Week

A companion plugin for [TaskNotes](https://github.com/callumalpass/tasknotes) that turns the **custom-days calendar view** into a smoothly scrolling week: swipe or scroll sideways and it moves one day at a time, endlessly.

[한국어 설명은 아래에 있습니다.](#한국어)

## Features

- Renders 21 days and shows 7 at a time. On first open and on **Today**, today sits in the 4th (middle) column.
- Horizontal scrolling snaps to whole days. When scrolling stops, the start date shifts and the view re-centers, so it feels endless.
- **Prev / Next** move by 7 days.
- Paints weekend and today bands down every week-style calendar view (today wins if it falls on a weekend).
- Clicking or dragging task cards is left entirely to TaskNotes.

## Setup

1. Install and enable **TaskNotes**.
2. In a TaskNotes calendar (Bases) view, choose the **custom days** view and set the day count to **14 or more**. Only views with 14+ day columns are treated as a rolling week; other views are left as they are (apart from the weekend/today bands).
3. Install this plugin (below) and enable it.

## Installation

Not yet in the community plugin directory. Install manually:

1. Download `main.js`, `manifest.json` and `styles.css` from the [latest release](../../releases/latest).
2. Put them in `<your vault>/.obsidian/plugins/tasknotes-rolling-week/`.
3. Reload Obsidian and enable **TaskNotes Rolling Week** under Settings → Community plugins.

Or use [BRAT](https://github.com/TfTHacker/obsidian42-brat) with this repository URL.

## Compatibility

This plugin relies on TaskNotes internals — the calendar instance (`gotoDate` / `getDate` / `setOptions`) and its CSS classes (`.tnc-*`). A TaskNotes update can break it. When it can't find the calendar it falls back to the default view and logs a single warning. Please open an issue with your TaskNotes version if that happens.

## Development

`test/helpers.test.js` covers the date math and runs without Obsidian:

```
node --test test/helpers.test.js
```

## License

[MIT](LICENSE)

---

## 한국어

TaskNotes의 「사용자 지정 일수」 달력 보기를 **가로 스크롤로 하루씩 부드럽게 넘기는** 보조 플러그인입니다.

- 21일을 그려 두고 7일만 보여 줍니다. 처음 열 때와 Today 버튼을 누를 때는 오늘이 4번째 칸에 옵니다.
- 스크롤은 하루 단위로 맞춰 멈춥니다. 멈추면 시작일을 옮겨 다시 가운데로 되돌리기 때문에 끝없이 넘어가는 것처럼 보입니다.
- 모든 주간 보기에 주말·오늘 띠를 칠합니다.
- **설정**: TaskNotes 달력에서 「사용자 지정 일수」 보기의 일수를 14 이상으로 둡니다. 날짜 칸이 14개 이상인 보기만 손댑니다.
- TaskNotes 내부 구조에 기대기 때문에 TaskNotes가 업데이트되면 깨질 수 있습니다.
