import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatBytes, formatDate } from '../utils/formatters';

function getScoreRgb(score, totalFindings) {
  if (totalFindings === 0 || score >= 90) return [34, 197, 94];
  if (score >= 70) return [56, 189, 248];
  if (score >= 40) return [245, 158, 11];
  return [244, 63, 94];
}

export function exportScanReportPdf(scan) {
  if (!scan) return;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 42;
  const contentWidth = pageWidth - margin * 2;

  // Dark cybersecurity header band
  doc.setFillColor(10, 13, 20);
  doc.rect(0, 0, pageWidth, 128, 'F');

  // Subtle purple/blue top accent bar
  doc.setFillColor(139, 92, 246);
  doc.rect(0, 0, pageWidth * 0.62, 4, 'F');
  doc.setFillColor(56, 189, 248);
  doc.rect(pageWidth * 0.62, 0, pageWidth * 0.38, 4, 'F');

  doc.setTextColor(241, 245, 249);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text('VibeShield Security Audit Report', margin, 48);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(164, 176, 197);
  doc.text('Build with AI. Scan before you ship.', margin, 66);

  if (scan.isDemo) {
    doc.setFillColor(245, 158, 11);
    doc.roundedRect(margin, 82, 180, 22, 4, 4, 'F');
    doc.setTextColor(10, 13, 20);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('SAMPLE REPORT — DEMO DATA', margin + 12, 96.5);
  } else {
    doc.setTextColor(114, 128, 153);
    doc.setFontSize(9);
    doc.text(`Generated ${formatDate(new Date().toISOString())}`, margin, 94);
  }

  // Score badge on header right
  const scoreRgb = getScoreRgb(scan.score, scan.severityCounts?.total || 0);
  doc.setFillColor(16, 20, 31);
  doc.setDrawColor(...scoreRgb);
  doc.setLineWidth(1.6);
  doc.roundedRect(pageWidth - margin - 110, 28, 110, 74, 8, 8, 'FD');

  doc.setTextColor(...scoreRgb);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(28);
  doc.text(String(scan.score), pageWidth - margin - 55, 65, { align: 'center' });

  doc.setTextColor(164, 176, 197);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text('/ 100 EST. SCORE', pageWidth - margin - 55, 82, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text(String(scan.scoreLabel || '').toUpperCase(), pageWidth - margin - 55, 95, {
    align: 'center',
  });

  // Repository metadata grid
  let y = 152;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Repository Details', margin, y);
  y += 10;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    styles: {
      fontSize: 9,
      cellPadding: 7,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
    },
    headStyles: { fillColor: [241, 245, 249], textColor: [71, 85, 105], fontStyle: 'bold' },
    body: [
      ['Repository', scan.repositoryName || '—', 'Default Branch', scan.defaultBranch || '—'],
      ['URL', scan.repositoryUrl || '—', 'Scan Date', formatDate(scan.scannedAt)],
      [
        'Files Scanned',
        `${scan.filesScanned || 0}${scan.truncated ? ' (capped at MVP limit)' : ''}`,
        'Content Analyzed',
        formatBytes(scan.totalBytesScanned || 0),
      ],
    ],
    columnStyles: {
      0: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 88 },
      2: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 92 },
    },
  });

  y = doc.lastAutoTable.finalY + 22;

  // Severity counts distribution row
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('Finding Distribution', margin, y);
  y += 10;

  const counts = scan.severityCounts || { critical: 0, high: 0, medium: 0, low: 0, total: 0 };
  const boxes = [
    { label: 'CRITICAL (-25)', count: counts.critical, rgb: [244, 63, 94] },
    { label: 'HIGH (-15)', count: counts.high, rgb: [251, 146, 60] },
    { label: 'MEDIUM (-8)', count: counts.medium, rgb: [245, 158, 11] },
    { label: 'LOW (-3)', count: counts.low, rgb: [56, 189, 248] },
  ];
  const gap = 10;
  const boxWidth = (contentWidth - gap * 3) / 4;

  boxes.forEach((box, idx) => {
    const bx = margin + idx * (boxWidth + gap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(...box.rgb);
    doc.setLineWidth(1.1);
    doc.roundedRect(bx, y, boxWidth, 52, 6, 6, 'FD');

    doc.setTextColor(...box.rgb);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.text(String(box.count), bx + 12, y + 27);

    doc.setTextColor(71, 85, 105);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text(box.label, bx + 12, y + 42);
  });

  y += 74;

  // AI Executive Summary (if available)
  if (scan.aiAnalysis?.status === 'completed' && scan.aiAnalysis.executiveSummary) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(
      scan.isDemo ? 'Sample AI Summary (Demo)' : `AI Executive Summary (${scan.aiAnalysis.model || 'Gemini'})`,
      margin,
      y
    );
    y += 14;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    const summaryLines = doc.splitTextToSize(scan.aiAnalysis.executiveSummary, contentWidth);
    doc.text(summaryLines, margin, y);
    y += summaryLines.length * 13 + 12;

    if (scan.aiAnalysis.topPriorities?.length > 0) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      doc.text('Top Remediation Priorities:', margin, y);
      y += 13;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(51, 65, 85);
      for (const pri of scan.aiAnalysis.topPriorities.slice(0, 5)) {
        const lines = doc.splitTextToSize(`• ${pri}`, contentWidth - 10);
        doc.text(lines, margin + 6, y);
        y += lines.length * 12 + 2;
      }
      y += 10;
    }
  }

  // Detailed findings table
  if (y > pageHeight - 160) {
    doc.addPage();
    y = 48;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(`Detailed Findings (${scan.findings?.length || 0})`, margin, y);
  y += 10;

  const aiMap = new Map(
    (scan.aiAnalysis?.findingAnalyses || []).map((a) => [a.findingId, a])
  );

  if (!scan.findings || scan.findings.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    doc.text(
      'Zero rule matches were reported by VibeShield’s Semgrep rules. Note: this does not guarantee complete security.',
      margin,
      y + 12
    );
    y += 32;
  } else {
    const rows = scan.findings.map((f) => {
      const ai = aiMap.get(f.id);
      const fixText = ai?.remediationSteps?.length
        ? ai.remediationSteps.slice(0, 2).join(' ')
        : f.recommendedFix;
      return [
        f.severity.toUpperCase(),
        `${f.title}\n${f.ruleId}`,
        `${f.filePath}:${f.line}`,
        f.evidence,
        fixText,
      ];
    });

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Severity', 'Vulnerability / Rule', 'Location', 'Redacted Evidence', 'Recommended Fix']],
      body: rows,
      theme: 'striped',
      styles: {
        fontSize: 7.5,
        cellPadding: 6,
        overflow: 'linebreak',
        textColor: [30, 41, 59],
        valign: 'top',
      },
      headStyles: {
        fillColor: [15, 23, 42],
        textColor: [241, 245, 249],
        fontStyle: 'bold',
      },
      columnStyles: {
        0: { cellWidth: 50, fontStyle: 'bold' },
        1: { cellWidth: 112 },
        2: { cellWidth: 88 },
        3: { cellWidth: 112, font: 'courier', fontSize: 6.8 },
        4: { cellWidth: 'auto' },
      },
      didParseCell(hookData) {
        if (hookData.section === 'body' && hookData.column.index === 0) {
          const val = String(hookData.cell.raw || '').toLowerCase();
          if (val === 'critical') hookData.cell.styles.textColor = [225, 29, 72];
          else if (val === 'high') hookData.cell.styles.textColor = [234, 88, 12];
          else if (val === 'medium') hookData.cell.styles.textColor = [217, 119, 6];
          else hookData.cell.styles.textColor = [2, 132, 199];
        }
      },
    });
    y = doc.lastAutoTable.finalY + 22;
  }

  // Disclaimer box
  const disclaimerText =
    scan.disclaimer ||
    'Static-analysis findings can contain false positives and cannot detect all runtime, architectural, or dependency vulnerabilities. This report is not a penetration test and zero findings does not mean a repository is completely secure.';
  const disclaimerLines = doc.splitTextToSize(disclaimerText, contentWidth - 24);
  const boxHeight = disclaimerLines.length * 11.5 + 32;

  if (y + boxHeight > pageHeight - 40) {
    doc.addPage();
    y = 48;
  }

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, y, contentWidth, boxHeight, 6, 6, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('IMPORTANT DISCLAIMER & SCORING METHODOLOGY', margin + 12, y + 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(disclaimerLines, margin + 12, y + 30);

  // Page footer numbering
  const totalPages = doc.internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i += 1) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `VibeShield Security Audit • ${scan.repositoryName}${scan.isDemo ? ' [DEMO]' : ''}`,
      margin,
      pageHeight - 20
    );
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, pageHeight - 20, {
      align: 'right',
    });
  }

  const safeSlug = String(scan.repositoryName || 'report')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .toLowerCase();
  const suffix = scan.isDemo ? '-demo' : '';
  doc.save(`vibeshield-${safeSlug}${suffix}.pdf`);
}
