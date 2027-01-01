# 위스키 정보 모음 (liquorshop_link)

위스키 관련 정보를 탭으로 나눠 보는 정적 웹페이지. GitHub Pages로 배포하며 휴대폰/PC 모두에서 볼 수 있다.
이 문서는 다른 대화창(새 세션)에서 작업을 이어받아도 막히지 않도록, 지금까지의 구조와 운영 방식을 전부 정리해 둔 것이다.

- 배포 주소: https://readytoshoot1.github.io/Taiwan-liquorshop-QR-link/
- 저장소: https://github.com/Readytoshoot1/Taiwan-liquorshop-QR-link (public)
- GitHub 계정: Readytoshoot1. 이 PC의 Git Credential Manager에 인증정보가 캐시되어 있어 `git push` 시 별도 토큰 입력이 필요 없다.
- 방문자 분석: GoatCounter (`index.html`에 스크립트 삽입) → https://abc12341.goatcounter.com 에서 확인

## 페이지 구성

상단 탭 6개로 나뉘어 있다.

1. **주류상점 QR** — 대만/일본 등 주류상점의 QR코드 이미지를 지역별로 모아 보여준다. 카드를 누르면 확대되고, QR 안의 링크(LINE, Instagram, 지도, 유튜브 리뷰 등)를 바로 열 수 있다. 가게 이름/지역/비고 검색(예: 카드, 분할)과 지역 탭 필터를 지원한다. 맨 위에는 구글맵 공유 목록(대만 리커샵 전체 지도) 버튼이 있다 (`index.html`의 `.map-all`). 이 목록은 구글맵에서 사용자가 직접 관리하므로, 매장을 추가하면 목록에도 있는지 확인한다. 검색창 아래에 최근 검색어(최대 8개)가 뜨며 브라우저(`localStorage`)에만 저장된다. 여행 정보 검색도 같다.
2. **여행 정보** — `travel_places.json`의 해외 호텔·음식점 장소를 보여준다. 분류 탭, 검색, 최신순/오래된순/이름순 정렬, "검토 필요만" 필터를 지원한다. (국내 정보와 관광지는 사용자 요청으로 제외했다.)
3. **유니온페이 할인** — 유니온페이 할인 정보 페이지를 탭 안에 iframe으로 불러온다. 페이지가 안 보이면 "새 창에서 열기" 버튼을 사용한다.
4. **세금 계산기** (`tax-calculator.js`) — 해외(USD/GBP/EUR/JPY)에서 위스키를 구매해 DHL로 대만·일본·한국에 보낼 때 드는 세금 + DHL 수수료를 계산한다. 위스키를 여러 병 담으면 국가별 세금·간이통관/정식통관 구분·통관 경고(5L/10L 한도 등)를 자동으로 보여준다. 환율은 `open.er-api.com`에서 자동으로 불러오고, 필요하면 직접 수정할 수 있다. 입력값은 `localStorage`에 저장된다.
5. **위스키 가격표** (`whisky/index.html` + `whisky/data.json`) — 대만 주류상점 22곳, 위스키 5,997병의 가격·WhiskyBase(WB) 점수 등을 조회하는 별도 서브 페이지를 iframe으로 띄운다. `data.json`이 8MB대로 커서 로딩이 느릴 수 있다. 이 탭의 생성 스크립트/파이프라인은 이 저장소에 없고(다른 작업에서 만들어진 결과물을 그대로 올린 것), 내부 구조를 깊이 알아야 하면 `whisky/index.html`을 직접 열어서 확인해야 한다. `Whisky_compact/whisky_compact_20261104.xlsx`는 아마 그 원본 엑셀로 보이는 로컬 파일이며, git에는 올리지 않았고 사이트에서 쓰지도 않는다.
6. **위스키 정보** (`whiskey.js`, 데이터는 `whiskey_information/*.json`) — 관심 위스키 시리즈의 배치별 정보와 히스토리를 카드/표로 보여준다 (기본 화면은 표). 정렬(배치 순서·최신순·도수순·PPM순·평점순·10년급 랭킹순, 데이터가 없는 항목은 자동으로 숨김), 캐스크 비율 막대, 확인 필요 항목 표시를 지원한다. 시리즈가 2개 이상이면 위쪽에 시리즈 탭이 생긴다. 검색창은 모든 시리즈에서 찾아 시리즈 탭에 결과 수를 표시한다 (버번/bourbon처럼 한글·영문 표기는 `whiskey.js`의 `SYNONYMS`로 함께 찾는다).

