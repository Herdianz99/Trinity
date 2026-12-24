// Motor puro para el Buzon Confidencial RRHH (/mi-perfil <-> /rrhh/buzon).
// Sin dependencias de Nest ni Prisma — testeable directamente con node.

export type HrInboxCategoryType = 'SUGERENCIA' | 'CONSULTA' | 'REPORTE' | 'OTRO';
export type HrInboxStatusType = 'OPEN' | 'IN_REVIEW' | 'CLOSED';
export type HrInboxSenderKind = 'EMPLOYEE' | 'HR';

export interface HrInboxThreadSummaryInput {
  status: HrInboxStatusType;
  hrUnreadCount: number;
}

export interface HrInboxAdminSummary {
  total: number;
  unreadThreads: number;
  open: number;
  inReview: number;
  closed: number;
}

export const HR_INBOX_MAX_SUBJECT = 160;
export const HR_INBOX_MAX_BODY = 4000;

/**
 * Formatea el siguiente correlativo BZN-0001 a partir del ultimo codigo existente.
 */
export function nextHrInboxCode(lastCode: string | null | undefined): string {
  if (!lastCode) return 'BZN-0001';
  const match = /(\d+)$/.exec(lastCode.trim());
  const prevNum = match ? parseInt(match[1], 10) : 0;
  const nextNum = Number.isFinite(prevNum) && prevNum >= 0 ? prevNum + 1 : 1;
  return `BZN-${String(nextNum).padStart(4, '0')}`;
}

/**
 * Normaliza asunto: recorta espacios, colapsa saltos de linea y valida longitud.
 */
export function sanitizeSubject(raw: string): string {
  const cleaned = String(raw ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) {
    throw new Error('El asunto es obligatorio');
  }
  if (cleaned.length > HR_INBOX_MAX_SUBJECT) {
    throw new Error(`El asunto no puede superar ${HR_INBOX_MAX_SUBJECT} caracteres`);
  }
  return cleaned;
}

/**
 * Normaliza cuerpo del mensaje preservando saltos de linea pero recortando extremos.
 */
export function sanitizeMessageBody(raw: string): string {
  const cleaned = String(raw ?? '')
    .replace(/\r\n/g, '\n')
    .trim();
  if (!cleaned) {
    throw new Error('El mensaje no puede estar vacío');
  }
  if (cleaned.length > HR_INBOX_MAX_BODY) {
    throw new Error(`El mensaje no puede superar ${HR_INBOX_MAX_BODY} caracteres`);
  }
  return cleaned;
}

/**
 * Estado resultante cuando el empleado responde un hilo:
 * si estaba CLOSED lo reabre a OPEN; si estaba OPEN o IN_REVIEW conserva su estado.
 */
export function nextStatusOnEmployeeReply(current: HrInboxStatusType): HrInboxStatusType {
  return current === 'CLOSED' ? 'OPEN' : current;
}

/**
 * Estado resultante cuando RRHH responde un hilo:
 * si estaba OPEN o CLOSED pasa a IN_REVIEW; si ya estaba IN_REVIEW se mantiene.
 */
export function nextStatusOnHrReply(current: HrInboxStatusType): HrInboxStatusType {
  return current === 'IN_REVIEW' ? 'IN_REVIEW' : 'IN_REVIEW';
}

/**
 * Calcula KPIs de la bandeja de RRHH sobre la coleccion de hilos.
 */
export function summarizeHrInboxThreads(
  threads: HrInboxThreadSummaryInput[],
): HrInboxAdminSummary {
  let unreadThreads = 0;
  let open = 0;
  let inReview = 0;
  let closed = 0;

  for (const t of threads) {
    if (t.hrUnreadCount > 0) unreadThreads++;
    if (t.status === 'OPEN') open++;
    else if (t.status === 'IN_REVIEW') inReview++;
    else if (t.status === 'CLOSED') closed++;
  }

  return {
    total: threads.length,
    unreadThreads,
    open,
    inReview,
    closed,
  };
}
