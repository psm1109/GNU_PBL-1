import { IsNotEmpty, IsString } from 'class-validator';
import { Food } from '../food';

export class DietDto {
  @IsNotEmpty()
  @IsString()
  type: string; //아침 점심 저녁 기타

  @IsNotEmpty()
  @IsString()
  foods: Food[]; //음식 객체 배열
}
