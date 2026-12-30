# 寶寶遊戲盒

給幼兒玩的三個遊戲，整理成一個專案。畫面沒有文字，全部用圖示操作。

- 形狀拼板：把形狀、字母或數字放回木板的凹槽
- 形狀投投盒：把形狀投進盒子的洞，會掉下去
- 顏色分一分：把拼片放進同顏色的桶子
- 疊杯子：杯子由大到小倒過來疊成塔
- 動物按按看：按動物，牠會跳一下並唸出名字
- 拼拼圖：一張圖切成幾塊（games.json 的 jigsaw.pieces），外圍照物體輪廓，塊與塊之間有卡榫（切線在 img/jigsaw/layouts.json）
- 數字按按看：按數字，播放家長錄的唸法
- 聽聲音找東西：聽「牛在哪裡？」，從三張卡片點出牛（題庫在 games.json 的 listen.sets，同一組不要放名字或樣子容易搞混的東西）
- 洗澡擦擦樂：用海綿把動物身上的泥巴擦掉，沒有對錯（泥巴多少、擦到多乾淨算完成，在 games.json 的 wash；動物挑淺色的，咖啡色會跟泥巴混在一起）
- 餵動物：把食物拖給想吃它的動物，頭上的泡泡會提示（誰吃什麼在 games.json 的 feed.pairs）
- 躲貓貓：點乾草堆或樹叢，躲在後面的動物就跳出來（遮擋物在 games.json 的 peekaboo；base 是圖片底邊的位置，rise 是動物跳多高，矮的遮擋物要小一點腳才不會露出來）
- 大小配對：大中小三隻同樣的動物，把一樣大的碗、椅子或床拖給牠（games.json 的 size；floor 是動物站的地板離背景圖底部的比例）

### 收玩具（結束儀式）

玩完幾個遊戲後，天色變黃昏，小孩把玩具收進箱子、蓋上蓋子，箱子睡著。目的是讓孩子自己好好結束，所以沒有放錯、沒有星星和紙片。

- 最上面有一排小玩具，每玩完一個遊戲就有一個跳進箱子，看得出還剩幾個；最後一個遊戲時背景染上夕陽。
- 設定在 games.json 的 `tidy`：`after` 玩幾個後開始收（0 = 關掉）、`count` 幾個玩具、`toys` 每個遊戲會留下什麼玩具、`always` 不夠時補的玩具。
- 數字和動物按按看沒有「完成」，玩超過 `endlessMs` 再離開就算一個（`endless`）。
- 超過 `hintMs` 沒人動，玩具會晃一下；超過 `helpMs` 會自己走進箱子，不會卡住。
- 睡著後，家長按住右上角的月亮（跟家長模式一樣久）才重新開始；放著超過 `restMs`（1 小時）再打開也會重新開始。隔 `gapMs`（30 分鐘）沒玩，次數重算。
- 三句話可以在家長模式的「共用」換成自己的聲音。

## 架構

分成三層，互不干擾：

| 層 | 位置 | 決定什麼 |
|---|---|---|
| 內容 | `content/*.json`、`snd/`、`img/` | 有哪些拼片、顏色、錄音、規則參數 |
| 外觀 | `js/core/art.js`、`css/app.css` | 拼片、凹槽、洞長什麼樣子 |
| 規則 | `js/games/*.js` | 怎麼玩 |

```
index.html            外殼：開始畫面、上方按鈕、結束畫面
css/app.css           所有樣式；最上面是設計參數
content/
  theme.json          顏色（hex、中英文名稱）
  items.json          所有拼片：id、名稱、顏色、外觀、錄音、數量
  sounds.json         錄音名稱 → 檔案
  games.json          首頁順序、每個遊戲用哪些拼片、秒數等參數
img/                  圖片素材（去背 PNG）
snd/                  錄音 MP3
js/core/
  art.js              拼片 piece()、凹槽 recess()、洞 hole()
  assets.js           讀 content/、登記錄音、預載圖片
  audio.js            所有聲音
  touch.js            多指拖曳、防誤觸
  ui.js               結束畫面、紙片、火花、圖示
js/games/             puzzle.js、dropbox.js、colors.js、stack.js、jigsaw.js、numbers.js、animals.js、listen.js、wash.js、feed.js、peekaboo.js、size.js
js/tidy.js            收玩具：算玩了幾個、收玩具畫面、睡覺
js/app.js             首頁、切換遊戲、記住進度
tests/run.py          自動測試（含圖片拼片）
```

