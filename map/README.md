# 香港野生鄰居｜全港地圖資料交接

這是 Dashboard 的全港生物地圖目前使用的資料，共 9,905 個分類單元、2,230,025 條已納入地圖的出現紀錄。地圖以 0.01° 經緯度網格呈現分布。資料已彙總，沒有逐筆觀察座標。

| 檔案 | 用途 |
|---|---|
| `wildlife-map.json.gz` | 主資料。Gzip 解壓後是 UTF-8 JSON，含物種索引、分布網格和香港邊界。 |
| `hong-kong.geojson` | 獨立的香港邊界，與主資料內的 `geometry` 相同，可直接匯入支援 GeoJSON 的地圖工具。 |
| `index.html` | 可互動的 Leaflet 地圖頁面，使用本地香港輪廓和物種網格，不載入外部地圖瓦片。 |
| `curated-species.json.gz` | 由根目錄精選物種表、地圖網格和香港邊界整合出的網頁資料。 |
| `build_map_data.py` | 重新產生網頁用整合資料的腳本。 |
| `../supabase_gacha_schema.sql` | 建立扭蛋物種資料表。 |
| `../supabase_citizen_submissions.sql` | 建立市民觀察提交審核表和私有照片儲存桶。 |
| `../SUPABASE_ONBOARDING.md` | 新接手者的 Supabase 連線、資料表、儲存桶和本機啟動手冊。 |
| `supabase-config.js` | 前端 Supabase 專案 URL 和公開 publishable/anon key 設定。 |

## 讀取方式

解壓 `wildlife-map.json.gz` 後會得到 `wildlife-map.json`。如使用 macOS 或 Linux，可在本資料夾執行 `gzip -dk wildlife-map.json.gz`，保留壓縮原檔。

- `manifest.species` 是物種索引。每列的欄位順序見 `manifest.fields`，包含物種鍵、學名、分類、紀錄數、年份範圍、網格數與中文名。中文名空白時可顯示學名。
- `species[物種鍵]` 是對應的網格資料，每列依序為 `[南緯界, 西經界, 年份, 紀錄數]`。前兩欄是網格南側的緯度、西側的經度。各加上 `manifest.gridSize` 即得另一角的座標。`year` 可能為空值。
- 如需重現目前地圖，請將同一物種、同一格的各年紀錄數加總。若改做年份篩選，請保留空年份的處理規則。
- `geometry` 是香港邊界 GeoJSON。GeoJSON 座標順序為 `[經度, 緯度]`。

## 預覽互動地圖

在專案根目錄執行 `python3 map/build_map_data.py` 更新網頁資料，再執行 `python3 -m http.server 8000`。瀏覽器開啟 `http://localhost:8000/map/`。

地圖頁會從 `public.gacha_species` 讀取物種清單和地區統計，再於選中物種時讀取該物種的分布網格。Supabase 無法連線時不會自動下載完整本機資料。使用者可按頁面上的按鈕手動載入 `curated-species.json.gz`。公開 publishable/anon key 放在 `map/supabase-config.js` 的 `publicKey` 欄位。不可把 `service_role` key 放入瀏覽器檔案。

頁面左側提供全港及十八區選擇器、物種搜尋和七類生物篩選。選擇地區後，清單按該區網格彙總出現紀錄由多至少排列。點選生物後，右側地圖會以由淺至深的綠色標示該物種各個 0.01° 網格的記錄密度，並顯示學名、記錄總數、網格數和比例尺。點選網格可查看彙總記錄數和年份範圍。

地圖的香港邊界由本機 `hong-kong.geojson` 提供，不請求外部底圖或地區邊界。Leaflet 負責地圖縮放和網格互動。十八區選擇器以每區的大約中心位置定位，物種紀錄則按網格中心到各區中心的最近距離估算歸區。連接 Supabase 時，行政區統計來自物種資料表，分布網格按選取物種載入。本機 `curated-species.json.gz` 僅由使用者手動選擇示範資料時讀取。

## 市民隨手拍原型

頁面底部的「市民隨手拍」可預覽照片、記錄拍攝時間和地區、選擇物種或標記不確定，並填寫補充說明。沒有公開 anon key 時只顯示本機提交預覽。設定 key 並部署提交表和 Storage 桶後，頁面會先上傳私有照片，再建立待審核觀察記錄。

若要在 Supabase 啟用市民提交後端，先執行專案根目錄的 `supabase_gacha_schema.sql`，再執行 `supabase_citizen_submissions.sql`。資料表預設將新觀察標為 `pending`，照片桶為私有。審核通過後可由 `citizen_public_observations` 檢視已公開欄位。審核和公開照片連結仍需由有權限的管理流程處理。

網頁只納入精選清單中、且至少有一條地圖網格紀錄的物種。每個網格按中心座標歸入行政區，邊界附近的結果屬概略估算。物種觀察數來自彙總網格，不能解讀為該區的精確點位觀察。
