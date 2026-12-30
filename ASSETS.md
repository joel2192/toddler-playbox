# 素材清單

給之後的遊戲用的圖片和錄音。做好放進對應資料夾，程式會從 `content/` 登記後使用。

## 共同規格

- 新素材風格以 [ART_GUIDE.md](ART_GUIDE.md) 的 D2 美術規範為準。
- 優先提供 **透明背景 PNG**；可編輯 SVG 或分層素材後續依動畫需求製作，目前動物、水果、交通工具與物件拼圖提供 PNG。
- 主體置中、四周留白；動物正面或微側面、交通工具側面。
- 不放任何文字。
- 檔名全小寫英文，例如 `img/animals/cow.svg`。

## 1. 動物（聽聲音找東西、動物拼板、動物按按看共用）

六個主題共 72 張透明 PNG（原已確認 64 張；本次新增 8 張，已確認可提交開發分支）。

資料夾：`img/animals/`，512 × 512。已登記至 `content/items.json`；六個主題已更新至動物拼板設定。動物按按看以六張獨立探索地圖分頁使用全部 72 隻，擴充錄音另行處理。

| 分類 | 數量 | 動物（檔名） |
|---|---:|---|
| 農場 | 12 | 牛 (`cow`)、豬 (`pig`)、狗 (`dog`)、貓 (`cat`)、鴨子 (`duck`)、羊 (`sheep`)、雞 (`chicken`)、馬 (`horse`)、驢子 (`donkey`)、鵝 (`goose`)、羊駝 (`alpaca`)、水牛 (`water-buffalo`) |
| 森林 | 12 | 熊 (`bear`)、狐狸 (`fox`)、鹿 (`deer`)、松鼠 (`squirrel`)、兔子 (`rabbit`)、貓頭鷹 (`owl`)、鸚鵡 (`parrot`)、猴子 (`monkey`)、老虎 (`tiger`)、熊貓 (`panda`)、浣熊 (`raccoon`)、刺蝟 (`hedgehog`) |
| 海洋 | 12 | 鯨魚 (`whale`)、海豚 (`dolphin`)、鯊魚 (`shark`)、章魚 (`octopus`)、海龜 (`sea-turtle`)、螃蟹 (`crab`)、小丑魚 (`clownfish`)、河豚 (`pufferfish`)、海馬 (`seahorse`)、水母 (`jellyfish`)、海星 (`starfish`)、龍蝦 (`lobster`) |
| 非洲草原 | 12 | 大象 (`elephant`)、獅子 (`lion`)、長頸鹿 (`giraffe`)、斑馬 (`zebra`)、犀牛 (`rhino`)、河馬 (`hippo`)、獵豹 (`cheetah`)、鴕鳥 (`ostrich`)、狐獴 (`meerkat`)、鬣狗 (`hyena`)、疣豬 (`warthog`)、瞪羚 (`gazelle`) |
| 極地 | 12 | 北極熊 (`polar-bear`)、企鵝 (`penguin`)、海豹 (`seal`)、海象 (`walrus`)、北極狐 (`arctic-fox`)、馴鹿 (`reindeer`)、白鯨 (`beluga`)、麝牛 (`musk-ox`)、北極狼 (`arctic-wolf`)、雪鴞 (`snowy-owl`)、跳岩企鵝 (`rockhopper-penguin`)、獨角鯨 (`narwhal`) |
| 史前生物 | 12 | 暴龍 (`tyrannosaurus`)、三角龍 (`triceratops`)、腕龍 (`brachiosaurus`)、劍龍 (`stegosaurus`)、甲龍 (`ankylosaurus`)、猛獁象 (`mammoth`)、迅猛龍 (`velociraptor`)、棘龍 (`spinosaurus`)、翼龍 (`pteranodon`)、雙冠龍 (`dilophosaurus`)、劍齒虎 (`smilodon`)、蛇頸龍 (`plesiosaurus`) |

