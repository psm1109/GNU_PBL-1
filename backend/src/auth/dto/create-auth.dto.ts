import { IsString, Matches, Validate } from 'class-validator';
import { Exclude } from 'class-transformer';

import { ValidatorConstraint, ValidatorConstraintInterface, ValidationArguments } from 'class-validator';

//커스텀 데코레이터
@ValidatorConstraint({ name: 'MatchPassword', async: false })
export class MatchPasswordConstraint implements ValidatorConstraintInterface {
  validate(passwordConfirm: any, args: ValidationArguments) {
    const [relatedPropertyName] = args.constraints;
    const relatedValue = (args.object as any)[relatedPropertyName];
    return passwordConfirm === relatedValue;
  }

  defaultMessage() {
    return '비밀번호가 일치하지 않습니다.';
  }
}

export class CreateAuthDto {
  @IsString()
  @Matches(RegExp(/^[가-힣]{2,6}$/), {
    message: '이름은 2자 이상 6자 이하이어야 합니다',
  })
  username: string;

  @IsString()
  @Matches(RegExp(/^(?=.*[a-zA-Z])(?=.*\d)[a-zA-Z\d]{5,16}$/), {
    message: '아이디는 영문 대소문자, 숫자로 이루어져있고 최소 하나 이상 포함되어야 하며, 5자 이상 16자 이하이어야 합니다',
  })
  userId: string;

  @IsString()
  @Matches(RegExp(/^(?=.*[a-z])(?=.*\d)[a-zA-Z\d@$!%*?&]{8,16}$/), {
    message: '패스워드는 8자 이상 16자 이하이고 소문자와 숫자는 반드시 포함되어야 합니다',
  })
  password: string;

  @IsString()
  @Exclude({ toPlainOnly: true }) // 데이터베이스로 보낼 때 제외
  @Validate(MatchPasswordConstraint, ['password']) //비밀번호가 일치하는지 확인하는 커스텀 데코레이터
  passwordConfirm: string;

  @IsString()
  @Matches(RegExp(/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/), {
    message: '올바른 이메일 양식을 입력해주세요',
  })
  email: string;

  @Matches(/^\d{6}$/, { message: '이메일 인증번호 6자리를 입력해 주세요.' })
  token: string;
}
