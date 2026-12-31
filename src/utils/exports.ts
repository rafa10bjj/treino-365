import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type { Workout } from '../types';
import { countUniqueDays, formatDateBR, formatKm, getDaysInYear } from './dates';

export interface ExportReportPayload {
  userName: string;
  periodLabel: string;
  periodSlug: string;
  totalDaysInPeriod: number;
  year: number;
  workouts: Workout[];
  annualUniqueDays: number;
}

interface ModalitySummaryRow {
  name: string;
  count: number;
  uniqueDays: number;
  totalKm: number;
  sharePct: string;
}

function computeModalityBreakdown(workouts: Workout[]): ModalitySummaryRow[] {
  const map = new Map<string, { name: string; count: number; dates: Set<string>; totalKm: number }>();
  for (const w of workouts) {
    const entry = map.get(w.modalityName) || {
      name: w.modalityName,
      count: 0,
      dates: new Set<string>(),
      totalKm: 0,
    };
    entry.count += 1;
    entry.dates.add(w.date);
    if (typeof w.distanceKm === 'number' && w.distanceKm > 0) {
      entry.totalKm += w.distanceKm;
    }
    map.set(w.modalityName, entry);
  }
  const total = workouts.length || 1;
  return Array.from(map.values())
    .sort((a, b) => b.count - a.count)
    .map((m) => ({
      name: m.name,
      count: m.count,
      uniqueDays: m.dates.size,
      totalKm: Number(m.totalKm.toFixed(2)),
      sharePct: `${Math.round((m.count / total) * 100)}%`,
    }));
}

