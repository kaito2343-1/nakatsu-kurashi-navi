# 中津くらしナビ

大分県中津市の生活情報・観光・お店を検索できる [公開サイト](https://kaito2343-1.github.io/nakatsu-kurashi-navi/)。GitHub Pages で静的ファイルを配信し、Supabase の公開可能な店舗情報を追加で読み込む。掲載件数は営業確認済み件数と異なる。営業表示は日本時間での目安。臨時休業や年末年始は各公式窓口を優先する。

## ローカルで確認

リポジトリ直下から実行する。ビルドと静的検査には Python 3.11 と Node.js、ブラウザ試験には Python 版 Playwright を使用する。ビルドは登録した JavaScript を実行するため、外部から受け取った変更は事前に確認する。

```sh
python -B frame.py
python -B build_catalog.py
python -B tests/audit.py
python -m http.server 8000 --bind 127.0.0.1
```

http://127.0.0.1:8000/ で確認する。開発端末からも外部の公開情報を参照する場合がある。実アカウントで試験データを作らない。公開ファイルに秘密鍵・サービスロール・個人の連絡先を入れない。

## 更新手順

- 共通ヘッダーと下部ナビは frame.py で主要7ページへ反映する。ホームの主要ファイルは index.html、town.css、journal.css、town.js、journal.js。日付付きの予定は主催者のページと照合し、日時、終了条件、リンクを登録する。市の新着情報は既存の update_city.py と GitHub Actions が city-news.json に反映する。
- 店舗の入力元と適用順は build_catalog.py の SOURCES を参照。ID は再利用しない。公式の個別ページ、照合した項目、確認日を記録し、店名・IDの両方を照合する。未確認項目は空欄または確認中とし、地図上の推測で緯度経度を付けない。統合したIDは data/local-reviews.js で旧リンクと保存情報を引き継ぐ。写真の出典、加工、利用条件は PHOTO-CREDITS.md と photo-catalog.js に記録する。
- カタログ生成で catalog.js、catalog-runtime.js、listings.bin、catalog-names.json、店舗ページと一覧、地域ガイド、sitemap.xml を同期する。生成元は build_catalog.py、build_places.py、build_guides.py。個別ページを手作業で直さない。古い試作HTMLは検索対象外でホームへ案内する。
- app-shell.js の読み込み順、HTMLと service-worker.js の資産URLの版を合わせ、変更した資産はURLを更新する。公開時にはキャッシュ名も上げる。検索語、位置、管理画面、外部APIの応答をオフライン保存しない。地図は外部リンク。現在地はボタン押下後にのみ取得し、距離の計算に使用する。
- 店舗管理と認可は ACCOUNT-DESIGN.md と稼働中の RLS、権限設定を照合する。SQLファイルを本番へ一括再適用しない。管理画面を非表示にするだけではアクセス制御にならない。GA4 は同意後のみ。個人情報や検索語を送信しない。

## 公開前の試験

```sh
python -m pip install playwright
python -m playwright install chromium firefox webkit
python -B tests/audit.py
for t in slow_updates release public_site operations details journal articles analytics directory compact navigation city_news concurrency; do
  python -B "tests/$t.py" || exit 1
done
for engine in firefox webkit; do
  for t in slow_updates release public_site details journal navigation operations articles; do
    ENGINE=$engine python -B "tests/$t.py" || exit 1
  done
done
```

tests/audit.py --csv で全件の点検表を標準出力に書き出せる。自動試験はリンク先の事実確認、店舗本人による認証、実端末での読みやすさを保証しない。差分と再ビルドの一致を確認し、公開後は Pages の対象コミット、主要画面、旧URL、検索、同意前の通信、キャッシュ更新を再確認する。

## 復旧

公開前のコミットを記録する。問題時は後続の更新を確認し、該当の変更だけを git revert で戻して再試験後に通常の push で公開する。キャッシュが残る場合は新たな版で配信し直す。履歴の強制上書きは行わない。Git からは Supabase のデータを復元できない。DB 変更の前に別途、アクセス制限したバックアップの取得、隔離環境での復元と件数・権限確認を実施する。
