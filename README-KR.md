<p align="center">
  <img src="public/goldog.png" alt="Goldog" width="120" />
</p>

<h1 align="center">Goldog</h1>

<p align="center"><em>핸드폰만으로 웹사이트를 배포하세요. 노트북 필요 없음.</em></p>

<p align="center">
  <a href="./LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue.svg"></a>
  <img alt="Next.js 15" src="https://img.shields.io/badge/Next.js-15-black">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-3178C6">
  <img alt="Self-hosted" src="https://img.shields.io/badge/self--hosted-yes-success">
  <a href="./README.md"><img alt="English" src="https://img.shields.io/badge/English-README-blue"></a>
</p>

---

## Goldog이 하는 일

핸드폰에서 대시보드를 열고 **새 프로젝트**를 탭한 뒤 이름만 입력하면,
60초 안에 다음이 만들어집니다:

- 동작하는 스타터 템플릿이 들어 있는 새 GitHub 저장소
- [Render](https://render.com)에서 첫 빌드를 이미 서비스 중인 라이브 URL
- 이후 모든 `git push`가 자동으로 재배포되도록 연결된 push 웹훅

이 시점부터, `git push`만 할 수 있는 도구라면 무엇이든 — 핸드폰의 채팅형
코딩 에이전트, GitHub 웹 에디터, 태블릿, 어떤 것이든 — 그대로 운영에
배포됩니다. Goldog은 빌드를 지켜보고, 로그를 스트리밍하고, 한 번의 탭으로
재배포·일시중지·롤백을 할 수 있게 해줍니다.

> **개념:** Goldog은 "저장소도 있고 Render도 있는데, 그냥 배포만 하고
> 싶다"를 위한 리모컨입니다. Goldog은 사이트를 호스팅하지 않습니다.
> 호스팅은 Render가 합니다. Goldog은 둘을 연결하고 대시보드를 보여줄 뿐
> 입니다.

```
[ 핸드폰 ]──►[ Goldog 대시보드 ]
                 │
                 │ 생성 및 모니터링
                 ▼
   [ GitHub 저장소 ]──push──►[ Render 정적 사이트 ]──►[ 라이브 URL ]
```

## 누가 쓰면 좋은가

- **핸드폰으로 코딩하는 사람.** Goldog의 모든 동작은 한 번의 탭입니다.
  CLI 없음, SSH 없음, 까다로운 설정 화면 없음.
- **여러 작은 사이트를 한 곳에서 관리하고 싶은 사람.** 어느 사이트가
  운영 중인지, 어느 사이트가 빌드 중인지, 어느 사이트가 실패했는지,
  마지막으로 누가 푸시했는지 한 화면에.
- **셀프호스트하고 싶은 사람.** Goldog은 하나의 Docker 스택입니다.
  데이터는 본인의 머신이나 Render에 머무릅니다. 별도 SaaS 계층 없음.
- **보안 기본값을 신경 쓰는 사람.** GitHub OAuth 허용 목록, HMAC 웹훅
  검증, 엄격한 CSP, 레이트 리밋, 강화된 Docker 런타임이 기본 탑재. 자세한
  내용은 [보안 모델](#보안-모델)을 참고하세요.

## 대시보드에서 할 수 있는 것

| 동작           | 위치                                                  |
| -------------- | ----------------------------------------------------- |
| 프로젝트 생성  | **+ 새 프로젝트** → 이름 → 템플릿 → 만들기            |
| 빌드 보기      | 프로젝트 페이지 → 실시간 SSE 로그 스트림              |
| 라이브 URL 열기| 프로젝트 카드의 URL 탭                                |
| 재배포         | 프로젝트 페이지 → **재배포**                          |
| 일시중지/재개  | 프로젝트 페이지 → **일시중지** 또는 **재개**          |
| 롤백           | 배포 이력 → **이 버전으로 롤백**                      |
| PR 미리보기    | 프로젝트 페이지 → **PR 미리보기** 토글                |
| 삭제           | 프로젝트 페이지 → 휴지통 아이콘                       |

기본 제공 템플릿:

| ID             | 받는 것                                  | 빌드             | 배포 경로 |
| -------------- | ---------------------------------------- | ---------------- | --------- |
| `vite-react`   | Vite + React + TypeScript 스타터         | `npm run build`  | `./dist`  |
| `vite-vanilla` | Vite + Vanilla TypeScript 스타터         | `npm run build`  | `./dist`  |
| `static-html`  | 빌드 없이 단일 `index.html`              | _(없음)_         | `./`      |

---

## 빠른 시작 (5분)

> Goldog을 처음 셋업할 때만 컴퓨터에서 약 5분이 필요합니다. **그 이후로는
> 컴퓨터를 다시 만질 일이 없습니다.** 모든 것이 핸드폰에서 진행됩니다.

### 1단계 — 클론하고 env 템플릿 복사

```bash
git clone <당신의-fork-주소> goldog
cd goldog
cp .env.sample .env
```

### 2단계 — `.env`를 열고 모든 `REPLACE_ME`를 채우기

10개의 값이 필요합니다. 각 항목마다 복사해서 붙여넣을 수 있는 명령어
또는 단일 URL이 있습니다. 브라우저에서 다 끝납니다.

| 변수                                  | 발급 방법                                                                                                                          |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `GITHUB_TOKEN`                        | <https://github.com/settings/tokens/new> — `repo`, `admin:repo_hook`, `delete_repo`, `workflow` 체크 → Generate.                  |
| `GITHUB_OWNER`                        | 본인의 GitHub 사용자명 (예: `octocat`). 새 저장소가 이 계정 아래 만들어집니다.                                                     |
| `RENDER_API_KEY`                      | <https://dashboard.render.com/u/settings#api-keys> → **Create API Key**.                                                          |
| `RENDER_OWNER_ID`                     | `curl -H "Authorization: Bearer $RENDER_API_KEY" https://api.render.com/v1/owners` 실행 후 `owner.id` 값 복사.                    |
| `AUTH_SECRET`                         | `openssl rand -hex 32`을 실행해 결과를 붙여넣기.                                                                                  |
| `AUTH_GITHUB_ID` / `AUTH_GITHUB_SECRET` | <https://github.com/settings/applications/new> — Homepage `http://localhost:3000`, Authorization callback `http://localhost:3000/api/auth/callback/github` → Register. |
| `ALLOWED_GITHUB_USERS`                | 본인의 GitHub 사용자명. (여기 등록된 모든 사용자가 전체 관리자가 됩니다 — [보안 모델](#보안-모델) 참고.)                            |
| `INTERNAL_CRON_TOKEN`                 | `openssl rand -hex 32`을 실행해 결과를 붙여넣기.                                                                                  |
| `RENDER_WEBHOOK_SECRET`               | `openssl rand -hex 16`을 실행해 결과를 붙여넣기.                                                                                  |
| `POSTGRES_PASSWORD` / `REDIS_PASSWORD` | `openssl rand -base64 32`을 두 번 실행해, 각각 `*_PASSWORD`와 `*_URL` 양쪽에 동일한 값을 붙여넣기.                                |

> 🔐 **`.env`를 공유하지 마세요.** 이미 `.gitignore`에 포함되어 있습니다.
> 절대 커밋하지 마세요. 채팅에 내용을 붙여넣지 마세요.

### 3단계 — Goldog 기동

```bash
docker compose up -d
```

Postgres와 Redis가 뜨고, 데이터베이스 스키마가 적용되며, 웹 앱이
`http://localhost:3000`에서 동작합니다.

### 4단계 — Render와 GitHub 연결 (최초 1회)

Goldog이 만든 저장소를 Render가 읽으려면 권한 부여가 필요합니다:

1. <https://dashboard.render.com/settings#git-providers> 접속.
2. **Connect GitHub** 클릭 후 승인.
3. _(선택, 비공개 저장소용)_ <https://github.com/apps/render>에서
   **Render** GitHub App을 설치.

### 5단계 — 로그인하고 첫 프로젝트 만들기

1. 컴퓨터 **또는 핸드폰**에서 `http://localhost:3000` 열기.
2. GitHub로 로그인.
3. **+ 새 프로젝트** 탭 → 이름 입력 → 템플릿 선택 → **만들기**.
4. 약 30초 대기. 라이브 URL이 뜨면 탭하여 확인.

🎉 끝. 이제부터 어디서든 그 저장소에 push하면 Goldog이 배포합니다.

---

## 운영 환경에 띄우기 (Goldog 자체를 Render에 배포)

Goldog을 노트북에 계속 띄워둘 필요가 없습니다. 이 저장소에는
[`render.yaml`](./render.yaml) **Blueprint**가 들어 있어서 전체 스택을
Render에 한 번에 설치할 수 있습니다.

1. 이 저장소를 본인 GitHub에 푸시.
2. Render → **New → Blueprint** → 이 저장소 선택.
3. Render가 `render.yaml`을 읽어 다음을 자동 생성:
   - Goldog `web` 서비스 (Docker)
   - Free Postgres 데이터베이스
   - 5분 주기 cron 작업 (배포 상태 자동 동기화)
4. 안내에 따라 `.env`와 동일한 값을 입력. `generateValue: true`로
   표시된 시크릿은 Render가 자동 생성하므로 비워두세요.
5. GitHub OAuth App의 **Homepage URL**과 **callback URL**을 새로 만든
   `https://your-goldog.onrender.com` 호스트로 갱신.

이게 다입니다. 이제 Goldog 대시보드 자체가 Render에서 동작하고,
핸드폰에는 영구 URL이 생긴 셈입니다.

---

## 핸드폰만으로 Goldog 사용하기 (이게 핵심)

핸드폰 브라우저에서 Goldog URL을 북마크에 저장하세요. 이후 흐름:

1. **사이트 아이디어 또는 변경** — 채팅형 코딩 에이전트를 엽니다
   (GitHub 저장소를 대신 편집해줄 수 있는 도구라면 무엇이든 OK:
   iOS의 Claude Code, GitHub 커넥터를 켠 ChatGPT, GitHub 모바일 웹
   에디터, 노트북을 가진 친구도 됩니다). 저장소를 수정해 달라고
   요청하세요.
2. **푸시** — 에이전트가 (또는 본인이) 커밋·푸시.
3. **모니터링** — Goldog 대시보드를 엽니다. 빌드 상태가 실시간으로
   갱신되고 라이브 로그가 아래에 흐릅니다.
4. **확인** — 상태가 초록색이 되면 URL을 탭해 사이트 확인. 끝.

문제가 생겼다면 이전 성공 배포의 **이 버전으로 롤백** 버튼을 탭하세요.
SSH 없이도 몇 초 안에 방문자가 정상 버전을 보게 됩니다.

---

## 웹훅 (즉시 갱신)

기본은 20초 폴링입니다(빌드 중에는 5초). 웹훅을 쓰면 즉시 반영됩니다:

- **GitHub push 웹훅** — `NEXT_PUBLIC_APP_URL`이 인터넷에서 HTTPS로
  접근 가능하면 자동으로 등록됩니다. 로컬 개발에서는 등록이 스킵되고
  폴링으로 동작합니다.
- **Render 이벤트 웹훅** _(선택)_ — Render의 Account Settings → Webhooks
  에서 `https://<your-goldog-host>/api/webhooks/render`를 추가하고,
  `RENDER_WEBHOOK_SECRET`과 동일한 secret을 설정. 이벤트는
  `deploy_started`, `deploy_succeeded`, `deploy_failed`를 구독.

두 엔드포인트 모두 HMAC 서명을 검증하고, 과도한 페이로드를 거부하며,
재전송(replay)을 차단합니다.

---

## 보안 모델

Goldog은 **단일 운영자(single-tenant) 도구**입니다. 다른 사람을
초대하기 전에 이 섹션을 꼼꼼히 읽으세요.

### 실제 의미

- **`ALLOWED_GITHUB_USERS`에 등록된 모든 사용자는 전체 관리자입니다.**
  그들은 모든 프로젝트를 조회·재배포·중지·재개·롤백·삭제할 수
  있습니다. 사용자별 데이터 분리 없음. 완전히 신뢰하는 운영자가 아닌
  이상 **본인만** 등록하세요.
- **로그인은 게이트로 막혀 있습니다.** `ALLOWED_GITHUB_USERS`에 없는
  사람은 GitHub 계정이 정상이어도 거부됩니다. OAuth 콜백 단계에서
  검증됩니다.
- **세션은 단명 JWT**이며 `__Host-`/`__Secure-` 쿠키로 저장됩니다 —
  기본 12시간, 슬라이딩 갱신 적용.

### Goldog이 막아주는 것

- **CSRF.** 모든 상태 변경 요청은 자기 origin에서 와야 합니다. 미들웨어
  가 엄격히 화이트리스트를 강제합니다.
- **웹훅 위조.** GitHub `X-Hub-Signature-256`과 Render 웹훅 서명 모두
  상수 시간 HMAC으로 검증.
- **재전송 공격.** GitHub delivery는 `X-GitHub-Delivery`로 중복 차단.
  Render 이벤트는 ±5분 윈도 밖이면 거부.
- **IP 위조.** 클라이언트 IP는 `TRUSTED_PROXY` 정책에 따라 신뢰된
  헤더 한 곳에서만 읽습니다. 루프백 직접 접근은 가짜
  `X-Forwarded-For`로 레이트 리밋을 우회할 수 없습니다.
- **시크릿 누설.** env 로딩은 Zod 검증을 거치며, 운영에서 안전한 값
  없이 부팅을 거부합니다. Render API 에러는 시크릿 패턴이 마스킹된
  채 로깅됩니다. 웹훅 secret은 어떤 API 응답에도 직렬화되지 않습니다.
- **자원 남용.** 슬라이딩 윈도 레이트 리밋, 바디 크기 제한, CUID
  형식 ID 검증, BullMQ 동기화 잡 디바운스.
- **컨테이너 폭발 반경.** `cap_drop: ALL`, `read_only: true`,
  `no-new-privileges`, 비-root 사용자, 쓰기 가능한 영역은 tmpfs만,
  pid·메모리 캡.

### 알아둘 트레이드오프

- **웹훅 secret과 OAuth 토큰은 Postgres에 평문 저장됩니다.** 데이터베
  이스 디스크를 암호화하고 `RENDER_WEBHOOK_SECRET`은 주기적으로 회전
  하세요. Postgres 호스트가 침해되면 이 시크릿들도 함께 노출됩니다.
- **CSP가 스크립트와 스타일에 `'unsafe-inline'`을 허용합니다.** Next.js
  와 Tailwind 호환을 단순하게 유지하기 위해서입니다. `frame-ancestors
  'none'`과 HSTS는 그대로 적용됩니다.
- **빌드 로그는 스트리밍되지만 서버에 보관되지 않습니다.** 감사 추적이
  필요하면 Render 로그 드레인을 설정하세요.

취약점 신고는 [`SECURITY.md`](./SECURITY.md)를 참고하세요.

---

## 자주 묻는 질문

**Render를 꼭 써야 하나요?**
지금은 그렇습니다. 배포 어댑터가 Render 전용입니다. Vercel이나
Cloudflare Pages 어댑터를 추가하려면 `src/lib/render.ts`만 수정하면
됩니다.

**GitHub를 꼭 써야 하나요?**
네. GitHub가 진실의 원천(OAuth + 저장소 + 웹훅)입니다.

**정적 사이트가 아닌 사이트도 배포되나요?**
Goldog은 기본적으로 Render의 **정적 사이트**만 만듭니다. 이후 Render
대시보드에서 web service로 직접 변환은 가능하며, 그 경우에도 Goldog이
배포 상태를 추적합니다.

**빌드가 "Building"에서 멈췄어요.**
프로젝트 페이지의 **Render 대시보드** 링크에서 빌드 로그를 확인하세요.
대부분 템플릿 `package.json`의 누락된 의존성이거나 잘못된
`publishPath` 문제입니다.

**"Render could not fetch the repo." 오류가 떠요.**
Render의 GitHub OAuth 연결이 안 되어 있습니다.
<https://dashboard.render.com/settings#git-providers>에서 연결하세요.
비공개 저장소라면 **Render** GitHub App도 설치해야 합니다.

**친구를 들여보내려면?**
`ALLOWED_GITHUB_USERS`에 친구의 GitHub 사용자명을 콤마로 구분해
추가한 뒤 재기동하세요. **주의:** 그 사람은 모든 프로젝트의 전체
관리자가 됩니다.

**상업적으로 써도 되나요?**
네. MIT 라이선스입니다. [`LICENSE`](./LICENSE) 참고.

---

## English version

➡ [README.md](./README.md)

## 라이선스

[MIT](./LICENSE) — © Goldog contributors.