副櫛龍（`parasaurolophus`）保留舊檔及 item id 供既有存檔相容，不列入 72 隻主動物池。

拼板以透明度建立凹槽：主體為一體、無獨立碎片；長尾依物種保留，適度加粗並維持清楚輪廓。

## 躲貓貓
素材位於 `img/peekaboo/`，皆為 512 × 512 透明 PNG，正面、底部平整、中央實心，用於疊放在動物前方以遮擋動物。無動物、文字及地面投影。
| 檔名 | 遮擋物 |
|---|---|
| `farm-haystack.png` | 農場乾草堆 |
| `forest-bush.png` | 森林樹叢 |
| `ocean-coral.png` | 海洋珊瑚礁石 |
| `savanna-grass.png` | 非洲草原高草叢 |
| `polar-snow.png` | 極地雪堆 |
| `dino-fern.png` | 史前大蕨類叢 |
已接入（`games.json` 的 `peekaboo`）。

## 2. 水果拼板

已確認 12 張透明 PNG，每局隨機抽 6 種。

資料夾：`img/fruits/`，512 × 512，外形規則同上。

蘋果 apple、香蕉 banana、草莓 strawberry、葡萄 grapes、西瓜 watermelon（整顆）、橘子 orange

鳳梨 pineapple、芒果 mango、藍莓 blueberry、櫻桃 cherries、西洋梨 pear、火龍果 dragon-fruit

## 餵動物

資料夾：`img/food/`。8 張 512 × 512 透明 PNG，沿用 `img/fruits/` 的 D2 美術風格，單一食物、主體置中、輪廓圓潤、四周留白，無文字、表情、盤子及地面投影。供餵動物遊戲呈現可拖曳的食物與動物配對。

| 檔名 | 食物 | 遊戲配對動物 |
|---|---|---|
| `carrot.png` | 帶葉紅蘿蔔 | 兔子 |
| `bamboo.png` | 帶葉竹子 | 貓熊 |
| `acorn.png` | 橡果 | 松鼠 |
| `fish.png` | 小魚 | 企鵝、海豹 |
| `bone.png` | 大骨頭 | 狗 |
| `hay.png` | 小捆乾草 | 牛、馬、羊 |
| `honey.png` | 無文字蜂蜜罐 | 熊 |
| `corn.png` | 玉米 | 雞 |

以上為遊戲中的食物辨識配對，並非真實動物餵食建議。已接入（`games.json` 的 `feed`）。

## 3. 交通工具拼板

已確認 12 張透明 PNG，每局隨機抽 6 種。

資料夾：`img/vehicles/`，512 × 512，側面，外形規則同上。

汽車 car、公車 bus、火車 train、飛機 plane、船 boat、消防車 fire-truck

挖土機 excavator、拖拉機 tractor、水泥攪拌車 cement-mixer、砂石車 dump-truck、機車 scooter、拖吊車 tow-truck

## 4. 物件輪廓拼圖

已確認：12 張透明 PNG（1024 × 1024）；原有六款 2、3、4 塊配置、新增六款 3 塊配置。

資料夾：`img/jigsaw/`。不使用正方形或 4:3 場景拼圖背景，拼完呈現完整物件外形。每款為獨立新設計，與既有遊戲圖案不重複；優先選擇現實中較大型、容易辨認的物件。

| 檔名 | 內容 |
|---|---|
| house | 小房子 |
| car | 汽車 |
| train | 蒸汽火車 |
| apple-tree | 蘋果樹 |
| whale | 鯨魚 |
| elephant | 大象 |
| airplane | 飛機 |
| ship | 郵輪 |
| excavator | 挖土機 |
| giraffe | 長頸鹿 |
| triceratops | 三角龍 |
| windmill | 風車 |

