'use strict';

/* =====================================================================
   내 정보: 여기만 고치면 페이지에 바로 반영됩니다.
   ===================================================================== */
const ME = {
  id: 'PYO',                       // 수배서에 적힌 이름
  name: '편도영',
  nickname: '키위',
  birthday: '1999년 11월 27일',
  mbti: 'ENFP (가끔 INFP)',
  email: 'dy991127@naver.com',
  motto: ['당연한', '건', '없다'],  // 신념: 비석에 한 조각씩 새겨집니다
  interests: [{ name: '방탈출', text: '' }],
  hobbies: [{ name: '방탈출', text: '', icon: 'key' }]
};

/* 퀘스트: kill = 버블링 처치, drop = 버블링이 떨어뜨리는 물건, find = 마을에 숨은 물건 */
const QUESTS = {
  profile: { type: 'kill', need: 3, item: '버블링 처치', title: '수배범을 찾아라', ask: '이 마을에 숨어든 수배범 PYO를 쫓고 있네. 버블링이 날뛰어서 쫓을 틈이 없다네. 3마리만 잡아 주면 수배범의 정보를 넘기지.', done: '솜씨가 제법이군! 약속대로 수배범 PYO의 정보를 보여 주지.' },
  food: { type: 'drop', need: 3, item: '초밥 재료', title: '초밥 재료 되찾기', ask: '버블링들이 초밥 재료를 삼켜 버렸어요! 버블링을 잡아 연어, 참치, 새우를 되찾아 주세요.', done: '재료가 다 모였네요! PYO가 좋아하는 초밥을 바로 쥐어 드릴게요.' },
  idol: { type: 'find', need: 3, item: '레코드판', title: '사라진 레코드판', ask: '엔믹스 레코드판 3장을 잃어버렸어! 길가랑 높은 발판 위에 떨어져 있을 거야. 찾아 줄래?', done: '전부 찾았구나! 이제 PYO가 좋아하는 엔믹스 노래를 들려줄게.' },
  belief: { type: 'find', need: 3, item: '글자 조각', title: '부서진 비석', ask: '비석의 글씨가 떨어져 나갔다. 마을에 흩어진 글자 조각 3개를 찾으면 PYO의 신념을 읽을 수 있다.', done: '글자 조각이 제자리를 찾아 빛나기 시작한다.' },
  band: { type: 'kill', need: 4, item: '버블링 처치', title: '공연을 지켜라', ask: '버블링이 몰려와서 공연을 할 수가 없어요. 4마리만 쫓아내 주면 루시 노래를 연주할게요!', done: '이제 조용해졌네요. PYO가 고른 루시 노래, 들어 보세요!' },
  skill: { type: 'drop', need: 3, item: '비급서 낱장', title: '흩어진 비급서', ask: '버블링이 비급서를 찢어 갔네. 낱장 3개를 되찾아 오면 PYO의 관심사를 알려 주지.', done: '오오, 비급서가 완성되었군. 자, 읽어 보게.' }
};

/* 30초 미리듣기: 어디서나 재생되는 MP3(Spotify 주소 또는 Deezer 곡 번호)를 먼저 쓰고, Apple Music은 예비로 쓴다.
   [제목, 앨범, Apple 음원, 자켓, MP3, 설명] */
