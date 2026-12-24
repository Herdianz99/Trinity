import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { HR_INBOX_MAX_BODY } from '../hr-inbox.rules';

export class CreateMessageDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(HR_INBOX_MAX_BODY)
  body: string;
}
