import { UserRole } from '@prisma/client';

export const ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  ADMIN: ['*'],
  SUPERVISOR: ['dashboard', 'sales', 'quotations', 'catalog', 'inventory', 'purchases', 'recepciones-compra', 'pedidos', 'cash', 'receivables', 'payables', 'expenses', 'payment-schedules', 'fiscal', 'incidents', 'bancos', 'exhibicion', 'RETURN_INVOICE', 'CREDIT_NOTE_SALE', 'DEBIT_NOTE_SALE', 'RETURN_PURCHASE', 'CREDIT_NOTE_PURCHASE', 'DEBIT_NOTE_PURCHASE', 'MANAGE_EXPENSES', 'pedidos-clientes', 'bitacora-precios'],
  CASHIER: ['dashboard', 'sales', 'quotations', 'pedidos', 'cash', 'receivables', 'RETURN_INVOICE', 'pedidos-clientes'],
  SELLER: ['dashboard', 'sales', 'quotations', 'pedidos', 'RETURN_INVOICE', 'pedidos-clientes'],
  WAREHOUSE: ['dashboard', 'inventory-consult', 'almacen', 'exhibicion', 'recepciones-compra'],
  BUYER: ['dashboard', 'catalog', 'purchases', 'recepciones-compra', 'pedidos', 'payables', 'payment-schedules', 'RETURN_PURCHASE', 'CREDIT_NOTE_PURCHASE', 'DEBIT_NOTE_PURCHASE'],
  ACCOUNTANT: ['dashboard', 'receivables', 'payables', 'payment-schedules', 'fiscal', 'pedidos', 'bancos', 'RETURN_INVOICE', 'CREDIT_NOTE_SALE', 'DEBIT_NOTE_SALE', 'RETURN_PURCHASE', 'CREDIT_NOTE_PURCHASE', 'DEBIT_NOTE_PURCHASE'],
  AUDITOR: ['dashboard', 'inventory', 'almacen', 'recepciones-compra'],
  RRHH: ['dashboard', 'payroll'],
  SEGURIDAD: ['incidents'],
  EMPLOYEE: ['mi-perfil'],
  CLIENT: ['portal'],
  TOTEM: ['totem'], // pantalla Clover: solo /totem (TotemGuard limita el API)
};
