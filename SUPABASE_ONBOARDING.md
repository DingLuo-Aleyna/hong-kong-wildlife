# Supabase 專案接手手冊

這份文件提供快速接手香港野生鄰居 Dashboard 所需的資料庫、檔案儲存、前端連線與本機啟動資訊。已在用的專案 URL、公開前端 key 和資料表結構都可在本專案找到。

## 專案概況

- Supabase 專案 URL 為 `https://zfmvvgtllilfjtjxnvjy.supabase.co`。
- 物種資料表為 `public.gacha_species`，目前有 649 個物種資料列。
- 地圖頁從 Supabase 載入物種清單與區域統計。使用者選中物種後，才載入該物種的分布網格。
- 地圖初始的叉尾太陽鳥、赤腹松鼠和王氏樹蜥標記會先各自載入分布網格。
- 香港邊界仍由本機的 `map/hong-kong.geojson` 提供。這是小型靜態地理資料，物種紀錄與網格資料由 Supabase 提供。
- 本機完整示範資料放在 `map/curated-species.json.gz`，頁面上的「下載本機完整示範資料」按鈕才會載入這份較大的資料。

## 連線設定

地圖頁的前端設定檔是 [`map/supabase-config.js`](map/supabase-config.js)。

- `url` 指向 Supabase 專案 URL。
- `publicKey` 使用 Supabase Project Settings → API Keys 中的公開 publishable key 或 anon key。此值會送到瀏覽器，適合前端使用。
- 不要把 `service_role` key 放入 `map/supabase-config.js`、HTML、CSV 或其他前端檔案。
- 頁面透過 `apikey` 標頭讀取 `gacha_species`。公開讀取權限受資料表的 RLS 政策控制。

目前前端設定已填入專案 URL 和公開 key。複製專案時，請替換成目的專案的 URL 與公開 key。

伺服器端密鑰只放在本機 `.env.local`。目前檔案使用下列變數名稱。

```dotenv
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_STORAGE_BUCKET=species-photos
SUPABASE_SERVICE_ROLE_KEY=your-server-only-secret
```

`.env.local` 已列在 `.gitignore`。目前 `SUPABASE_STORAGE_BUCKET` 指向 `species-photos`。專案檔案歸檔使用另一個私有桶 `dashboard2-files`，上傳時應明確指定該桶和 `dashboard2/` 前綴。

## 資料表

### `public.gacha_species`

資料表欄位定義位於 [`supabase_gacha_schema.sql`](supabase_gacha_schema.sql)。主要欄位如下。

| 欄位 | 用途 |
| --- | --- |
| `species_key` | 物種主鍵，用來合併更新既有資料 |
| `chinese_name`、`scientific_name`、`category` | 名稱和分類 |
| `iucn_code`、`iucn_zh` | IUCN 等級及中文說明 |
| `map_records`、`source_occurrence_records` | 地圖彙總紀錄及來源紀錄數 |
| `grid_cell_count` | 該物種的分布網格數 |
| `district_record_counts_json` | 各區估算紀錄數的 JSON 物件 |
| `distribution_grid_records_json` | 該物種的觀察網格 JSON 陣列 |
| `photo_url`、`photo_source_url`、`photo_credit`、`photo_license` | 圖片、來源、署名與授權 |
| `inat_taxon_url` | iNaturalist 分類頁連結 |

`distribution_grid_records_json` 每列資料依序是 `[south, west, firstYear, lastYear, records, unknownYearRecords]`。經緯度是 0.01° 網格的南側與西側界線，並非逐筆觀察座標。

地圖目前先讀取物種名稱、分類、IUCN、圖片和 `district_record_counts_json` 等輕量欄位。選中物種時，再以 `species_key` 查詢該列的 `distribution_grid_records_json`。不要把整欄網格資料加回初始清單查詢，否則會重新下載所有物種的分布資料。

在 SQL Editor 可用以下查詢確認資料表及網格資料。

```sql
select count(*) from public.gacha_species;

select species_key, chinese_name, scientific_name, category, map_records
from public.gacha_species
order by map_records desc
limit 10;

select species_key, jsonb_array_length(distribution_grid_records_json) as grid_rows
from public.gacha_species
where species_key = '65CC9';
```

### `public.citizen_submissions`

欄位和 RLS 政策位於 [`supabase_citizen_submissions.sql`](supabase_citizen_submissions.sql)。訪客可匿名新增待審核紀錄，提交時必須同意公開政策。前端沒有待審核資料的讀取或審核權限。

`public.citizen_public_observations` 僅供呈現審核通過的欄位。此檢視表曾遇到讀取 403，若要使用公開觀察列表，接手時需重新確認該檢視表的權限與部署狀態。

