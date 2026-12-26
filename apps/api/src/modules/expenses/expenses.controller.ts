import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Response } from 'express';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { ExpensesService } from './expenses.service';
import { ExpenseReportPdfService } from './expense-report-pdf.service';
import { ExpenseReportExcelService } from './expense-report-excel.service';
import { ExpensePdfService } from './expense-pdf.service';
import { ExpenseBudgetService } from './expense-budget.service';
import { ExpenseBudgetReportService } from './expense-budget-report.service';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { CreateExpenseCategoryDto } from './dto/create-expense-category.dto';
import { LockMonthlyBudgetDto, UpdateBudgetTemplateDto } from './dto/expense-budget.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('Expenses')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'))
@Controller()
export class ExpensesController {
  constructor(
    private readonly service: ExpensesService,
    private readonly reportPdfService: ExpenseReportPdfService,
    private readonly reportExcelService: ExpenseReportExcelService,
    private readonly pdfService: ExpensePdfService,
    private readonly budgetService: ExpenseBudgetService,
    private readonly budgetReportService: ExpenseBudgetReportService,
  ) {}

  // ============ CATEGORIES ============

  @Get('expense-categories')
  findAllCategories() {
    return this.service.findAllCategories();
  }

  @Get('expense-categories/active')
  findActiveCategories() {
    return this.service.findActiveCategories();
  }

  @Post('expense-categories')
  createCategory(
    @Body() dto: CreateExpenseCategoryDto,
    @CurrentUser() user: { id: string; role: UserRole },
  ) {
    return this.service.createCategory(dto, user);
  }

  @Patch('expense-categories/:id')
  updateCategory(
    @Param('id') id: string,
    @Body() dto: Partial<CreateExpenseCategoryDto>,
    @CurrentUser() user: { id: string; role: UserRole },
  ) {
    return this.service.updateCategory(id, dto, user);
  }

  @Patch('expense-categories/:id/toggle-active')
  toggleCategoryActive(
    @Param('id') id: string,
    @CurrentUser() user: { id: string; role: UserRole },
  ) {
    return this.service.toggleCategoryActive(id, user);
  }

  // ============ EXPENSES ============

  @Get('expenses')
  findAll(
    @Query('categoryId') categoryId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('search') search?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.service.findAll({ categoryId, from, to, search, page, limit });
  }

  @Get('expenses/summary')
  getSummary(
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.service.getSummary({ from, to });
  }

  @Get('expenses/report-pdf')
  async getReportPdf(
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('categoryId') categoryId?: string,
    @Res() res?: Response,
  ) {
    const buffer = await this.reportPdfService.generateReport({ from, to, categoryId });
    res!.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="reporte-gastos.pdf"`,
      'Content-Length': buffer.length,
    });
    res!.end(buffer);
  }

  // Reporte AGRUPADO: nivel 1 = Fijo/Extraordinario, nivel 2 = categoria, con subtotales.
  @Get('expenses/report-grouped-pdf')
  async getGroupedReportPdf(
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('categoryId') categoryId?: string,
    @Res() res?: Response,
  ) {
    const buffer = await this.reportPdfService.generateGroupedReport({ from, to, categoryId });
    res!.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="reporte-gastos-fijo-extraordinario.pdf"`,
      'Content-Length': buffer.length,
    });
    res!.end(buffer);
  }

  // Reporte PLANO en Excel (una fila por gasto), mismos filtros que el listado/PDF.
  @Get('expenses/report-excel')
  async getReportExcel(
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('categoryId') categoryId?: string,
    @Res() res?: Response,
  ) {
    const buffer = await this.reportExcelService.generate({ from, to, categoryId });
    res!.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="reporte-gastos.xlsx"`,
      'Content-Length': buffer.length,
    });
    res!.end(buffer);
  }

  // ============ MONTHLY BUDGET ============

  @Get('expenses/budget')
  getMonthBudget(@Query('month') month?: string) {
    return this.budgetService.getMonthBudget(month);
  }

  @Put('expenses/budget/template')
  updateBudgetTemplate(
    @Body() dto: UpdateBudgetTemplateDto,
    @CurrentUser() user: { id: string; role: UserRole },
  ) {
    return this.budgetService.updateTemplate(dto, user);
  }

  @Put('expenses/budget/:yearMonth/lock')
  lockMonthBudget(
    @Param('yearMonth') yearMonth: string,
    @Body() dto: LockMonthlyBudgetDto,
    @CurrentUser() user: { id: string; role: UserRole },
  ) {
    return this.budgetService.lockMonth(yearMonth, dto, user);
  }

  @Delete('expenses/budget/:yearMonth/lock')
  unlockMonthBudget(
    @Param('yearMonth') yearMonth: string,
    @CurrentUser() user: { id: string; role: UserRole },
  ) {
    return this.budgetService.unlockMonth(yearMonth, user);
  }

  @Get('expenses/budget/pdf')
  async getBudgetPdf(@Query('month') month?: string, @Res() res?: Response) {
    const buffer = await this.budgetReportService.generatePdf(month);
    const slug = (month || 'mes-actual').replace(/[^0-9a-zA-Z-]/g, '');
    res!.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="presupuesto-gastos-${slug}.pdf"`,
      'Content-Length': buffer.length,
    });
    res!.end(buffer);
  }

  @Get('expenses/budget/xlsx')
  async getBudgetXlsx(@Query('month') month?: string, @Res() res?: Response) {
    const buffer = await this.budgetReportService.generateXlsx(month);
    const slug = (month || 'mes-actual').replace(/[^0-9a-zA-Z-]/g, '');
    res!.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="presupuesto-gastos-${slug}.xlsx"`,
      'Content-Length': buffer.length,
    });
    res!.end(buffer);
  }

  @Get('expenses/:id/pdf')
  async getExpensePdf(@Param('id') id: string, @Res() res: Response) {
    const buffer = await this.pdfService.generateOne(id);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="gasto-${id}.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('expenses/:id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post('expenses')
  create(
    @Body() dto: CreateExpenseDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.service.create(dto, userId);
  }

  @Patch('expenses/:id')
  update(
    @Param('id') id: string,
    @Body() dto: Partial<CreateExpenseDto>,
    @CurrentUser() user: { id: string; role: UserRole },
  ) {
    return this.service.update(id, dto, user);
  }

  @Delete('expenses/:id')
  delete(
    @Param('id') id: string,
    @CurrentUser() user: { id: string; role: UserRole },
  ) {
    return this.service.delete(id, user);
  }
}
