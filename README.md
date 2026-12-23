# 寶寶遊戲盒

給幼兒玩的三個遊戲，整理成一個專案。畫面沒有文字，全部用圖示操作。

- 形狀拼板：把形狀、字母或數字放回木板的凹槽
- 形狀投投盒：把形狀投進盒子的洞，會掉下去
- 數字按按看：按數字，播放家長錄的唸法

## 資料夾結構

```
index.html          外殼：開始畫面、首頁、上方按鈕、結束畫面
css/app.css         所有樣式（共用的在上面，各遊戲的在下面）
js/draw.js          形狀、顏色、立體拼片、凹槽、洞的畫法
js/audio.js         所有聲音：開啟聲音、錄音、語音、音效
js/touch.js         拖曳（支援多指同時拖）、防止誤觸上一頁和重新整理
js/ui.js            結束畫面、彩色紙片、火花、圖示
js/games/puzzle.js  形狀拼板
js/games/dropbox.js 形狀投投盒
js/games/numbers.js 數字按按看
js/app.js           切換遊戲、記住進度
snd/                錄音檔（rec1.mp3 到 rec6.mp3、great.mp3）
```

## 規則

1. **聲音只經過 audio.js。** 遊戲裡不要自己 new Audio() 或 new AudioContext()。
   要播錄音用 `Kid.audio.play('rec3')`，要說話用 `Kid.audio.say([['紅色的圓形','zh-TW']])`，
   音效用 `Kid.audio.fx.ding()`、`fx.no()`、`fx.drop()`。
   play 和 say 會回傳 Promise，在聲音播完時完成，要接著做事就等它，不要猜秒數。
2. **整個 App 是一頁。** 開始按鈕按一次，聲音就開好了，換遊戲不用再按。
3. **拖曳只用 touch.js 的 `Kid.drag()`。** 它會回報放開的位置，遊戲決定放對、放錯或彈回。
4. **形狀和顏色只在 draw.js 改。** 每個遊戲都從這裡拿。
5. **加錄音：** 把 mp3 放進 snd/，在 app.js 最上面加一行 `A.load('名字', 'snd/檔名.mp3')`。
6. **加遊戲：** 在 js/games/ 新增一個檔案，照 numbers.js 的格式寫
   `Kid.games.名字 = { label, tile(), mount(view, api) }`，
   在 index.html 加一行 script，在 app.js 的 ORDER 加上名字。

## 開發習慣

- 只在這個專案裡改，不要直接在 Claude 的網頁裡改，避免兩邊版本不同。
- 用 Git 記錄每次改動，改壞了可以退回。
- 每次改完，照 CHECKLIST.md 在 iPad 上走一遍。
