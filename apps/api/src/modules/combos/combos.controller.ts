import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { ModuleGuard } from '../../common/guards/module.guard';
import { RequireModule } from '../../common/decorators/require-module.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { CombosService } from './combos.service';
import { CreateComboDto } from './dto/create-combo.dto';
import { UpdateComboDto } from './dto/update-combo.dto';
import { QueryCombosDto, PreviewComboMarginDto } from './dto/query-combos.dto';

@ApiTags('Combos')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'), ModuleGuard)
@Controller('combos')
export class CombosController {
  constructor(private readonly service: CombosService) {}

  @Get('active')
  @RequireModule('sales', 'combos')
  getActiveForPos() {
    return this.service.getActiveForPos();
  }

  @Get()
  @RequireModule('combos')
  findAll(@Query() query: QueryCombosDto) {
    return this.service.findAll(query);
  }

  @Get(':id')
  @RequireModule('combos')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post('preview-margin')
  @RequireModule('combos')
  previewMargin(@Body() dto: PreviewComboMarginDto) {
    return this.service.previewMargin(dto);
  }

  @Post()
  @RequireModule('combos')
  create(@Body() dto: CreateComboDto, @CurrentUser('id') userId: string) {
    return this.service.create(dto, userId);
  }

  @Patch(':id/toggle')
  @RequireModule('combos')
  toggle(@Param('id') id: string) {
    return this.service.toggle(id);
  }

  @Patch(':id')
  @RequireModule('combos')
  update(@Param('id') id: string, @Body() dto: UpdateComboDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @RequireModule('combos')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
