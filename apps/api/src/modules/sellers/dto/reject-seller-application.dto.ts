import {
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RejectSellerApplicationDto {
  @IsString()
  @MinLength(5)
  @MaxLength(1000)
  rejectionReason: string;
}