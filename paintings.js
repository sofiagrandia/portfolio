// Flat poster versions of "Walk on the Beach" (Sorolla, 1909) and "The Kiss" (Hayez, 1859)
const poster = (height, shapes) => "data:image/svg+xml," + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="${height * 2}" viewBox="0 0 400 ${height}"><g stroke="#1c1e2c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${shapes}</g></svg>`);

const PAINTINGS = {
  sorolla: poster(405, `
    <path fill="#3f72b5" stroke="none" d="M0 0H400V405H0Z"/>
    <path fill="#8fc0d8" stroke="none" d="M0 52Q60 34 130 54T270 50T400 44V92Q330 108 250 92T90 100T0 96Z"/>
    <path fill="#e8f1ea" stroke="none" d="M0 138Q50 122 110 138T230 134Q200 150 140 148T0 156ZM250 186Q310 170 400 180V194Q320 188 250 196ZM0 214Q40 204 90 214Q50 224 0 226Z"/>
    <path fill="#d9a45c" d="M-5 292Q90 258 190 280T405 232V410H-5Z"/>
    <path fill="#b98048" stroke="none" d="M92 372Q150 344 240 352Q200 376 92 372ZM262 376Q320 352 396 358Q350 388 262 376Z"/>

    <path fill="#f7f1e1" d="M112 140Q138 128 160 142L170 196Q196 262 218 346Q180 368 148 350Q112 372 62 352Q96 280 112 200Z"/>
    <path fill="#cfd8dc" stroke="none" d="M140 200Q150 280 186 354Q164 358 148 350Q140 280 132 214ZM112 230Q104 300 74 350L96 358Q112 300 118 240Z"/>
    <path fill="#f7f1e1" d="M110 148Q84 176 92 212L104 208Q102 184 122 166Z"/>
    <path fill="#fbf6ea" d="M100 204Q44 220 14 274Q52 262 62 278Q76 236 112 216Z"/>
    <circle fill="#eab894" cx="137" cy="120" r="17"/>
    <path fill="#6b3f2a" d="M122 120Q116 100 138 101Q158 102 154 122Q146 108 122 120Z"/>
    <path fill="#f1d9a0" d="M98 112Q134 82 182 100Q180 112 162 108Q136 96 98 112Z"/>
    <path fill="#f7f1e1" d="M150 92Q190 76 196 118Q172 110 150 116Z"/>

    <path fill="#fbf6ea" d="M262 104Q284 94 302 106L306 168Q326 256 352 340Q316 356 290 338Q260 352 226 334Q254 258 260 168Z"/>
    <path fill="#cfd8dc" stroke="none" d="M288 170Q296 260 326 344L290 338Q286 250 278 180Z"/>
    <path fill="#c4553a" stroke="none" d="M262 162Q282 172 305 162L306 170Q282 180 261 170Z"/>
    <path fill="#fbf6ea" d="M298 112Q330 130 316 172L304 168Q314 140 294 128Z"/>
    <circle fill="#eab894" cx="282" cy="84" r="16"/>
    <path fill="#3a2a22" d="M266 82Q268 62 290 66Q304 72 298 92Q290 74 266 82Z"/>
    <path fill="#f1d9a0" d="M248 76Q272 48 318 66Q312 78 296 74Q272 62 248 76Z"/>
    <path fill="#e2a83a" d="M288 172Q318 166 326 192Q312 208 292 196Q302 190 288 172Z"/>
  `),
  kiss: poster(500, `
    <path fill="#c99b5f" stroke="none" d="M0 0H400V500H0Z"/>
    <path fill="#6b4632" d="M-5 -5H128V430L-5 470Z"/>
    <path fill="#8a5c3c" d="M34 -5H98V380Q66 392 34 396Z"/>
    <path fill="#e3bf82" d="M128 -5H405V30Q330 12 250 30T128 24Z"/>
    <path fill="none" stroke="#9a7043" d="M128 112H214M300 92H405M330 192H405M128 252H176M300 280H405M286 92V30M360 192V92"/>
    <path fill="#a9764a" d="M262 405H318V362H362V320H405V505H262Z"/>
    <path fill="#8a5c3c" d="M-5 470L128 430H262V405H405V505H-5Z"/>

    <path fill="#8fb8d0" d="M214 196Q246 182 262 206Q268 262 250 278Q280 368 320 464Q260 484 188 468Q184 380 214 282Q202 238 214 196Z"/>
    <path fill="#5f8fae" stroke="none" d="M234 284Q238 380 268 472L232 474Q214 390 222 290ZM254 300Q282 390 318 462L298 468Q262 382 248 292Z"/>
    <path fill="#d6e6ea" stroke="none" d="M210 300Q196 380 198 462L212 466Q208 380 220 300Z"/>
    <path fill="#f7f1e1" d="M222 196Q246 186 262 206L256 232Q234 216 218 226Z"/>

    <path fill="#7a3f2c" d="M150 112Q198 108 216 160Q228 230 202 292L206 356L170 368L146 330Q112 270 126 188Z"/>
    <path fill="#5a2c22" stroke="none" d="M150 160Q138 250 176 362L148 330Q120 266 132 190Z"/>
    <path fill="#c4392c" d="M168 340L206 346L212 452L234 470H194L180 390Z"/>
    <path fill="#2f4a48" d="M150 350L176 360L150 458L160 472H122L132 458Z"/>

    <path fill="#eab894" d="M184 108Q212 98 222 124Q224 148 206 152Q188 146 184 108Z"/>
    <path fill="#eab894" d="M206 130Q232 120 242 146Q240 170 222 170Q206 156 206 130Z"/>
    <path fill="#4a2a1c" d="M208 138Q220 108 248 128Q268 150 258 196Q238 190 240 158Q232 138 208 138Z"/>
    <path fill="#2f4a48" d="M146 106Q164 68 206 80Q222 92 220 108Q188 96 146 106Z"/>
    <path fill="#c4392c" stroke="none" d="M164 88Q188 76 214 90L212 97Q188 84 162 96Z"/>
    <path fill="#eab894" d="M200 146Q214 144 220 158L206 166Z"/>
    <path fill="#f7f1e1" d="M262 210Q266 154 216 150L212 166Q246 172 244 214Z"/>
  `)
};
