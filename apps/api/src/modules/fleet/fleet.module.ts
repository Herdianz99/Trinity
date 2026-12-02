import { Module } from '@nestjs/common';
import { FleetController } from './fleet.controller';
import { FleetService } from './fleet.service';
import { FleetTripPdfService } from './fleet-trip-pdf.service';

@Module({
  controllers: [FleetController],
  providers: [FleetService, FleetTripPdfService],
  exports: [FleetService],
})
export class FleetModule {}