## 매장 사진 갤러리

주류상점 카드와 확대 화면의 `🔒 매장사진(YYMM)` 버튼을 누르고 암호를 입력하면(같은 탭에서는 한 번만) 그 달에 찍은 사진 목록이 열리고, 한 장을 누르면 크게 보며 다시 누르면 원본 크기로 확대된다. `YYMM`은 촬영월(예: 2611 = 2026년 11월).
새 사진 반영 절차는 `CLAUDE.md`의 "정책 B"를 따른다 (`python build_shop_photos.py`).

사진은 암호화되어 올라간다. 암호 변경 방법과 한계는 `CLAUDE.md`의 "정책 C" 참고.

- `Shop_photos/`: 원본 zip/폴더 (git 제외)
- `photo_password.txt`, `photo_keys.json`: 암호와 파일 열쇠 (git 제외, 이 PC에만 있음)
- `build_shop_photos.py`: 웹용 변환 + `photos.json` 생성
- `photos/<가게이름>/<YYMM>/`, `photos.json`: 변환 결과 (자동 생성)
- `photo_exclude.json`: 올리지 않을 사진 목록
- `gallery.js`: 갤러리 화면
- `CLAUDE.md`: 새 대화에서 따를 작업 정책

## 파일 구조

| 파일/폴더 | 설명 |
| --- | --- |
| `index.html` | 페이지 뼈대 (상단 탭 6개, 각 탭 영역, 확대 모달) |
| `style.css` | 전체 스타일 (밝은/어두운 테마 자동 전환) |
| `script.js` | 상단 탭 전환, QR 카드/검색/지역 필터, 확대 모달 |
| `travel.js` | 여행 정보 탭 (분류, 검색, 정렬, 필터) |
| `tax-calculator.js` | 세금 계산기 탭 로직 (환율/계산/렌더링) |
| `favicon.svg` | 브라우저 탭 아이콘 (위스키 병 모양) |
| `images/` | QR코드/간판 이미지 (`지역_가게이름.jpg` 형식) |
| `manifest.json` | QR 매장 목록 (자동 생성, **직접 수정하지 말 것**) |
| `link_overrides.json` | QR 링크·비고를 수동으로 지정하는 파일 |
| `generate_manifest.py` | `images/`를 읽어 QR 링크를 디코딩하고 `manifest.json`을 만드는 스크립트 |
| `travel_places.json` | 여행 장소 데이터 (여행 정보 탭의 원본) |
| `whisky/` | 위스키 가격표 탭 (`index.html` + `data.json`) |
| `whiskey_information/` | 위스키 정보 탭 데이터 (시리즈별 JSON + 자동 생성되는 `index.json`) |
| `whiskey.js`, `build_whiskey_index.py` | 위스키 정보 탭 화면 / JSON 목록(`index.json`) 생성 스크립트 |
| `Require.md` | 최초 프로젝트 요구사항 원본 (참고용, 사이트에는 안 쓰임) |
| `GoogleMap.txt`, `Linkshop_information.md` | 사용자가 매장 추가 요청 시 붙여넣는 원본 메모 (구글맵/유튜브 리뷰 링크 모음). git에는 올리지 않는 로컬 작업 파일 |
| `tax_calculator.md` | 세금 계산기 최초 설계 스펙 원본 (참고용) |
| `bottle_search.md` | 현재 비어 있음 — 다음에 만들 기능 메모용으로 보임 |

## 작업 요청 패턴 (중요)

이 프로젝트는 사용자가 "이미지/매장 추가했어 확인하고 업데이트해줘" 식으로 반복 요청하는 방식으로 운영된다. 매번 아래 순서를 따른다.

