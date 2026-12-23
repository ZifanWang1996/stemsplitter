The checked-in `public/runtime/htdemucs/demucs.{js,wasm}` pair is built from
https://github.com/sevagh/demucs.cpp at 4edae497a114de1ccb17ac9b4a2b8fc0144714d7
with its pinned `vendor/eigen` submodule and Emscripten 3.1.64. From that checkout,
apply `patch -p1 < /path/to/covered-tail.patch`, then run:

```sh
em++ -std=c++17 -O3 -flto -ffast-math -DNDEBUG -msimd128 -msse4.2 -DEIGEN_NO_DEBUG \
  -Ivendor/eigen -Isrc src/*.cpp src_wasm/demucs.cpp -sMODULARIZE=1 \
  -sEXPORT_NAME=libdemucs -sALLOW_MEMORY_GROWTH=1 -sSTACK_SIZE=5242880 \
  -sINITIAL_MEMORY=268435456 -sMAXIMUM_MEMORY=4GB -sENVIRONMENT=worker \
  -sEXPORTED_FUNCTIONS='["_malloc","_free","_modelInit","_modelDemixSegment"]' -o demucs.js
```

The first window covers a full segment. Only the frames *after* that segment
require additional strides. This avoids a padded tail inference when the last
real frame has already contributed to the output. Kept windows use upstream's
weights and overlap normalization. No change to weights, input rate or source mapping.

## Replaying the short-recording diagnosis

In two fresh signed-out Chromium sessions at 1440×900, open `/` on the built site. In the first, load the credited six-second example. In the second, use the file picker to select [Spleeter's audio_example.mp3](https://raw.githubusercontent.com/deezer/spleeter/master/audio_example.mp3) (excerpt from [*Slow Motion Dream*](https://dig.ccmixter.org/files/stevieb357/34740), Steven M Bryant, CC BY 3.0; input SHA-256 `4b431d535d235bd81b62f816f08c3f1afb6679d2706d84b3b75903b7df909507`). For the retry case, abort only the first `weights.json` request: the page should exit processing and offer Retry separation without needing the picker again. Start separation; leave the release check and its time limit unchanged.

For each result choose Vocals, play until the playhead advances, pause, switch to Instrumental, and check that the button still says Play and the playhead stays still. Play and pause Instrumental. Download both WAVs from their own links; reopen the downloaded bytes in an audio decoder. In this run the two example downloads each decoded to 6.000 s (left-channel RMS 0.112 and 0.109); both picker downloads decoded to 10.881 s (0.117 and 0.215). The files in each pair had different SHA-256 hashes. These are checks of browser playback and file integrity, not a human listening assessment or a full-song benchmark.

Seconds from pressing Separate, measured on the same six-second example with cold browser contexts (not a controlled network-speed comparison):

| Run | Model initialized | Inference entered | Inference returned | Main thread received done | Audio canplay |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original | 17.955 | 17.984 | 68.098 | 68.189 | 68.413 |
| Revised loader | 0.815 | 0.828 | 57.866 | 57.959 | 58.194 |

To profile, timestamp `_modelInit` return and `_modelDemixSegment` entry/return in the dedicated worker, the `done` message at the receiving worker listener, and the media element's `canplay` event. Measure from the submit event with a clock shared across contexts. On this machine one real inference window alone exceeded the eight-second acceptance window in both runs. The short clips eventually completed; the launch check did not pass.

## 经营建议：免费本机分离，订阅只用于将来的云处理

现在不接广告，也不开通订阅。本机分离没有逐首云推理账单；排练者真正需要的是拿走伴奏。项目的竞品调查（`.shipsite/plan/strategy.md` 的 ev_024、ev_052；[StemSplit](https://stemsplit.io/)、[LALAL.AI 套餐](https://www.lalal.ai/pricing/)）记录了注册和下载限制。它支持把**免登录下载**留在免费档，但不能证明访客愿意付费。

若经常排练的人愿意为节省设备等待时间付费，按月订阅、限定云处理分钟数能把经常性收入与云成本对应起来。相反，展示广告需要足够的有效展示量；等待一次很久不等于产生多次有效展示，音频或遮挡式广告还会打断试听。**尚未验证**：复用频率、转付费率、每分钟云成本、广告填充率及千次展示净收入。先用自愿访谈验证重复需求；再比较「付费人数 × 净订阅收入 − 实际分钟数 × 每分钟成本」与「有效展示量 / 1000 × 净千次展示收入」。若复用或毛利不成立，维持免费而不是直接加广告。此建议不变更 pricing.md 中的价格、分钟数或 Coming soon 状态。
