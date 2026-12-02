import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Response } from 'express';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ModuleGuard } from '../../common/guards/module.guard';
import { RequireModule } from '../../common/decorators/require-module.decorator';
import { FleetService } from './fleet.service';
import { FleetTripPdfService } from './fleet-trip-pdf.service';
import {
  CreateDriverDto,
  UpdateDriverDto,
  CreateTruckDto,
  UpdateTruckDto,
  CreateTripDto,
  UpdateTripDto,
  ArriveTripDto,
  QueryTripsDto,
} from './dto/fleet.dto';

@ApiTags('fleet')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'), ModuleGuard)
@RequireModule('camiones')
@Controller('fleet')
export class FleetController {
  constructor(
    private readonly service: FleetService,
    private readonly tripPdf: FleetTripPdfService,
  ) {}

  // ---- Choferes ----
  @Get('drivers')
  findAllDrivers(
    @Query('activeOnly') activeOnly?: string,
    @Query('search') search?: string,
  ) {
    return this.service.findAllDrivers(activeOnly === 'true' || activeOnly === '1', search);
  }

  @Post('drivers')
  createDriver(@Body() dto: CreateDriverDto) {
    return this.service.createDriver(dto);
  }

  @Patch('drivers/:id')
  updateDriver(@Param('id') id: string, @Body() dto: UpdateDriverDto) {
    return this.service.updateDriver(id, dto);
  }

  // ---- Camiones ----
  @Get('trucks')
  findAllTrucks(
    @Query('activeOnly') activeOnly?: string,
    @Query('search') search?: string,
  ) {
    return this.service.findAllTrucks(activeOnly === 'true' || activeOnly === '1', search);
  }

  @Post('trucks')
  createTruck(@Body() dto: CreateTruckDto) {
    return this.service.createTruck(dto);
  }

  @Patch('trucks/:id')
  updateTruck(@Param('id') id: string, @Body() dto: UpdateTruckDto) {
    return this.service.updateTruck(id, dto);
  }

  // ---- Viajes ----
  @Get('trips')
  findAllTrips(@Query() query: QueryTripsDto) {
    return this.service.findAllTrips(query);
  }

  @Get('trips/:id/pdf')
  async getTripPdf(@Param('id') id: string, @Res() res: Response) {
    const { buffer, number } = await this.tripPdf.generateTripPdf(id);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="viaje-${number}.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('trips/:id')
  findOneTrip(@Param('id') id: string) {
    return this.service.findOneTrip(id);
  }

  @Post('trips')
  createTrip(@Body() dto: CreateTripDto, @CurrentUser('id') userId: string) {
    return this.service.createTrip(dto, userId);
  }

  @Patch('trips/:id')
  updateTrip(
    @Param('id') id: string,
    @Body() dto: UpdateTripDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.service.updateTrip(id, dto, userId);
  }

  @Patch('trips/:id/arrive')
  arriveTrip(
    @Param('id') id: string,
    @Body() dto: ArriveTripDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.service.arriveTrip(id, dto, userId);
  }

  @Patch('trips/:id/cancel')
  cancelTrip(@Param('id') id: string) {
    return this.service.cancelTrip(id);
  }
}
