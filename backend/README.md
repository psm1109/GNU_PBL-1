# 헬스케어 백엔드

NestJS가 Supabase PostgreSQL에 저장합니다. React는 기존 REST API를 사용하고, 회원가입과 로그인은 기존 이메일 인증·bcrypt·NestJS JWT 흐름을 사용합니다.

## Supabase 연결 및 MongoDB 이관

1. Supabase 프로젝트의 SQL Editor에서 [스키마 SQL](supabase/migrations/20261205000100_healthcare.sql)을 한 번 실행합니다.
2. [환경 변수 예시](.env.example)를 참고해 백엔드 `.env`에 `SUPABASE_URL`과 `SUPABASE_SECRET_KEY`를 넣습니다. Secret API 키는 백엔드에만 둡니다. 기존 세션과 이관한 이메일 인증번호를 유지하려면 기존 `JWT_SECRET`을 그대로 사용합니다.
3. MongoDB 원본을 백업하고 기존 백엔드를 중지한 뒤, 백엔드 디렉터리에서 아래 명령을 실행합니다. MongoDB 서비스는 실행 상태여야 합니다. 기본 원본은 `mongodb://127.0.0.1:27017/PBL_DB`이며 필요하면 `MONGO_SOURCE_URI`에 다른 원본을 지정합니다.

   ```sh
   npm run migrate:mongo
   npm run migrate:mongo -- --apply
   npm run start:dev
   ```

   첫 명령은 원본을 검사하고 변환할 행 수를 출력합니다. 두 번째 명령은 Supabase에 복사합니다. 이관 도중 오류가 발생하면 해결 후 서비스 전환 전에 같은 명령을 다시 실행할 수 있습니다. 이미 복사한 기본 키는 건너뛰며, MongoDB 원본에는 쓰기 작업을 하지 않습니다. 이 스크립트는 초기 이관용입니다.
4. Supabase Table Editor에서 계정, 프로필, 식단과 걸음 수의 행 수를 확인하고 기존 계정으로 로그인해 홈과 대시보드를 점검합니다.

| MongoDB 원본 | Supabase 대상 |
| --- | --- |
| `auths` | `app_users` (사용자 ID와 bcrypt 해시 유지) |
| `emailtokens` | `email_tokens` (아직 유효한 해시 토큰만 이관) |
| `userprofiles` | `user_profiles` (목표 없으면 6,000걸음) |
| `foods` | `foods` (기존 식품 영양 필드는 JSONB로 보존) |
| `usersdailydiets` | `daily_diets`, `diet_items` (식품별 영양정보와 식사 유형 유지) |
| `dailysteps` | `daily_steps` (사용자·날짜별 한 행) |

하루 섭취 칼로리는 식단 항목에서 계산합니다. 걸음 수 저장은 기존 `PUT /diet/dashboard/steps` API를 사용합니다.

## 실행 및 테스트

백엔드 디렉터리에서 아래 명령을 실행합니다.

| 명령 | 용도 |
| --- | --- |
| `yarn start:dev` | 개발 서버 실행 및 변경 감지 |
| `yarn build` | TypeScript 빌드 |
| `yarn test --runInBand` | 단위 테스트 |
| `yarn test:e2e --runInBand` | HTTP 진입점 E2E 테스트 |

신규 환경에서는 32바이트 이상의 `JWT_SECRET`을 설정합니다. 가입 인증 메일에는 SMTP 계정인 `EMAIL_ID`, `EMAIL_PASSWORD`를 사용합니다. 프런트엔드를 다른 출처에서 제공할 경우 `CORS_ORIGINS`에 해당 출처를 쉼표로 구분하여 설정합니다.