1. `git status --short`와 `images/` 폴더를 비교해 새로 추가/변경/삭제된 파일을 찾는다.
2. 새 이미지는 Read 도구로 직접 열어 QR코드인지 간판/명함 사진인지 확인한다.
3. QR이면 `python generate_manifest.py`로 자동 디코딩을 시도한다 (LINE/Instagram 등).
   - 한 이미지에 QR이 여러 개면 전부 추출된다 (`detectAndDecodeMulti` + CLAHE 보정 + pyzbar 보조).
   - **주의**: pyzbar는 특정 이미지에서 프로세스를 그대로 죽이는 크래시를 일으킨 적이 있다. 그래서 opencv로 먼저 시도하고, opencv가 하나라도 찾으면 pyzbar는 아예 호출하지 않는다.
4. QR이 없거나(간판/명함 사진) 추가 링크(구글맵, 유튜브 리뷰, 카카오톡, BAND 등)가 있으면 `link_overrides.json`에 수동으로 적는다. 여기 적은 값이 자동 디코딩보다 항상 우선한다.
5. 구글맵 단축링크(`maps.app.goo.gl/...`)는 `curl -A "Mozilla/5.0" <url>`로 302 응답만 확인하면 충분하다 (실제 리다이렉션 주소까지 열어볼 필요는 거의 없음).
6. 다시 `python generate_manifest.py` 실행 후, 디코딩 실패·링크 URL 중복(같은 LINE/지도 링크가 다른 매장명으로 중복 등록된 경우)을 파이썬 한 줄로 검사한다.
7. 중복이 의심되면 **먼저 사용자에게 확인**한다 (좌표나 매장명이 똑같아도 실제로는 다른 지점/다른 가게일 수 있음 — 과거에 "안적양주"와 "안적위양주"가 사실 같은 가게였던 적이 있고, "곱창국수"처럼 이름은 같아도 도시가 다른 별개 가게였던 적도 있었다).
8. 지역명이 이상하면 바로 고치지 말고 사용자에게 확인한다 (예: "주베이"를 오타로 오해해 틀렸던 적 있음 — 竹北/Zhubei라는 실제 대만 도시였다).
9. `git add` → `git commit` (한글 설명 + 아래 서명 포함) → `git push`.
10. push가 `remote: fatal error in commit_refs` 등으로 실패하면 GitHub 쪽 일시적 오류일 수 있으니 `git push`를 한 번 더 재시도한다.
11. 배포 반영은 `curl`로 `manifest.json`(또는 바뀐 파일)에 새 내용이 보일 때까지 백그라운드 polling 후 사용자에게 보고한다.

커밋 메시지 마지막의 `Co-Authored-By` 줄은 그 대화에서 Claude Code가 안내하는 최신 문구를 따른다.

## 주류상점 QR: 이미지 추가하는 법 (수동으로 할 경우)

1. `images/` 폴더에 `지역_가게이름.jpg` 형식으로 이미지를 넣는다.
   - 지역이 불명확하면 `불명_가게이름.jpg` 로 저장하고, 나중에 지역명만 바꿔도 된다.
2. (최초 1회) 필요 패키지를 설치한다.

   ```
   pip install opencv-python-headless pyzbar pillow numpy
   ```

3. 목록을 다시 생성한다. QR 안의 링크를 자동으로 읽어 `manifest.json`에 저장한다.

   ```
   python generate_manifest.py
   ```

   콘솔에 "디코딩 실패"가 나온 파일이 있으면 `link_overrides.json`에 직접 적는다.

   ```json
   {
     "images/지역_가게이름.jpg": {
       "links": [
         {"label": "LINE", "url": "https://..."}
       ]
     }
   }
   ```

   - 여기 적은 값이 자동 디코딩보다 우선 적용된다.
   - 한 이미지에 QR이 여러 개인데 일부만 쓰고 싶으면(예: 송금용 QR 제외) 필요한 것만 적으면 된다.
   - 카드와 확대 화면에 보이는 설명은 `Linkshop_information.md`의 `비고:` 줄에서 관리한다.
   - 같은 QR 링크가 파일명만 다르게 두 번 올라온 경우에는 기존 파일을 남기고 새 파일을 지운다 (사용자에게 먼저 확인).