### 拼片的外觀（items.json 的 art）

```json
{ "type": "shape", "shape": "circle" }       內建形狀：circle square tri star heart hex
{ "type": "glyph", "text": "3" }             字母或數字
{ "type": "image", "src": "img/apple.png" }  圖片
```

圖片拼片的凹槽和洞會依圖片輪廓自動產生（需要去背 PNG）。
想自己設計也可以加 `"recess": "img/apple-recess.png"`、`"hole": "img/apple-hole.png"`。

### 常見修改

- **換顏色**：改 `content/theme.json`，或改拼片的 `"color"`。
- **換錄音**：MP3 放 `snd/`，在 `content/sounds.json` 登記，拼片用 `"sound": "名稱"`。
- **家長模式匯出的錄音變成內建**：檔名就是字的代號（`item-n7.wav` → 拼片 n7、`color-red.wav` → 紅色、`great.wav` → 好棒）。轉成 MP3 放 `snd/`、登記在 `sounds.json`，再把拼片的 `sound`、顏色的 `sound` 或 `great` 指過去。
- **加拼片**：在 `items.json` 加一筆，再把 id 加進 `games.json` 對應的遊戲。
- **疊杯子**：`games.json` 的 `stack`：`cups`（由大到小，每個杯子的顏色，`up`／`down` 可放正放／倒放的圖片，沒有就用程式畫的杯子）、`shrink`（每層變小多少）、`sounds`（每疊一層播的錄音，沒有就用語音唸數字）。
- **顏色分一分的難度**：`games.json` 的 `colors`（幾個桶子、哪些顏色）和 `perColor`（每色幾塊）。
- **顏色唸法換成錄音**：在 `theme.json` 的顏色加 `"sound": "錄音名稱"`，沒有就用語音合成。
- **加遊戲**：見 CLAUDE.md。

本機打開要用網頁伺服器（例如 `python3 -m http.server`），直接雙擊 index.html 會讀不到 content/。

## 視覺風格（所有遊戲都要一致，Swift 版也照這份做）

樣式數值集中在 `css/app.css` 最上面的設計參數（`--surface`、`--edge`、`--lift`…），
顏色在 `content/theme.json`，拼片外觀由 `js/core/art.js` 產生。新遊戲只用這些，不要自己另訂顏色或陰影。

| 元素 | 樣式 |
|---|---|
| 背景 | 天空藍 `#bfe3ff` |
| 木板、盒蓋、卡片、首頁圖示 | 米白 `#fffdf9`，圓角 32px，底下 9px 厚邊 `#e6dccb` 加柔和陰影 |
| 凹槽、空格、還沒亮的圓點 | `#ece5d9`，上緣一道 `#d6cab6` 陰影 |
| 拼片（形狀、字母、數字） | 立體積木：同色正面 + 深色側邊，不要木紋；拼板的拼片中間有木頭小把手 |
| 顏色 | 彩虹色：紅 `#ff6f61`、橘 `#ff9f43`、黃 `#ffc93c`、綠 `#4fcb8a`、藍 `#4da3ff`、紫 `#a07cf0`、粉紅 `#ff8fb8` |
| 小圓鈕（回首頁、重來、模式） | 58px 圓形米白，4px 厚邊；選中時加 4px 橘色外框 |
| 大圓鈕（開始、再玩、下一個） | 120px 圓形橘色 `#ff7a1a`，7px 深橘厚邊；次要的用米白 |
| 按下去 | 所有按鈕和卡片都往下沉，厚邊變薄 |
| 圖示 | 粗線條、圓角端點；米白按鈕上用深藍 `#10223a`，橘色按鈕上用白色 |
| 放對 | 叮一聲 + 該顏色的火花 + 輕輕彈一下 |
| 放錯 | 低音 + 左右搖一下 + 彈回原位 |
| 完成 | 星星 + 彩色紙片 + 家長錄的「好棒」 |
| 文字 | 畫面上不放文字 |

## 開發習慣

- 只在這個專案裡改，不要直接在 Claude 的網頁裡改，避免兩邊版本不同。
- 用 Git 記錄每次改動，改壞了可以退回。
- 每次改完，照 CHECKLIST.md 在 iPad 上走一遍。
