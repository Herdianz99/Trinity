import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ModuleGuard } from '../../common/guards/module.guard';
import { RequireModule } from '../../common/decorators/require-module.decorator';
import { FleetService } from './fleet.service';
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
  constructor(private readonly service: FleetService) {}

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
