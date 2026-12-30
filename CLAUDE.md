# toddler-playbox 專案規則

給還不識字的幼兒（約 1–3 歲）玩的網頁遊戲盒，放在 GitHub Pages。
之後會改寫成 Swift 的 iPad App，所以內容（content/）和視覺規格（README）要能直接沿用。

## 溝通
- 用繁體中文回答。
- 使用者常用手機開發，回覆要短、好讀，避免要使用者自己打指令。

## 架構：內容、外觀、規則三層分開（細節見 README.md）
- **content/**（有什麼）：items.json、games.json、theme.json、sounds.json。
  加拼片、換顏色、換錄音、調秒數 → 只改這裡，不改程式。
- **js/core/art.js + css/app.css**（長什麼樣子）：拼片、凹槽、洞都由 art.js 產生；
  拼片可以是內建形狀、文字（字母數字）或圖片（img/）。遊戲不自己畫東西。
- **js/games/**（怎麼玩）：每個遊戲一個檔案，只寫規則，資料從 Kid.assets / Kid.content 拿。
- 共用模組在 js/core/：
  - 聲音只經過 audio.js；遊戲裡不要 new Audio() 或 new AudioContext()。
  - 拖曳只用 touch.js 的 Kid.drag()。
  - 內容只經過 assets.js（Kid.assets.item(id)）。
  - 結束畫面、火花、紙片、圖示用 ui.js。
- 新遊戲：js/games/名稱.js（格式照 numbers.js：tile() + mount() 回傳 { unmount, restart?, state? }），
  在 index.html 加 script，在 content/games.json 的 order 和設定加上它，並加進 tests/run.py。
- 新錄音：轉成 MP3（ffmpeg 去掉開頭空白、loudnorm），放 snd/，登記在 content/sounds.json。
- 新圖片：去背 PNG 放 img/，在 items.json 用 "art": { "type": "image", "src": "img/…" }（寫 PNG 的路徑）。
  再跑 `python3 tools/webp.py` 產生輕量的 WebP 一起 commit；App 只會載 WebP，PNG 是原檔。

## 畫面與內容
- 畫面上不要有任何文字，全部用圖示。文字只放在 aria-label 或 .sr。
- 視覺風格照 README.md 的「視覺風格」表：同一套顏色、圓角、厚邊、按下去下沉、同樣的放對／放錯／完成回饋。
  樣式數值只用 css/app.css 最上面的設計參數，不要另訂顏色或陰影。
- 聲音優先用家長自己的錄音，沒有錄音時才用語音合成。
- 放對最後一塊後，等前一個聲音播完再停 greatPauseMs（1 秒），才播 great（好棒）。

## Coding style
- 純 JavaScript，不用建置工具；每個檔案包在 `(function () { ... })();` 裡，只透過 `window.Kid` 溝通。
- 縮排 2 格、單引號、句尾分號，只用 const / let。
- 註解用英文；每個檔案開頭一段說明它負責什麼。
- 檔名全小寫；CSS 類別依遊戲加前綴（pz- 拼板、db- 投投盒、nb- 數字頁、art- 外觀）。
- 從 content 或外部來的文字放進 HTML 前要用 Kid.art.esc() 跳脫。

## 修改內容檔（content/*.json）
- 用 JSON 解析後照路徑改（例如 `games["numbers"]["items"]`），不要用「找字串再取代」，因為同一段文字可能出現在好幾個地方。
- 改完先看 `git diff`，確認只改到預期的那幾行，再跑測試。
- 測試開頭的內容檢查（每塊拼板最多 6 塊、所有 id 都存在）沒過就先修內容。

## Git
- 一個 commit 只做一件事。訊息格式「類型: 中文說明」，類型：
  feat 新功能、fix 修 bug、style 外觀、refactor 整理程式、asset 錄音圖片、docs 文件、test 測試、chore 其他。
  需要時在下面空一行列出細節。
- 改完先跑 `python3 tests/run.py`（需要 playwright 和 Chrome），全部通過才 commit。
- 素材更新例外（使用者已同意）：若完整瀏覽器測試因環境缺少 Chrome 等原因無法執行，先完成素材品質、內容及可用的靜態／載入檢查；通過後可先 commit、push 到開發分支，並註記待補測。若測試本身執行後失敗，仍須先修正，不適用此例外。素材仍須經使用者確認；不直接發布到 main。
- 分支：
  - `main`：給小孩玩的穩定版本，GitHub Pages 從這裡發布。
  - `develop`：整合中的版本，所有功能先合併到這裡。
  - `feat/名稱`：新功能從 develop 開出來做。
  - **一個功能一個分支**：不同功能（例如首頁改版、家長錄音、新素材）各開自己的 `feat/名稱`，
    只在自己的分支上 commit，不要把別的功能的修改混進來。名稱照功能取（`feat/home-map`、`feat/parent-export`）。
    開始改之前先確認目前在哪個分支；做到一半要改別的功能，先切回 develop 再開新分支。
- 小修改：在 develop 上改 → 測試通過 → 告訴使用者改了什麼和測試結果 → **使用者同意後**才 commit 並 push 到 develop。
- 大功能：在 `feat/名稱` 分支做，push 分支後請使用者確認，**同意後**才合併到 develop。
- 發布：develop 穩定後，**使用者同意**才把 develop 合併到 main 並 push。
- push 到 main 後 GitHub Pages 會自動更新，提醒使用者照 CHECKLIST.md 在手機或 iPad 上確認聲音和手感。
- 另一邊（素材）上傳圖片、錄音也從 develop 開始。
