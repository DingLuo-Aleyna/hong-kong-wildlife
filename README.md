# 香港野生邻居｜动物数据交接

新接手项目和 Supabase 连接步骤请先看 [Supabase 接手手册](SUPABASE_ONBOARDING.md)。

| 文件 | 用途 |
|---|---|
| `specieslist.csv` | 物种名录，含学名、接受名、分类、记录数和 IUCN 类别字段。实际用 Tab 分隔，导入时请选择制表符。 |
| `species_names.csv` | 学名与中文名对照表，含物种键、匹配层级和来源。 |

用这两份表格挑选要在网页展示的物种。交回清单时，请保留物种键（`speciesKey` 或 `species_key`）和学名，并注明保留或排除及理由。
