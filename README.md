# MUSE-garage

MUSE が作った業務改善の道具（ストック製品）を置く場所です。
ここに置いた製品は、あとで agent-type-a（rahiseko-alt/Agent-Tailor）の `stock/` に取り込みます。

| 置き場所 | 中身 |
| --- | --- |
| `stock/<製品名>/` | 製品1つ。README.md・操作フロー.md・evidence/・check.sh を必ず入れる |
| `templates/` | 新しい製品のひな形。`sh templates/new-stock.sh <製品名> <表示名>` で始める |
| `tests/stock.test.sh` | すべての製品の検査。`sh tests/stock.test.sh` |
| `tools/check-extra.sh` | プラグインの形の製品の追加の検査 |
| `.claude-plugin/marketplace.json` | プラグインの形の製品の目録 |

作り方の決まりは `AGENTS.md` にあります。`templates/`・`tests/`・`tools/` は agent-type-a の写しです。
