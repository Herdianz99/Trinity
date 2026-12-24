import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { HrInboxController } from './hr-inbox.controller';
import { HrInboxService } from './hr-inbox.service';

@Module({
  imports: [PrismaModule],
  controllers: [HrInboxController],
  providers: [HrInboxService],
  exports: [HrInboxService],
})
export class HrInboxModule {}
