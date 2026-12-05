# 헬스케어 프런트엔드

React로 로그인, 식단 기록, 걸음 수 측정, 대시보드, 프로필 화면을 제공합니다. 전체 실행 순서는 [프로젝트 README](../README.md)에서 확인할 수 있습니다.

## 실행 및 테스트

| 명령 | 용도 |
| --- | --- |
| `yarn start` | 개발 서버 실행 |
| `yarn test --watchAll=false --runInBand` | 화면 및 기능 테스트 |
| `yarn build` | 배포 파일 생성 |

개발 서버는 `http://localhost:3000`에서 실행되며 기본 API 주소는 `http://localhost:5000`입니다. 다른 API를 사용하려면 프런트엔드 디렉터리의 `.env.local`에 `REACT_APP_API_BASE_URL`을 설정하고 개발 서버를 다시 시작합니다.

