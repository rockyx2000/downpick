# 0004. ジャンルは11系統88個。編集部が決め、親子関係と音の5軸を持たせる

- 状態: 採用
- 日付: 2026-12-24
- 分類: プロダクト

## 背景

[0002](0002-metal-only-by-structure.md) で、投稿は必ずメタルのどこかに属すると決めた。すると「何をメタルと認めるか」の
一覧そのものが、このSNSの憲法になる。クラシックも新興ジャンルも入れるが、増やしすぎると選べず、
絞りすぎると「自分の音がない」になる。

## 検討した選択肢

1. 利用者が自由にジャンルを作れる: 表記ゆれと内輪ネタが増え続け、フィードや系統図の軸に使えない
2. 外部の音楽データベースのジャンル一覧を取り込む: 数は揃うが、親子関係や説明がまちまちで、境目の判断も相手任せになる
3. 編集部が決めた一覧をコードで持つ: 責任は重いが、説明、親子、音の特徴まで揃えられる

## 決定

3を採る。`src/domain/genre-data.ts` を正とし、DBの `genres` は `npm run setup` のたびにそこへ合わせる。

| 系統   | 数  | ジャンル(古い順)                                                                                                                                                                                                                                          |
| ------ | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Doom   | 8   | Doom Metal、Epic Doom Metal、Sludge Metal、Death-Doom、Gothic Metal、Stoner Metal、Drone Metal、Funeral Doom                                                                                                                                              |
| Post   | 4   | Post-Metal、Doomgaze、Blackgaze、Post-Black Metal                                                                                                                                                                                                         |
| Alt    | 10  | Funk Metal、Alternative Metal、Industrial Metal、Visual Kei Metal、Rap Metal、Nu Metal、Neue Deutsche Härte、Cyber Metal、Kawaii Metal、Trap Metal                                                                                                        |
| Prog   | 4   | Progressive Metal、Avant-Garde Metal、Djent、Thall                                                                                                                                                                                                        |
| Heavy  | 6   | Heavy Metal、NWOBHM、Japanese Metal、Epic Heavy Metal、Glam Metal、NWOTHM                                                                                                                                                                                 |
| Core   | 11  | Metalcore、Mathcore、Melodic Metalcore、Deathcore、Progressive Metalcore、Electronicore、Symphonic Deathcore、Technical Deathcore、Nu Metalcore、Downtempo Deathcore、Blackened Deathcore                                                                 |
| Power  | 9   | US Power Metal、Neoclassical Metal、Power Metal、Pirate Metal、Folk Metal、Viking Metal、Oriental Metal、Symphonic Metal、Mongolian Folk Metal                                                                                                            |
| Thrash | 8   | Speed Metal、Thrash Metal、Teutonic Thrash、Crossover Thrash、Technical Thrash、Groove Metal、Blackened Thrash、New Wave of Thrash                                                                                                                        |
| Death  | 13  | Death Metal、Swedish Death Metal、Technical Death Metal、Brutal Death Metal、Death 'n' Roll、Melodic Death Metal、Blackened Death Metal、Slam、Progressive Death Metal、Dissonant Death Metal、Symphonic Death Metal、Cavernous Death Metal、OSDM Revival |
| Black  | 11  | First Wave of Black Metal、War Metal、Black Metal、Melodic Black Metal、Raw Black Metal、Symphonic Black Metal、Pagan Black Metal、Atmospheric Black Metal、Depressive Black Metal、Black 'n' Roll、Blackened Crust                                       |
| Grind  | 4   | Grindcore、Goregrind、Deathgrind、Cybergrind                                                                                                                                                                                                              |

### 収録の基準

- 複数のバンドにまたがる様式になっている
- 隣のジャンルとの違いを、音で説明できる
- その呼び名が、当事者や音楽媒体で実際に使われていることを確かめられる

### 持たせる情報

- 1つのジャンルは1つの系統に属する。親は複数持てる(46件が2つ以上)。源流は Heavy Metal の1つだけ
- 年は「様式として認知され始めた頃」の目安。子が親より古くなることはない
- 音は速さ、重さ、旋律、技巧、空間の5軸、0〜10。**測定値ではなく編集部の見立て**で、
  フィードの「近い音」([0006](0006-feed-eq-and-ranking.md))、音の近さ([0028](0028-profile.md))、書体([0018](0018-typefaces.md)) が使う
- 系統は「遅い → 速い」の順に固定し、EQ、系統図、色の割り当てのすべてで同じ順を使う
- 議論のあるもの(Thall、Trap Metal)は、載せたうえで「議論がある」と解説に書く

### 載せなかったもの

| 名前                | 理由                                                                                |
| ------------------- | ----------------------------------------------------------------------------------- |
| Argent Metal        | 特定のゲーム音楽を指す呼び名で、様式としては Industrial Metal と Djent で説明できる |
| Octanecore          | 使われ方を確かめられる出典が見つからなかった                                        |
| Dungeon Synth       | ブラックメタルの周辺から生まれたが、音楽としてはメタルではない                      |
| 嬢メタル            | 歌い手の性別による分類で、音の様式ではない                                          |
| Slamming Deathcore  | Slam と Deathcore で足りる                                                          |
| Caveman Death Metal | 独立させず、OSDM Revival の解説の中で触れる                                         |

代表例の欄には、Burzum、As I Lay Dying、XXXTentacion を挙げていない。入口として薦めないという編集上の判断で、
音楽史上の位置を否定するものではない。

## 影響

- ジャンルを足すにはコードの変更が要る。重複、親の欠落、年の逆転は `tests/domain/genres.test.ts` が止める
- 消すときは、そのジャンルの投稿をどこへ移すかをSQLで明示する。移さずに消すと `npm run setup` が止まる
- 親子、年、5軸に異論が出るのは前提。直すときは根拠をADRかコミットに残す
- 利用者がジャンルの追加を提案する窓口は、まだない([0024](0024-out-of-scope.md))

## 出典

新興ジャンルの呼び名と範囲を確かめるために見たもの。

- Thall: <https://www.guitarworld.com/features/what-is-thall-explainer> 、<https://en.wikipedia.org/wiki/Vildhjarta>
- Argent Metal: <https://kotaku.com/doom-the-dark-ages-argent-metal-behemoth-dimmu-borgir-1851783167> 、<https://www.pcgamer.com/doom-composer-mick-gordon-one-of-the-pre-conditions-of-the-project-was-no-metal/>
- Caveman Death Metal: <https://exclaim.ca/music/article/sanguisugabogg_tortured_whole_album_review> 、<https://kerrang.com/200-stab-wounds-interview-manic-manual-procedures-steve-buhl-death-metal>
- Nu Metalcore: <https://en.wikipedia.org/wiki/Nu_metalcore>
- Downtempo Deathcore: <https://www.melodigging.com/genre/downtempo-deathcore> (これ1件だけで、裏づけは弱い)
- Dissonant Death Metal: <https://daily.bandcamp.com/lists/dissonant-death-metal-list> 、<https://www.heavyblogisheavy.com/2023/09/22/the-rise-and-rise-of-dissodeath/>
- 2025〜26年の動向: <https://thequietus.com/tq-charts/columns-of-the-year/best-heavy-metal-albums-2026-review/> 、<https://soundplate.com/the-nu-metal-resurgence-why-gen-z-is-obsessed-with-nu-metal-in-2026/>