- `layouts.json` 提供依物件設計的裁切多邊形，使用同一張 PNG 的座標與透明度輪廓。新增配置使用 `precut: true` 的不規則接合邊界。
- 每塊為一個連通的物件部分；切割邊界共用，拼回原圖時不留矩形背景或空隙。
- 已整合至拼拼圖遊戲，輪流使用十二款物件的 3 塊配置。

## 洗澡擦擦樂
素材位於 `img/wash/`，採 D2 美術；不含動物或文字。
- `mud.png`（原檔）／`mud.jpg`（App 用，512 × 512）：不透明暖棕泥巴平鋪紋理，可在 X/Y 方向循環拼接，用於動物身上的可擦除泥巴遮罩。
- `sponge.png`：512 × 512、透明底、圓潤黃色海綿附泡泡，用於拖曳擦洗游標。
- `bath-portrait.png` / `bath-portrait.jpg`：941 × 1672、不透明手機直向浴室背景，JPEG 品質 88；底部約 1/3 為浴盆，中間預留疊加動物的空間。
已接入（`games.json` 的 `wash`）。

## 5. 錄音（聽聲音找東西、動物按按看）

已確認：6 個 AI 生成的擬真動物聲效（非現場錄音），經使用者試聽確認；已登記至 `content/sounds.json`。

資料夾：`snd/`，MP3。登記在 `content/sounds.json`。

| 檔名 | 內容 |
|---|---|
| cow | 牛叫「哞～」 |
| pig | 豬叫 |
| dog | 狗叫「汪汪」 |
| cat | 貓叫「喵～」 |
| duck | 鴨叫「呱呱」 |
| sheep | 羊叫「咩～」 |

聲效由 Sound 生成，無引用第三方錄音。MP3 為單聲道 44.1 kHz，每個約 1–2 秒，已修剪開頭空白並調整音量。

## 6. 遊戲背景

已確認：6 張手機直向不透明 PNG，941 × 1672（約 9:16）。資料夾：`img/backgrounds/`。

| 檔名 | 主題 |
|---|---|
| `forest-portrait.png` | 森林 |
| `farm-portrait.png` | 農場 |
| `ocean-portrait.png` | 海洋 |
| `dinosaur-portrait.png` | 恐龍 |
| `savanna-portrait.png` | 非洲草原 |
| `polar-portrait.png` | 極地 |

延續 D2 美術，中央留白、環境元素集中兩側下方、不含動物與文字。六款均已登記至對應動物拼板；農場以穀倉、木柵欄、農田取代森林式樹景。平板橫向版另行處理。

動物探索地圖：另於 `img/explore/` 提供六張 941 × 1672 的不透明 PNG（農場、森林、海洋、草原、極地、史前生物）。與拼板背景不同，探索地圖的地面／海水佔約 80%，以原素材疊放可操作動物；每個主題分兩頁，每頁 8 隻，12 種全部涵蓋（4 種跨頁重複）。每個點位獨立設計，水生動物在水面／水中、樹棲鳥類站在樹枝上、飛行生物置於天空、陸生動物置於地面。六種已錄製叫聲在 `items.json` 的 `call` 欄位連接，其他動物只唸名稱。

## 7. 動物拼板第二層：世界大地圖

- 原圖：[world-portrait.png](img/map/world-portrait.png)；App 使用：[world-portrait.jpg](img/map/world-portrait.jpg)（JPEG 品質 88）。
- 兩張皆為 941 × 1672 直向、不透明 sRGB。沿用探索地圖 D2 美術規範；一塊連續陸地與相連海灣，不含動物、文字、標記或 UI。
- 動物疊圖定位：以下為按實際插畫留白選定的中心點，以整張原圖左上為原點，X 為寬度百分比、Y 為高度百分比。這是動物顯示中心，不是棲地幾何中心；各區預留約畫面寬 30%（282 px）的空間。
- 顯示時保留圖片比例；中心點相對於實際圖片範圍計算，不相對於裁切後的視窗。上方 8% 為返回首頁按鈕的安全區；左右各 6% 為可裁切區。

