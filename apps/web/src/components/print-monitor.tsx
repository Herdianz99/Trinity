'use client';

import { useState, useEffect, useRef, useCallback } from 'react';

interface PrintJobItem {
  code: string;
  supplierRef: string;
  location?: string | null;
  name: string;
  quantity: number;
}

interface PrintJob {
  id: string;
  invoiceId: string | null;
  invoice: {
    number: string;
    customer?: { name: string; documentType?: string; rif?: string | null } | null;
    seller?: { name: string } | null;
  } | null;
  creditDebitNote?: {
    number: string;
    invoice?: {
      number: string;
      customer?: { name: string; documentType?: string; rif?: string | null } | null;
      seller?: { name: string } | null;
    } | null;
  } | null;
  printAreaId: string;
  printArea: { name: string };
  status: string;
  items: PrintJobItem[];
  isReprint?: boolean;
  createdAt: string;
}

const POLL_INTERVAL = 5000;

export default function PrintMonitor() {
  const [currentJob, setCurrentJob] = useState<PrintJob | null>(null);
  // Estado solo para el indicador visual de la PC de despacho
  const [areaName, setAreaName] = useState<string | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [printing, setPrinting] = useState(false);

  const processedIds = useRef<Set<string>>(new Set());
  const isPrinting = useRef(false);
  const printAreaId = useRef<string | null>(null);
  // Solo la empresa con "Despacho verificado por escaneo" imprime el código de barras de la
  // factura en la comanda (para que el despachador la abra escaneándola). Las demás: sin cambios.
  const scanDispatchOn = useRef(false);

  useEffect(() => {
    fetch('/api/proxy/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { scanDispatchOn.current = !!d?.useScanDispatch; })
      .catch(() => {});
  }, []);

  // Reserva atomica de la comanda en el backend. Solo la pestana/PC que gana
  // la reserva (claimed === true) imprime; las demas la saltan. Evita duplicados
  // cuando hay varias pestañas o PCs configuradas a la misma zona.
  const claimJob = useCallback(async (jobId: string): Promise<boolean> => {
    try {
      const res = await fetch(`/api/proxy/print-jobs/${jobId}/claim`, {
        method: 'PATCH',
      });
      if (!res.ok) return false;
      const data = await res.json();
      return data.claimed === true;
    } catch {
      // Si la reserva falla, no imprimimos para no arriesgar duplicados
      return false;
    }
  }, []);

  // Reporta al backend el resultado real de la impresion para que la pantalla
  // de Control de Comandas distinga "impresa de verdad" de "fallo".
  const reportPrinted = useCallback(async (jobId: string) => {
    try {
      await fetch(`/api/proxy/print-jobs/${jobId}/printed`, { method: 'PATCH' });
    } catch {}
  }, []);

  const reportFailed = useCallback(async (jobId: string, reason: string) => {
    try {
      await fetch(`/api/proxy/print-jobs/${jobId}/failed`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      });
    } catch {}
  }, []);

  const buildTicketText = useCallback((job: PrintJob): string => {
    const createdDate = new Date(job.createdAt);
    const dateStr = createdDate.toLocaleDateString('es-VE', {
      day: '2-digit', month: '2-digit', year: 'numeric',
    });
    const timeStr = createdDate.toLocaleTimeString('es-VE', {
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
    });

    const totalUnits = job.items.reduce((s, i) => s + i.quantity, 0);
    const lines: string[] = [];

    // Devolucion (comanda de nota de credito) vs comanda de venta
    const isReturn = !!job.creditDebitNote;
    const title = isReturn ? 'DEVOLUCION' : 'COMANDA';
    const docNumber = isReturn ? job.creditDebitNote!.number : (job.invoice?.number || 'S/N');
    const affectedInvoice = isReturn ? (job.creditDebitNote!.invoice?.number || '') : '';
    const customerObj = isReturn
      ? job.creditDebitNote!.invoice?.customer
      : job.invoice?.customer;
    const customerName = customerObj?.name || 'Contado';
    const customerCedula = customerObj?.rif
      ? `${customerObj.documentType ? customerObj.documentType + '-' : ''}${customerObj.rif}`
      : '';
    const sellerName = isReturn
      ? (job.creditDebitNote!.invoice?.seller?.name || '')
      : (job.invoice?.seller?.name || '');
    const signLabel = isReturn ? 'Recibido por (firma)' : 'Despachado por (firma)';

    // Encabezado: titulo + zona destacada
    lines.push(`{{CENTER}}{{BIG}}${title}{{/BIG}}{{/CENTER}}`);
    lines.push(`{{CENTER}}{{BOLD}}${job.printArea.name}{{/BOLD}}{{/CENTER}}`);
    lines.push('{{LINE}}');

    // Sello de reimpresion: avisa a quien toma la comanda que ya se habia impreso
    if (job.isReprint) {
      lines.push('{{CENTER}}{{BOLD}}** REIMPRESION **{{/BOLD}}{{/CENTER}}');
      lines.push('{{LINE}}');
    }

    // Datos del documento + cliente y vendedor (despacho los necesita)
    if (isReturn) {
      lines.push(`{{BOLD}}Nota: ${docNumber}{{/BOLD}}`);
      if (affectedInvoice) lines.push(`Factura afectada: ${affectedInvoice}`);
    } else {
      lines.push(`{{BOLD}}Factura: ${docNumber}{{/BOLD}}`);
      // Código de barras del N° de factura (CODE128) para abrir la comanda escaneándola en
      // /dispatch/scan. Solo si la empresa usa el escaneo y hay un número real.
      if (scanDispatchOn.current && docNumber && docNumber !== 'S/N') {
        lines.push(`{{CENTER}}{{BARCODE:${docNumber}}}{{/CENTER}}`);
      }
    }
    lines.push(`${dateStr} ${timeStr}`);
    lines.push(`{{BOLD}}Cliente:{{/BOLD}} ${customerName}`);
    if (customerCedula) {
      lines.push(`{{BOLD}}C.I./RIF:{{/BOLD}} ${customerCedula}`);
    }
    if (sellerName) {
      lines.push(`{{BOLD}}Vendedor:{{/BOLD}} ${sellerName}`);
    }
    lines.push('{{LINE}}');

    // Items: cantidad y nombre destacados, codigo/ref y ubicacion (si tiene) en lineas secundarias
    for (const item of job.items) {
      const name = (item.name || 'Producto').toUpperCase();
      lines.push(`{{BOLD}}${item.quantity} x ${name}{{/BOLD}}`);
      const ref = item.supplierRef ? `  Ref: ${item.supplierRef}` : '';
      lines.push(`   Cod: ${item.code || '-'}${ref}`);
      const loc = (item.location || '').trim();
      if (loc) {
        lines.push(`   Ubicacion: ${loc}`);
      }
    }

    lines.push('{{LINE}}');
    lines.push(`{{BOLD}}Renglones: ${job.items.length}  |  Unidades: ${totalUnits}{{/BOLD}}`);

    // Seccion de firma de quien despacha / recibe
    lines.push('{{FEED:3}}');
    lines.push('________________________________');
    lines.push(`{{BOLD}}${signLabel}{{/BOLD}}`);
    lines.push('{{FEED:1}}');
    lines.push('{{CUT}}');

    return lines.join('\n');
  }, []);

  const handlePrint = useCallback(async (job: PrintJob) => {
    if (isPrinting.current) return;
    isPrinting.current = true;
    setPrinting(true);

    // Try printing via Trinity Agent first
    try {
      const { isAgentRunning, printTicket } = await import('@/lib/trinity-agent');
      const agentUp = await isAgentRunning();
      if (agentUp) {
        const content = buildTicketText(job);
        const printed = await printTicket(content);
        if (printed) {
          await reportPrinted(job.id);
          isPrinting.current = false;
          setPrinting(false);
          return;
        }
        // El agente estaba arriba pero la impresion fallo (papel, impresora, etc.)
        await reportFailed(job.id, 'El agente reporto error al imprimir (revise papel/impresora)');
        isPrinting.current = false;
        setPrinting(false);
        return;
      }
    } catch {}

    // Fallback: use window.print() (sin garantia de exito real -> se marca PRINTED)
    setCurrentJob(job);
    await new Promise((resolve) => setTimeout(resolve, 100));
    window.print();
    await reportPrinted(job.id);

    setCurrentJob(null);
    isPrinting.current = false;
    setPrinting(false);
  }, [buildTicketText, reportPrinted, reportFailed]);

  const fetchPendingJobs = useCallback(async () => {
    if (isPrinting.current || !printAreaId.current) return;

    try {
      const res = await fetch(
        `/api/proxy/print-jobs/pending?printAreaId=${printAreaId.current}`
      );
      if (!res.ok) return;

      const jobs: PrintJob[] = await res.json();
      setPendingCount(jobs.length);

      for (const job of jobs) {
        if (processedIds.current.has(job.id)) continue;
        processedIds.current.add(job.id);
        // Reservar antes de imprimir: si otra pestana/PC ya la tomo, saltarla
        const claimed = await claimJob(job.id);
        if (!claimed) continue;
        await handlePrint(job);
      }
    } catch {
      // Silently fail - will retry on next poll
    }
  }, [handlePrint, claimJob]);

  useEffect(() => {
    // Leer la zona configurada para esta PC desde localStorage
    const storedId = localStorage.getItem('printAreaId');
    const storedName = localStorage.getItem('printAreaName');
    printAreaId.current = storedId;
    setAreaName(storedId ? (storedName || null) : null);

    // Si hay id pero falta el nombre (config vieja), resolverlo del API
    if (storedId && !storedName) {
      fetch('/api/proxy/print-areas')
        .then(r => (r.ok ? r.json() : []))
        .then((areas: { id: string; name: string }[]) => {
          const found = areas.find(a => a.id === storedId);
          if (found) {
            localStorage.setItem('printAreaName', found.name);
            setAreaName(found.name);
          }
        })
        .catch(() => {});
    }

    // Polling inicial + intervalo
    fetchPendingJobs();
    const interval = setInterval(fetchPendingJobs, POLL_INTERVAL);
    return () => clearInterval(interval);
  }, [fetchPendingJobs]);

  // Aplicar un cambio de zona (desde esta pestana o desde otra)
  const applyAreaChange = useCallback((id: string | null, name: string | null) => {
    printAreaId.current = id;
    processedIds.current.clear();
    setAreaName(id ? name : null);
    setPendingCount(0);
    // Tomar pendientes de la nueva zona de inmediato, sin esperar al intervalo
    fetchPendingJobs();
  }, [fetchPendingJobs]);

  // Cambio desde ESTA pestana (Configuracion) -> evento custom
  useEffect(() => {
    function handleAreaChanged(e: Event) {
      const detail = (e as CustomEvent).detail || {};
      applyAreaChange(detail.id ?? null, detail.name ?? null);
    }
    window.addEventListener('printAreaChanged', handleAreaChanged);
    return () => window.removeEventListener('printAreaChanged', handleAreaChanged);
  }, [applyAreaChange]);

  // Cambio desde OTRA pestana -> evento nativo 'storage'
  useEffect(() => {
    function handleStorage(e: StorageEvent) {
      if (e.key === 'printAreaId') {
        applyAreaChange(e.newValue, localStorage.getItem('printAreaName'));
      }
    }
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [applyAreaChange]);

  return (
    <>
      {/* Indicador de estado en la PC de despacho (oculto al imprimir) */}
      {areaName && (
        <div
          className="print:hidden fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-full border border-slate-700 bg-slate-800/90 px-3 py-1.5 text-xs text-slate-200 shadow-lg backdrop-blur"
          title="Esta PC imprime las comandas de esta zona al cobrar"
        >
          {printing ? (
            <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
          ) : (
            <span className="h-2 w-2 rounded-full bg-green-400" />
          )}
          <span className="font-medium">Comandas:</span>
          <span>{areaName}</span>
          {printing ? (
            <span className="text-amber-400">imprimiendo…</span>
          ) : pendingCount > 0 ? (
            <span className="text-amber-400">{pendingCount} pend.</span>
          ) : null}
        </div>
      )}

      {/* Fallback de impresion via window.print() cuando el agente no esta */}
      {currentJob && (
        <div
          id="print-ticket"
          className="hidden print:block"
          style={{
            width: '80mm',
            fontFamily: "'Courier New', Courier, monospace",
            fontSize: '15px',
            fontWeight: 'bold',
            lineHeight: '1.35',
            color: '#000',
            padding: '2mm',
          }}
        >
          <style
            dangerouslySetInnerHTML={{
              __html: `
                @media print {
                  body * { visibility: hidden !important; }
                  #print-ticket,
                  #print-ticket * { visibility: visible !important; }
                  #print-ticket {
                    position: fixed !important;
                    left: 0 !important;
                    top: 0 !important;
                    width: 80mm !important;
                    font-weight: bold !important;
                    -webkit-print-color-adjust: exact;
                    print-color-adjust: exact;
                  }
                  @page { size: 80mm auto; margin: 0; }
                }
              `,
            }}
          />

          {/* Header */}
          <div style={{ textAlign: 'center', borderBottom: '2px solid #000', paddingBottom: '5px', marginBottom: '6px' }}>
            <div style={{ fontSize: '26px', fontWeight: 'bold', letterSpacing: '2px' }}>
              {currentJob.creditDebitNote ? 'DEVOLUCION' : 'COMANDA'}
            </div>
            <div style={{ fontSize: '20px', fontWeight: 'bold' }}>
              {currentJob.printArea.name}
            </div>
            {currentJob.isReprint && (
              <div style={{ fontSize: '16px', fontWeight: 'bold', marginTop: '2px' }}>** REIMPRESION **</div>
            )}
            {currentJob.creditDebitNote ? (
              <>
                <div style={{ fontSize: '16px', marginTop: '4px' }}>Nota: {currentJob.creditDebitNote.number}</div>
                {currentJob.creditDebitNote.invoice?.number && (
                  <div style={{ fontSize: '13px' }}>Factura afectada: {currentJob.creditDebitNote.invoice.number}</div>
                )}
              </>
            ) : (
              <div style={{ fontSize: '16px', marginTop: '4px' }}>
                Factura: {currentJob.invoice?.number || 'S/N'}
              </div>
            )}
            <div style={{ fontSize: '13px' }}>
              {new Date(currentJob.createdAt).toLocaleString('es-VE', { hour12: false })}
            </div>
          </div>

          {/* Cliente y vendedor (despacho los necesita) */}
          <div style={{ fontSize: '14px', fontWeight: 'bold', marginBottom: '6px' }}>
            <div>Cliente: {(currentJob.creditDebitNote ? currentJob.creditDebitNote.invoice?.customer?.name : currentJob.invoice?.customer?.name) || 'Contado'}</div>
            {(() => {
              const c = currentJob.creditDebitNote ? currentJob.creditDebitNote.invoice?.customer : currentJob.invoice?.customer;
              return c?.rif ? <div>C.I./RIF: {c.documentType ? `${c.documentType}-` : ''}{c.rif}</div> : null;
            })()}
            {(currentJob.creditDebitNote ? currentJob.creditDebitNote.invoice?.seller?.name : currentJob.invoice?.seller?.name) && (
              <div>Vendedor: {currentJob.creditDebitNote ? currentJob.creditDebitNote.invoice?.seller?.name : currentJob.invoice?.seller?.name}</div>
            )}
          </div>

          {/* Items: cada producto en bloque vertical, codigo/ref debajo del nombre */}
          <div>
            {currentJob.items.map((item, idx) => (
              <div
                key={idx}
                style={{
                  borderBottom: '1px dashed #000',
                  padding: '5px 0',
                }}
              >
                <div style={{ fontSize: '18px', fontWeight: 'bold' }}>
                  {item.quantity} x {(item.name || 'Producto').toUpperCase()}
                </div>
                <div style={{ fontSize: '13px', fontWeight: 'bold' }}>
                  Cod: {item.code || '-'}
                  {item.supplierRef ? `   Ref: ${item.supplierRef}` : ''}
                </div>
                {item.location?.trim() && (
                  <div style={{ fontSize: '13px', fontWeight: 'bold' }}>
                    Ubicacion: {item.location.trim()}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Footer */}
          <div style={{ marginTop: '6px', paddingTop: '4px', textAlign: 'center', fontSize: '15px', fontWeight: 'bold' }}>
            Renglones: {currentJob.items.length} | Unidades:{' '}
            {currentJob.items.reduce((sum, i) => sum + i.quantity, 0)}
          </div>

          {/* Seccion de firma de quien despacha */}
          <div style={{ marginTop: '28px', textAlign: 'center', fontSize: '13px', fontWeight: 'bold' }}>
            <div style={{ borderTop: '1px solid #000', paddingTop: '3px', margin: '0 auto', width: '85%' }}>
              {currentJob.creditDebitNote ? 'Recibido por (firma)' : 'Despachado por (firma)'}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
