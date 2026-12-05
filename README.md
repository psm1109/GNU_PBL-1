# 전공종합설계I 헬스케어 웹 앱

식단과 섭취 칼로리를 기록하고, 모바일 브라우저의 움직임 센서로 걸음 수를 측정하는 웹 앱입니다. React 화면은 NestJS REST API를 사용하며, API는 Supabase PostgreSQL에 데이터를 저장합니다.

## 프로젝트 구조

| 경로 | 역할 |
| --- | --- |
| `frontend/src/pages/` | 로그인, 회원가입, 홈, 식단 추가, 대시보드, 프로필 화면 |
| `frontend/src/components/` | 공통 레이아웃과 프로필 입력 컴포넌트 |
| `frontend/src/steps/` | 걸음 수 측정 및 저장 로직 |
| `frontend/src/assets/` | 이미지와 폰트 |
| `backend/src/` | 인증(`auth`), 식단·대시보드(`diet`), 사용자(`user`), DB 연결(`database`) |
| `backend/supabase/migrations/` | Supabase 스키마 SQL |
| `backend/scripts/` | MongoDB 데이터 이관과 대시보드 테스트 데이터 생성 |
| `backend/test/` | 백엔드 E2E 테스트 |
| `docs/` | 리팩토링 기록과 초기 Android 변환 계획 |

## 로컬 실행

1. [백엔드 연결 가이드](backend/README.md)에 따라 Supabase 스키마를 적용하고 `backend/.env`를 설정합니다.
2. 첫 번째 터미널에서 API를 실행합니다.

   ```sh
   cd backend
   yarn install --frozen-lockfile
   yarn start:dev
   ```

3. 두 번째 터미널에서 웹 앱을 실행한 뒤 브라우저에서 `http://localhost:3000`을 엽니다.

   ```sh
   cd frontend
   yarn install --frozen-lockfile
   yarn start
   ```

로컬 API 주소는 `http://localhost:5000`입니다. 다른 주소를 사용할 때는 [프런트엔드 설정](frontend/README.md)을 참고하세요.

## 작업 기록

- [화면 및 보안 리팩토링 기록](docs/refactoring.md)
- [초기 Android APK 변환 계획](docs/apk-migration-plan.md)