4. GitHub에 반영한다.

   ```
   git add .
   git commit -m "이미지 추가"
   git push
   ```

5. 몇십 초 후 배포 주소에서 반영을 확인한다.

### 지역명 바꾸는 법

`images/` 안 파일명의 앞부분(지역명)을 바꾸고 `python generate_manifest.py`를 다시 실행한다. 지금까지 등장한 지역: 가오슝, 뉴타이베이, 신주시, 신베이, 주베이(竹北), 린커우, 타오위안, 타이베이, 타이중.

## 여행 정보: travel_places.json 편집하는 법

- 최상위 구조: `해외` 아래에 `호텔`, `음식점` 목록이 있고, `확인되지_않은_링크` 목록이 따로 있다.
- 항목 주요 필드
  - `name`: 장소 이름 (없으면 화면에 "장소명 미확인"으로 표시)
  - `subcategory`: 세부 분류 (예: 바, 파티룸)
  - `map_url`: 지도 링크 (Google Maps)
  - `chat_date`: 카카오톡 대화에서 공유된 날짜 (예: `2026.1.24`)
  - `shared_by`: 공유한 사람 (같은 곳을 여러 명이 공유했으면 콤마로 이어 적고, 날짜는 가장 오래된 것을 쓴다)
  - `needs_review`: `true`면 "검토 필요" 표시가 붙고 "검토 필요만" 필터에 걸린다
  - `note`: **비고 칸.** 필요한 정보를 자유롭게 적으면 카드에 표시된다.
- 확인되지_않은_링크: 장소명을 찾지 못했거나(구글 "저장 목록" 링크처럼 장소 특정이 안 되는 경우 포함) 접속이 안 되는 링크다. 화면에서는 "장소명 미확인"으로 보이며 항상 검토 필요로 취급한다.
- 구글맵 단축링크(`maps.app.goo.gl`)에서 장소명을 뽑아낼 때는 HEAD 요청의 `Location` 헤더(또는 리다이렉트 URL)에 들어있는 `/maps/place/<이름>,...` 혹은 `?q=<이름>` 부분을 그대로 쓴다. 네이버 지도 단축링크(`naver.me`)는 JS로만 렌더링돼서 이 방식으로 이름을 못 뽑는다 (시도하다 네이버 서버에 IP 레이트리밋 당한 적 있음 — 재시도하지 말 것. 네이버 쪽은 사용자가 별도로 요청할 때만, 요청 간격을 두고 조심스럽게 진행).
- 편집 후에는 JSON 형식이 깨지지 않게 주의하고, 이후 `git add`, `git commit`, `git push`로 반영한다.

## 세금 계산기 (tax-calculator.js)