| 棲地 | 主題 ID | 中心 X | 中心 Y |
|---|---|---:|---:|
| 農場 | `animal` | 28% | 24% |
| 森林 | `forest` | 72% | 30% |
| 海洋 | `ocean` | 27% | 51% |
| 非洲草原 | `savanna` | 72% | 56% |
| 極地 | `polar` | 27% | 77% |
| 史前生物 | `dino` | 70% | 80% |

已接入動物拼板和動物按按看的第二層；位置寫在 `games.json` 的 `worldMap.spots`。

## 8. 首頁小路地圖背景

- 原圖：[home-portrait.png](img/home/home-portrait.png)；App 使用：[home-portrait.jpg](img/home/home-portrait.jpg)（JPEG 品質 88）。
- 兩張皆為 941 × 3716 直向、不透明 sRGB，用於可向下捲動的首頁。頂端純色為 `#BFE3FF`，自然銜接 App 上緣；下方從天空、山丘草地、花田小樹林、池塘小溪延續至木屋與平坦草地。
- 沿用 D2 世界地圖畫風，降低景物對比以突出白色圓按鈕；不含小路、動物、人物、文字、按鈕或平台。小路與按鈕由程式另行疊加。
- 下列中心點以整張圖片左上角為原點（X、Y 分別為原圖寬、高百分比），按鈕直徑約圖寬 34%（320 px）。保持相鄰按鈕連線留白；左右各 6% 為可裁切邊緣。顯示時保持長圖比例。

| 按鈕 | X | Y |
|---:|---:|---:|
| 1 | 24% | 8% |
| 2 | 74% | 18% |
| 3 | 55% | 31% |
| 4 | 22% | 40% |
| 5 | 46% | 53% |
| 6 | 77% | 63% |
| 7 | 28% | 74% |
| 8 | 64% | 89% |

已接入首頁（`games.json` 的 `homeMap.src`）；按鈕位置寫在 `js/home.js`，跟上表一致。

## 大小配對
素材位於 `img/size/`，採 D2 美術，無文字及動物。
- `bowl-empty.png` / `bowl-full.png`：512 × 512 透明 PNG，素色同款碗的空碗與裝粥狀態，維持相同大小、位置與視角，以便程式切換。
- `chair.png`：512 × 512 透明 PNG，正面木椅。
- `bed.png`：512 × 512 透明 PNG，正面微俯視小木床與被子。
- `table-portrait.png` / `table-portrait.jpg`：941 × 1672、不透明直向餐廳背景，下方寬敞桌面，放置大小配對物件。
- `room-portrait.png` / `room-portrait.jpg`：941 × 1672、不透明直向臥室背景，下方平坦地板，放置大小配對物件。
JPEG 品質皆為 88；透明道具四周留白、無地面投影。已接入（`games.json` 的 `size`）。

## 睡前收玩具

素材位於 `img/tidy/`，採 D2 美術，供睡前收玩具遊戲使用；不含文字、臉或人物、動物。

| 檔名 | 規格及用途 |
|---|---|
| `box-open.png` | 1024 × 1024 透明 PNG，打開的空玩具箱 |
| `box-closed.png` | 1024 × 1024 透明 PNG，相同箱身、橘色蓋子及黃色把手 |
| `room-dusk.png` / `room-dusk.jpg` | 941 × 1672，傍晚兒童房背景（App 用 JPG，品質 88） |
| `room-night.png` / `room-night.jpg` | 941 × 1672，相同房間的柔和夜晚背景（App 用 JPG，品質 88） |

箱身保持相同尺寸與位置，方便程式切換開關狀態；房間構圖、窗戶、地板與地毯位置一致。箱子的臉由程式畫（`js/tidy.js`）。已接入（`games.json` 的 `tidy`）。

## 不用另外做

- **影子配對**：影子由動物圖自動產生。
- **拼板凹槽、投投盒的洞**：都由圖片外形自動產生。
