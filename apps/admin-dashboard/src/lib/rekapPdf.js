import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

/**
 * Generate & download official Balitbangda Policy Paper Rekap PDF
 * Format: TAHUN (merged/rowSpan) | NO. (reset per tahun) | URAIAN | KET (kosong)
 */
export function downloadRekapPdf({ documents = [], selectedYear = '', unitKerjaName = '', sort = 'newest' }) {
    const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    // Group documents by year
    const yearMap = new Map();
    for (const item of documents) {
        const y = Number(item.year) || 0;
        if (!yearMap.has(y)) yearMap.set(y, []);
        yearMap.get(y).push(item);
    }

    const sortedYears = Array.from(yearMap.keys()).sort((a, b) =>
        sort === 'oldest' ? a - b : b - a
    );

    const validYears = sortedYears.filter((y) => y > 0);
    const minYear = validYears.length > 0 ? Math.min(...validYears) : null;
    const maxYear = validYears.length > 0 ? Math.max(...validYears) : null;

    let yearLabel = '';
    if (selectedYear) {
        yearLabel = ` TAHUN ${selectedYear}`;
    } else if (minYear && maxYear) {
        yearLabel = minYear === maxYear ? ` TAHUN ${minYear}` : ` TAHUN ${minYear} – ${maxYear}`;
    }

    const titleText = `DAFTAR KAJIAN POLICY PAPER${yearLabel}`;
    const subtitleText = 'BADAN PENELITIAN DAN PENGEMBANGAN DAERAH PROVINSI LAMPUNG';

    // Header Title
    doc.setFont('times', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(0, 0, 0);
    doc.text(titleText, pageWidth / 2, 18, { align: 'center' });

    doc.setFont('times', 'normal');
    doc.setFontSize(10);
    doc.text(subtitleText, pageWidth / 2, 24, { align: 'center' });

    let startY = 30;
    if (unitKerjaName) {
        doc.setFont('times', 'italic');
        doc.setFontSize(9.5);
        doc.text(`Unit Kerja / Bidang: ${unitKerjaName}`, pageWidth / 2, 29.5, { align: 'center' });
        startY = 34;
    }

    // Build table rows with merged TAHUN (rowSpan) & reset NO. per year
    const body = [];
    for (const year of sortedYears) {
        const group = yearMap.get(year) || [];
        group.forEach((item, idx) => {
            const row = [];
            if (idx === 0) {
                row.push({
                    content: year > 0 ? String(year) : '-',
                    rowSpan: group.length,
                    styles: {
                        halign: 'center',
                        valign: 'middle',
                        fontStyle: 'bold',
                    },
                });
            }
            row.push({
                content: `${idx + 1}.`,
                styles: { halign: 'center', valign: 'top' },
            });
            row.push({
                content: item.title || '-',
                styles: { halign: 'left', valign: 'top' },
            });
            row.push({
                content: '',
                styles: { halign: 'left', valign: 'top' },
            });
            body.push(row);
        });
    }

    const printedDate = new Date().toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
    });

    autoTable(doc, {
        startY,
        margin: { top: 18, right: 15, bottom: 18, left: 15 },
        theme: 'grid',
        head: [['TAHUN', 'NO.', 'URAIAN', 'KET']],
        body,
        styles: {
            font: 'times',
            fontSize: 10.5,
            textColor: [0, 0, 0],
            lineColor: [0, 0, 0],
            lineWidth: 0.25,
            cellPadding: { top: 2.6, right: 3, bottom: 2.6, left: 3 },
            overflow: 'linebreak',
        },
        headStyles: {
            fillColor: [255, 255, 255],
            textColor: [0, 0, 0],
            fontStyle: 'bold',
            halign: 'center',
            valign: 'middle',
            lineColor: [0, 0, 0],
            lineWidth: 0.3,
        },
        columnStyles: {
            0: { cellWidth: 26 },
            1: { cellWidth: 14 },
            2: { cellWidth: 100 },
            3: { cellWidth: 40 },
        },
        didDrawPage: (data) => {
            doc.setFont('times', 'italic');
            doc.setFontSize(8.5);
            doc.setTextColor(90, 90, 90);
            doc.text(`Dicetak: ${printedDate}`, 15, pageHeight - 10);
            doc.text(`Halaman ${data.pageNumber}`, pageWidth - 15, pageHeight - 10, {
                align: 'right',
            });
        },
    });

    const suffix = selectedYear
        ? selectedYear
        : minYear && maxYear
        ? minYear === maxYear
            ? String(minYear)
            : `${minYear}-${maxYear}`
        : 'semua_tahun';

    doc.save(`rekap_policy_paper_balitbangda_${suffix}.pdf`);
}