export function exportPeriodPDF(payload: ExportReportPayload): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const uniqueDays = countUniqueDays(payload.workouts);
  const consistencyPct =
    payload.totalDaysInPeriod > 0
      ? ((uniqueDays / payload.totalDaysInPeriod) * 100).toFixed(1).replace('.', ',')
      : '0,0';
  const totalKm = payload.workouts.reduce((sum, w) => sum + (w.distanceKm || 0), 0);
  const daysInYear = getDaysInYear(payload.year);
  const breakdown = computeModalityBreakdown(payload.workouts);

  // Header banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 34, 'F');
  doc.setTextColor(16, 185, 129);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('Treino 365', 14, 15);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'normal');
  doc.text(`Relatório de Treinos — ${payload.periodLabel}`, 14, 23);
  doc.setFontSize(9);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Atleta: ${payload.userName}   •   Gerado em ${new Date().toLocaleDateString('pt-BR')}`,
    14,
    29,
  );

  // KPI cards row
  const kpis = [
    { title: 'Total de Treinos', value: String(payload.workouts.length) },
    { title: 'Dias Treinados', value: `${uniqueDays} / ${payload.totalDaysInPeriod} (${consistencyPct}%)` },
    { title: `Contador ${payload.year}`, value: `${payload.annualUniqueDays} / ${daysInYear}` },
    { title: 'Distância Total', value: `${formatKm(totalKm)} km` },
  ];

  kpis.forEach((kpi, idx) => {
    const x = 14 + idx * 46;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, 40, 43, 20, 2, 2, 'FD');
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.text(kpi.title, x + 3, 46);
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text(kpi.value, x + 3, 55);
  });

  // Modality summary table
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Resumo por Modalidade', 14, 71);

  autoTable(doc, {
    startY: 75,
    head: [['Modalidade', 'Treinos', 'Dias Únicos', 'Participação', 'Distância (km)']],
    body:
      breakdown.length > 0
        ? breakdown.map((b) => [
            b.name,
            String(b.count),
            String(b.uniqueDays),
            b.sharePct,
            b.totalKm > 0 ? `${formatKm(b.totalKm)} km` : '—',
          ])
        : [['Nenhum treino registrado neste período', '0', '0', '0%', '—']],
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 9 },
    bodyStyles: { fontSize: 9, textColor: [30, 41, 59] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 14, right: 14 },
  });

  const afterBreakdownY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 110;

  // Detailed workouts log
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Registro Detalhado de Treinos', 14, afterBreakdownY + 12);

  const sorted = [...payload.workouts].sort((a, b) =>
    `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`),
  );

  autoTable(doc, {
    startY: afterBreakdownY + 16,
    head: [['Data', 'Hora', 'Modalidade', 'Distância', 'Descrição']],
    body:
      sorted.length > 0
        ? sorted.map((w) => [
            formatDateBR(w.date),
            w.time,
            w.modalityName,
            w.distanceKm && w.distanceKm > 0 ? `${formatKm(w.distanceKm)} km` : '—',
            w.description?.trim() || '—',
          ])
        : [['—', '—', 'Nenhum registro', '—', '—']],
    headStyles: { fillColor: [16, 185, 129], textColor: [255, 255, 255], fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
    columnStyles: {
      0: { cellWidth: 24 },
      1: { cellWidth: 16 },
      2: { cellWidth: 34 },
      3: { cellWidth: 22 },
      4: { cellWidth: 'auto' },
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 14, right: 14 },
  });

  doc.save(`treino365-${payload.periodSlug}.pdf`);
}

export function exportPeriodExcel(payload: ExportReportPayload): void {
  const uniqueDays = countUniqueDays(payload.workouts);
  const consistencyPct =
    payload.totalDaysInPeriod > 0
      ? Number(((uniqueDays / payload.totalDaysInPeriod) * 100).toFixed(1))
      : 0;
  const totalKm = Number(
    payload.workouts.reduce((sum, w) => sum + (w.distanceKm || 0), 0).toFixed(2),
  );
  const daysInYear = getDaysInYear(payload.year);
  const breakdown = computeModalityBreakdown(payload.workouts);

  const summaryRows = [
    ['Treino 365 — Relatório de Treinos'],
    ['Período', payload.periodLabel],
    ['Atleta', payload.userName],
    ['Gerado em', new Date().toLocaleDateString('pt-BR')],
    [],
    ['Indicador', 'Valor'],
    ['Total de Treinos no Período', payload.workouts.length],
    ['Dias Únicos Treinados no Período', `${uniqueDays} de ${payload.totalDaysInPeriod}`],
    ['Consistência no Período (%)', consistencyPct],
    [`Contador Anual (${payload.year})`, `${payload.annualUniqueDays} de ${daysInYear}`],
    ['Distância Total (km)', totalKm],
    [],
    ['Modalidade', 'Treinos', 'Dias Únicos', 'Participação', 'Distância (km)'],
    ...breakdown.map((b) => [b.name, b.count, b.uniqueDays, b.sharePct, b.totalKm]),
  ];

  const sorted = [...payload.workouts].sort((a, b) =>
    `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`),
  );

  const detailRows = [
    ['Data', 'Hora', 'Modalidade', 'Distância (km)', 'Descrição', 'Foto Anexada'],
    ...sorted.map((w) => [
      formatDateBR(w.date),
      w.time,
      w.modalityName,
      w.distanceKm && w.distanceKm > 0 ? w.distanceKm : '',
      w.description || '',
      w.photoDataUrl ? 'Sim' : 'Não',
    ]),
  ];

  const wb = XLSX.utils.book_new();
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 34 }, { wch: 24 }, { wch: 16 }, { wch: 16 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Resumo');

  const wsDetails = XLSX.utils.aoa_to_sheet(detailRows);
  wsDetails['!cols'] = [
    { wch: 14 },
    { wch: 10 },
    { wch: 20 },
    { wch: 16 },
    { wch: 48 },
    { wch: 14 },
  ];
  XLSX.utils.book_append_sheet(wb, wsDetails, 'Treinos');

  XLSX.writeFile(wb, `treino365-${payload.periodSlug}.xlsx`);
}
