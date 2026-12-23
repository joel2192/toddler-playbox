# toddler-playbox 專案規則

給還不識字的幼兒（約 1–3 歲）玩的網頁遊戲盒，放在 GitHub Pages。
之後會改寫成 Swift 的 iPad App，所以設計和遊戲內容要能沿用。

## 溝通
- 用繁體中文回答。
- 使用者常用手機開發，回覆要短、好讀，避免要使用者自己打指令。

## 畫面與內容
- 畫面上不要有任何文字，全部用圖示。文字只放在 aria-label 或 .sr（螢幕閱讀用）。
- 聲音優先用家長自己的錄音（snd/），沒有錄音時才用語音合成。
- 形狀和數字是立體的木頭積木風格，不要木紋。顏色用 draw.js 裡的彩虹色。
- 放對最後一塊後，等前一個聲音播完再停 1 秒，才播 great.mp3（好棒）。

## 架構（細節見 README.md）
- 聲音只經過 js/audio.js；遊戲裡不要自己 new Audio() 或 new AudioContext()。
- 拖曳只用 js/touch.js 的 Kid.drag()。
- 形狀、顏色只在 js/draw.js 改。
- 新遊戲放 js/games/，在 index.html 加 script，在 app.js 的 ORDER 加名字。
- 新錄音放 snd/，在 app.js 最上面 A.load() 登記。
- 錄音轉成 MP3（ffmpeg：去掉開頭空白、loudnorm 調音量）。

## 改完之後
1. 跑自動測試：`python3 tests/run.py`（需要 playwright 和 Chrome）。
   要看到三種拼板模式、投投盒都出現結束畫面，errors 是空的。
2. 測試通過後，先告訴使用者改了什麼、測試結果，**問過使用者才 commit 和 push**。
3. push 到 main 後 GitHub Pages 會自動更新。提醒使用者照 CHECKLIST.md 在手機或 iPad 上確認聲音和手感。

## 之後轉 Swift
- 保持遊戲內容（形狀、顏色、錄音對應）和程式分開，方便 Swift 版沿用。
- 重要的行為細節寫進 README.md，轉換時當規格用。