/* 곡별로 먼저 쓸 음원과 시작 지점(초). 후렴이 아니면 숫자만 바꾸면 됩니다. */
const HIGHLIGHT = {
  'O.O': ['apple', 12], 'DICE': ['apple', 12], 'Love Me Like This': ['apple', 0], 'DASH': ['apple', 9], 'Blue Valentine': ['mp3', 0], 'Heavy Serenade': ['apple', 0],
  '낙화': ['mp3', 3], '이미 다 알고 있었지만': ['mp3', 8], '결국 아무것도 알 수 없었지만': ['mp3', 16], '아마 괜찮을 너에게': ['mp3', 12], '히어로': ['mp3', 16], '발아': ['mp3', 7]
};
const SPOTIFY_MP3 = 'https://p.scdn.co/mp3-preview/';
const APPLE_AUDIO = 'https://audio-ssl.itunes.apple.com/itunes-assets/';
const APPLE_IMAGE = 'https://is1-ssl.mzstatic.com/image/thumb/';
const NMIXX = [
  ['O.O', '2022 · AD MARE', 'AudioPreview211/v4/7c/9b/0b/7c9b0b47-6fe5-864a-c482-50e01b06c604/mzaf_16795463456215461962.plus.aac.p.m4a', 'Music116/v4/c9/84/6e/c9846ea7-c780-70da-e98b-d051615be37f/738676858525.jpg', '4a650764e97463e010b7b5e45da53157edf2a7b3.mp3', '엔믹스의 시작을 알린 데뷔곡이에요.'],
  ['DICE', '2022 · ENTWURF', 'AudioPreview211/v4/a3/27/02/a3270250-c8c0-0619-2f58-b9cc78160a68/mzaf_158087934272308642.plus.aac.p.m4a', 'Music126/v4/6f/db/b4/6fdbb4af-0729-bd45-befe-9a67e7596311/738676860016.jpg', 'b65d25cd5b9a0b29d79761e53316b017488bfe20.mp3', '두 번째 싱글 앨범 ENTWURF의 타이틀곡이에요.'],
  ['Love Me Like This', '2023 · expérgo', 'AudioPreview221/v4/2c/93/71/2c93718b-3a3d-ba14-a610-261f1fdb1e20/mzaf_15356378892966252460.plus.aac.p.m4a', 'Music116/v4/71/6a/00/716a004b-30cb-c898-0165-abb34759b9b8/738676860504.jpg', 'a99144702082c991ed43279c9f43ca4ad7bafba3.mp3', '첫 번째 미니 앨범 expérgo의 타이틀곡이에요.'],
  ['DASH', '2024 · Fe3O4: BREAK', 'AudioPreview211/v4/94/8f/15/948f15ca-29bf-5632-61d2-a15413a81213/mzaf_5420449559043797713.plus.aac.p.m4a', 'Music126/v4/58/67/42/58674202-0971-b51e-df73-b5695cfadd6e/8809928950259_Cover.jpg', '76c66b6382423e2fb4c5c4f911713fdfe2c017da.mp3', 'Fe3O4 시리즈의 문을 연 앨범의 타이틀곡이에요.'],
  ['Blue Valentine', '2025 · Blue Valentine', 'AudioPreview211/v4/1f/59/35/1f59352b-302e-2631-6959-5a9b44251e4e/mzaf_17173132131021232743.plus.aac.p.m4a', 'Music221/v4/a7/5d/54/a75d54db-b997-d410-b6dd-25f7e766392a/8809928955148_Cover.jpg', '75c9de59bdc584b6cdca44d0d916e2f6f8ea2fcb.mp3', '첫 번째 정규 앨범의 타이틀곡이에요.'],
  ['Heavy Serenade', '2026 · Heavy Serenade', 'AudioPreview221/v4/06/56/9a/06569a82-fced-ad65-039c-ebc578a8b826/mzaf_12828197655391223632.plus.aac.p.m4a', 'Music211/v4/d4/4b/ad/d44bad0b-9d7b-f68c-f6d7-3eca7036036d/8809928958262_Cover.jpg', '921ab8bd593656272d72da581e68d8be5a18d958.mp3', '앨범과 이름이 같은 타이틀곡이에요.']
];
const LUCY = [
  ['낙화', '2024 · FROM.', 'AudioPreview211/v4/7f/fc/f7/7ffcf718-95a3-d6d3-83e4-70c591e0a0dc/mzaf_1499136766486724316.plus.aac.p.m4a', 'Music211/v4/bb/bf/32/bbbf3269-45da-dad6-feb9-f9f60846ee94/191953381329.jpg', 2933587211],
  ['이미 다 알고 있었지만', '2022 · Childhood', 'AudioPreview221/v4/12/c3/96/12c396c9-7175-f351-4b3b-909116dbb8db/mzaf_17709926945410916352.plus.aac.p.m4a', 'Music211/v4/09/db/e9/09dbe952-dad1-5d0f-1ae8-e8368fdd52ed/8804775269509.jpg', 3159473541],
  ['결국 아무것도 알 수 없었지만', '2021 · BLUE', 'AudioPreview211/v4/b5/3f/0f/b53f0f6c-f362-1b91-80cd-ba875f11a8e4/mzaf_156731115567287673.plus.aac.p.m4a', 'Music221/v4/c8/3e/2b/c83e2b57-dc2b-24f2-209d-b10c628a7ce3/8804775223884.jpg', 3160011021],
  ['아마 괜찮을 너에게', '2026 · 다시!', 'AudioPreview211/v4/91/c8/70/91c8706f-d24d-c876-75e1-6858617acbff/mzaf_14249450081778991159.plus.aac.p.m4a', 'Music221/v4/7b/b9/8a/7bb98a9f-4eca-5538-465a-556342fde276/191953595610.jpg', 4404259721],
  ['히어로', '2021 · INSIDE', 'AudioPreview211/v4/5c/26/f3/5c26f381-4717-3a2d-a39b-7add0d4bd3c6/mzaf_16372786477497436856.plus.aac.p.m4a', 'Music211/v4/f4/8d/2f/f48d2f50-2079-8260-2953-2a3b66bc4d87/8804775157707.jpg', 3159995661],
  ['발아', '2026 · Childish', 'AudioPreview211/v4/de/a3/6f/dea36fa0-5feb-d0d5-d868-e6d4ea16cd78/mzaf_12499156515004792025.plus.aac.p.m4a', 'Music221/v4/48/4c/9e/484c9ea2-7847-508c-a90c-07dd018200c3/191953539218.jpg', 3986529111]
];

/* 벽에 붙이는 방탈출 포스터: images/posters/번호.jpg */
const HORROR = ['36', '39', '43', '49', '44', '47', '31', '34', '37', '33', '35', '41', '38', '03', '02', '05', '01', '28', '26', '24'];
const OTHERS = ['51', '40', '04', '14', '25', '27', '29', '30', '32', '42', '45', '46', '48', '50', '06', '07', '08', '09', '10', '11', '12', '13', '15', '16', '17', '18', '19', '20', '21', '22', '23'];