- 구매 통화: USD/GBP/EUR/JPY 중 선택. 환율은 `open.er-api.com/v6/latest/USD` 기준(USD 대비 각 통화)으로 받아오고, 모든 환산은 이 표를 통해 교차 계산한다 (`tcCrossRate(from, to)`).
- 대만: 관세 0%, 담배·주류세(용량L×도수%×NT$2.5), 영업세 5%. CIF가 NT$50,000 넘으면 정식통관(G1), 총 용량 5L 넘으면 반입 불가 경고.
- 일본: 관세 0%, 주세(37도 기준 누진), 소비세 7.8% + 지방소비세 2.2%. 과세가격 = 상품가×60% (개인 사용, 배송비가 따로 적혀 있으면 제외). 세관 방식으로 절사한다(과세가격·소비세 과세표준 1,000엔 미만, 주세·소비세·지방소비세 각 100엔 미만). 과세가격 1만 엔 이하면 소비세 면제(주세는 부과), 20만 엔 넘으면 정식통관, 총 용량 10L 넘으면 경고. DHL 수수료는 비계약 고객 기준 2,200엔(세금 포함)과 납부세액 2% 중 큰 금액. 근거(2026-12 확인): 실제 DHL 청구서(영국 70cl×2병, 세금 8,300엔+수수료 2,200엔)와 계산 결과가 일치, [소액면세](https://www.customs.go.jp/tetsuzuki/c-answer/imtsukan/1006_jr.htm), [통신판매 과세가격](https://www.customs.go.jp/zeikan/seido/kanzeihyouka/hyokajirei/hyokajirei4600005.pdf), [세액 계산 예시·절사](https://www.customs.go.jp/kaigairyoko/zeigaku.htm). 대만·한국의 DHL 수수료(대만 NT$420, 한국 18,700원)는 아직 실제 청구서로 확인하지 못했다.
- 한국(비교용): 관세 20% + 주세 72% + 교육세(주세의 30%) + 부가세 10%, 전부 종가세로 누적 계산. 주류는 금액과 무관하게 항상 정식통관으로 표시.
- 한국 소액면세: 물품가격(국제배송비 제외) US$150 이하 + 1병 + 1L 이하면 관세·부가세 면제, 주세·교육세는 부과 (근거: [관세청 해외직구 예상세액 조회](https://www.customs.go.kr/kcs/ad/tax/BuyTaxCalculation.do), 2026-11 확인). 실제 통관은 관세청 고시환율을 쓰므로 150달러 근처는 결과가 다를 수 있다.
- 결과 카드 아래 "병별 총비용" 표: 보틀마다 상품가·배송비·세금·DHL 수수료·합계(원화)를 보여준다. 배송비와 DHL 수수료는 병수대로 균등 배분하고 세금은 병별로 계산한다 (일본은 절사 합계를 병별 계산액 비율로 배분). 원 단위 반올림 오차는 분배해서 모든 칸의 가로·세로 합이 정확히 맞고 총합은 카드의 최종 총비용과 같다.
- 할인쿠폰(%)은 상품가에만 적용하고 배송비에는 적용하지 않는다. 세금·면세 판단·최종 총비용 모두 할인 후 상품가 기준.
- DHL 수수료는 국가별 기본요금과 "대납 세금의 2%" 중 큰 값.
- 계산식은 사용자가 준 스펙(`tax_calculator.md`)을 바탕으로 하되 한국·일본의 소액면세와 일본 과세가격은 세관 안내에 맞게 보완한 것이며, 실제 세율·통관 기준은 수시로 바뀔 수 있으니 **법적 확정 자료가 아니라 참고용**이라는 점을 변경할 때도 유지할 것.

## 위스키 정보: whiskey_information/ 편집하는 법

시리즈 하나가 JSON 파일 하나다. 새 시리즈는 `whiskey_information/`에 JSON을 추가하고 `python build_whiskey_index.py`를 실행하면 탭에 나타난다 (`index.json`은 자동 생성, 직접 고치지 않는다). 기존 시리즈에 배치를 추가할 때는 `releases` 배열에 항목을 더하고 `last_updated`를 갱신한다.

- 구조는 여섯 가지를 지원한다. (6) `metadata` + `events[]` (대만 행사 일정 파일처럼 `status`(confirmed/tentative), `category`, `isWhiskyFocused`, `nameKo`, `nameLocal`, `startDate`, `endDate`, `dateDisplay`, `city`, `venue`, `description`, `officialUrl`, `note`. 파일에 적힌 순서대로 나오고, `endDate`가 지나면 화면에 자동으로 "종료"가 붙는다. `tips[{title,content}]`는 "방문 팁"으로 표시된다) (5) `series_info` + `releases[]` (스프링뱅크 셰리 우드 파일처럼 `maturation{bourbon_years,sherry_years,summary}`로 숙성 연수 막대를 그리는 형태. `series_info.concept`은 히스토리로, `series_info.images[{file,caption_ko}]`는 머리말 아래 이미지로 표시된다. 이미지 파일은 `whiskey_information/`에 넣는다) (1) `series` + `releases[]` (4) `meta` + `identification_flow[]` + `generations[]` (맥캘란 그랑리제르바 파일처럼 "판 구분 가이드". `identification_flow`의 단계/선택지로 화면 위쪽에 "어떤 판인지 구분하기" 클릭식 판별기가 만들어지고, `generations[].taiwan_editions[]`가 표/카드로 나온다. 정렬 선택은 숨겨진다) (3) `meta` + `releases[]` (옥토모어 파일처럼 `batch`, `name_ko`, `category`, `era`, `series`, `sub_series`, `release_year`, `abv`, `ppm`, `ppm_note`, `age_years`, `barley_origin`, `cask_summary_ko`, `highlights_ko`, `whiskybase{score,score_approx,status,votes,reference}`, `verification_note`, 그리고 `meta.naming_convention`·`meta.key_insights`·`meta.verification_notes`가 "명명 규칙/핵심 인사이트/데이터 안내"로 표시된다) (2) `metadata` + `eras[]` + `batches[]` (스프링뱅크 12년 CS 파일처럼 시기별로 묶는 형태, `batches` 항목은 `batch`, `release_year`, `bottling_month`, `abv`, `casks{bourbon:65,...}`, `cask_summary`, `cask_ratio_confirmed_on_label`, `summary`, `highlights[]`, `tasting_notes{nose,palate,finish}`, `era_id`). `eras`가 있으면 카드가 시기별 제목 아래 묶인다. 시리즈 탭 이름을 짧게 하려면 `tab_label`(또는 `metadata.tab_label`)을 넣는다.
- (1)번 구조의 시리즈 필수: `series`(영문명), `releases`(배열). 선택: `series_ko`, `distillery`, `region`, `last_updated`, `data_disclaimer`, **`history_ko`**(시리즈 히스토리 문장 배열 또는 문자열)
- 배치 항목에서 쓰는 필드: `release_number`, `release_period`, `bottling_year`, `age_years`, `abv`, `bottle_count`, `barley{variety,farm}`, `casks[{type,percentage}]`(없으면 `cask_summary_ko` 문자열), `whiskybase_rating_estimate{display,min,max,is_live_verified}`, `rank_10yr`, `rank_5yr`, `review_summary_ko`, `needs_verification[]`, 그리고 **`note_ko`**(배치별 메모). 없는 필드는 화면에서 그냥 생략된다.
- 캐스크 색은 `type`에 Bourbon/Sherry/Port/Rum이 들어 있으면 자동으로 정해진다.
- 평점이 `is_live_verified: false`이면 "추정" 표시가 붙는다. 실제 WB 점수로 확인하면 `true`로 바꾼다.

## 유니온페이 할인 정보

- 탭 안에 유니온페이 페이지를 iframe으로 표시한다.
- 해당 사이트가 외부 표시를 막는 경우 빈 화면이 보일 수 있다. 이때는 "새 창에서 열기" 버튼을 쓴다.
- 링크 주소는 `index.html`의 `#unionpay` 영역에 있다.

## 알아두면 좋은 점

- `manifest.json`은 `generate_manifest.py`가 덮어쓰므로 직접 고치지 않는다. 수동 링크는 `link_overrides.json`에 적는다.
- pyzbar는 특정 이미지에서 프로세스를 통째로 죽이는 문제가 있어서, 스크립트는 opencv로 먼저 찾고 실패한 경우에만 pyzbar를 쓴다.
- 흐릿한 QR은 대비 향상(CLAHE)과 단일/다중 디코더를 함께 써서 인식률을 높였다.
- 여행 정보·유니온페이·세금 계산기·위스키 가격표 탭의 실제 표시는 배포 후 휴대폰과 PC에서 한 번 확인하는 것이 좋다 (이 세션에서는 브라우저를 직접 열어 확인할 수 없어서, 코드/데이터 검증까지만 하고 사용자에게 눈으로 확인해 달라고 요청하는 식으로 진행해왔다).
- `git push`가 가끔 GitHub 쪽 일시적 오류(`remote: fatal error in commit_refs`)로 실패하는데, 한 번 더 시도하면 대개 성공한다.