## Storage 儲存桶

| Bucket | 公開狀態 | 用途 |
| --- | --- | --- |
| `species-photos` | 公開 | 物種圖片。對應清單在 `species_photos/supabase_photo_manifest.csv` |
| `dashboard2-files` | 私有 | 專案檔案歸檔。根路徑為 `dashboard2/`，上傳清單為 `dashboard2/UPLOAD_MANIFEST.csv` |
| `citizen-submissions` | 私有 | 市民隨手拍提交的原始照片，單張上限 10 MB |

市民照片先上傳到私有 `citizen-submissions` 桶，再將路徑寫入 `citizen_submissions.photo_path`。審核通過前，不應把這些照片當作公開物種圖片。

## 本機啟動

在專案根目錄執行下列命令。

```bash
python3 -m http.server 8000
```

瀏覽器開啟 `http://localhost:8000/map/`。本機伺服器負責提供頁面和香港 GeoJSON。Supabase 連線可在瀏覽器開發者工具的 Network 分頁中確認，清單請求會讀 `gacha_species`，選中物種後會另外讀取該物種的網格資料。

可用公開 key 直接測試唯讀 REST API。請用設定檔中的 key 替換下列占位字串。

```bash
curl -H 'apikey: YOUR_PUBLIC_KEY' \
  'https://zfmvvgtllilfjtjxnvjy.supabase.co/rest/v1/gacha_species?select=species_key,chinese_name,scientific_name&limit=1'
```

預期回應為 JSON 陣列。若得到 401，檢查 URL 和公開 key。若得到 403，檢查 `gacha_species` 的 SELECT grant 和 RLS 政策。

## 建立或更新物種資料

資料來源和輸出檔案如下。

- `gacha_species_database.csv` 是目前 Supabase 物種表的 649 列匯入資料。
- `species_categories_chinese_photos.tsv` 是地圖本機示範資料建置使用的精選物種與圖片資料，檔案以 Tab 分隔。
- `specieslist.csv` 也是 Tab 分隔，存放完整物種名錄。
- `map/wildlife-map.json.gz` 是彙總觀察網格資料。
- `map/build_map_data.py` 將精選物種與地圖網格合併，輸出 `map/curated-species.json.gz` 本機示範資料。

若要在新 Supabase 專案建立資料表，先在 SQL Editor 執行 `supabase_gacha_schema.sql`。匯入 CSV 時保留 `species_key`、JSON 欄位和圖片授權欄位。更新既有資料應以 `species_key` 作為衝突鍵進行 upsert，避免產生重複或覆蓋錯誤物種。此專案目前沒有獨立的 CSV upsert 執行腳本。

首次建立資料表時，可在 Supabase Dashboard 的 Table Editor 匯入 `gacha_species_database.csv`。該 CSV 含有 JSON 文字欄位，匯入前請確認欄位對應到 JSONB 欄位，並確保 `species_key` 保持唯一。

更新本機示範檔時，在專案根目錄執行下列命令。

```bash
python3 map/build_map_data.py
```

這會重建 `map/curated-species.json.gz`，不會自動更新 Supabase 資料表。

## 重新部署市民隨手拍

新環境需先在 SQL Editor 執行 `supabase_gacha_schema.sql`，再執行 `supabase_citizen_submissions.sql`。後者建立 `citizen_submissions`、公開檢視表和私有 `citizen-submissions` 儲存桶，並允許符合政策的匿名新增。審核管理應使用有權限的後端流程或 Supabase Dashboard，不能把管理密鑰放入前端。

## 已確認狀態與限制

- 目前公開 key 可讀取 `gacha_species`，API 回傳 649 筆物種清單。
- 三個首頁示例物種的分布網格也已由 Supabase 成功讀取。
- `dashboard2-files` 是私有檔案歸檔桶，不是網站託管服務。`localhost` 網頁仍由本機 HTTP Server 提供。
- 行政區歸屬是依網格中心到行政區中心的最近距離估算。網格資料沒有精確觀察座標。
- 目前物種 CSV 沒有細分棲地描述欄位。地圖觀察卡顯示分布地區，不推測棲地類型。

## 相關檔案

- [`map/index.html`](map/index.html) 是地圖頁和市民隨手拍前端。
- [`map/supabase-config.js`](map/supabase-config.js) 是瀏覽器用的公開 Supabase 設定。
- [`map/README.md`](map/README.md) 說明地圖資料格式和本機示範資料。
- [`supabase_gacha_schema.sql`](supabase_gacha_schema.sql) 建立物種資料表和公開讀取 RLS 政策。
- [`supabase_citizen_submissions.sql`](supabase_citizen_submissions.sql) 建立市民提交資料表和私有照片桶。
