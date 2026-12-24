import { IsIn } from 'class-validator';

export class UpdateStatusDto {
  @IsIn(['OPEN', 'IN_REVIEW', 'CLOSED'])
  status: 'OPEN' | 'IN_REVIEW' | 'CLOSED';
}
