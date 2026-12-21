import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';

export interface InternshipCertificatePdfData {
  name: string;
  programTitle: string;
  domain: string;
  role: string;
  duration: string;
  credentialId: string;
  completionDate: string;
  verificationUrl: string;
}

export interface CertificatePdfData {
  name: string;
  courseName: string;
  grade: string;
  credentialId: string;
  completionDate: string;
  verificationUrl: string;
}

/**
 * Generate a v2 certificate PDF (landscape A4) with a scannable QR code.
 * Runs fully server-side; returns a Buffer.
 */
export const buildCertificatePdf = async (data: CertificatePdfData): Promise<Buffer> => {
  const qrBuffer = await QRCode.toBuffer(data.verificationUrl, { width: 140, margin: 1 });

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 0 });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const W = doc.page.width;
    const H = doc.page.height;

    // Background + borders
    doc.rect(0, 0, W, H).fill('#0b1220');
    doc.rect(28, 28, W - 56, H - 56).lineWidth(2).stroke('#f1be32');
    doc.rect(38, 38, W - 76, H - 76).lineWidth(0.8).stroke('#334155');

    // Header
    doc.fillColor('#f1be32').font('Helvetica-Bold').fontSize(13)
      .text('EDUNEXUS PRO', 0, 70, { align: 'center', width: W, characterSpacing: 3 });
    doc.fillColor('#e2e8f0').font('Helvetica').fontSize(10)
      .text('VERIFIABLE TRAINING CREDENTIAL', 0, 92, { align: 'center', width: W, characterSpacing: 2 });

    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(34)
      .text('Certificate of Completion', 0, 132, { align: 'center', width: W });

    doc.fillColor('#94a3b8').font('Helvetica').fontSize(12)
      .text('This certifies that', 0, 195, { align: 'center', width: W });

    doc.fillColor('#f8fafc').font('Helvetica-Bold').fontSize(32)
      .text(data.name || 'EduNexus Learner', 0, 222, { align: 'center', width: W });

    doc.fillColor('#94a3b8').font('Helvetica').fontSize(12)
      .text('has successfully completed the course', 0, 275, { align: 'center', width: W });

    doc.fillColor('#f1be32').font('Helvetica-Bold').fontSize(22)
      .text(data.courseName, 60, 304, { align: 'center', width: W - 120 });

    // Details row
    doc.fillColor('#103a53').rect(70, 365, 240, 72).fill('#111c2e');
    doc.rect(70, 365, 240, 72).lineWidth(0.8).stroke('#334155');
    doc.fillColor('#94a3b8').font('Helvetica-Bold').fontSize(9).text('GRADE', 86, 378);
    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(18).text(String(data.grade || '—'), 86, 394);

    doc.rect(330, 365, 260, 72).fill('#111c2e');
    doc.rect(330, 365, 260, 72).lineWidth(0.8).stroke('#334155');
    doc.fillColor('#94a3b8').font('Helvetica-Bold').fontSize(9).text('COMPLETION DATE', 346, 378);
    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(14).text(data.completionDate || '—', 346, 398);

    doc.rect(610, 365, 280, 72).fill('#111c2e');
    doc.rect(610, 365, 280, 72).lineWidth(0.8).stroke('#334155');
    doc.fillColor('#94a3b8').font('Helvetica-Bold').fontSize(9).text('CREDENTIAL ID', 626, 378);
    doc.fillColor('#7dd3fc').font('Courier-Bold').fontSize(10).text(data.credentialId, 626, 398, { width: 250 });

    // QR + verification text
    doc.image(qrBuffer, W - 150, H - 190, { width: 96, height: 96 });
    doc.fillColor('#94a3b8').font('Helvetica').fontSize(8)
      .text('Scan to verify', W - 160, H - 88, { width: 116, align: 'center' });
    doc.fillColor('#7dd3fc').font('Helvetica').fontSize(8)
      .text(data.verificationUrl, 70, H - 108, { width: W - 260 });
    doc.fillColor('#64748b').font('Helvetica').fontSize(9)
      .text('This credential is publicly verifiable at the URL above. EduNexus Pro Credential Registry.', 70, H - 90, { width: W - 260 });

    // Signatory line
    doc.moveTo(W - 320, H - 210).lineTo(W - 190, H - 210).lineWidth(0.8).stroke('#64748b');
    doc.fillColor('#cbd5e1').font('Helvetica-Bold').fontSize(9)
      .text('Authorized Signatory', W - 340, H - 200, { width: 180, align: 'center' });
    doc.fillColor('#94a3b8').font('Helvetica').fontSize(8)
      .text('EduNexus Pro', W - 340, H - 186, { width: 180, align: 'center' });

    doc.end();
  });
};

/**
 * P5-005: Internship Completion Certificate PDF (landscape A4 + QR).
 * Same visual language as the training certificate; only the labels/fields
 * differ (internship domain, role, duration). Returns a Buffer.
 */
export const buildInternshipCertificatePdf = async (data: InternshipCertificatePdfData): Promise<Buffer> => {
  const qrBuffer = await QRCode.toBuffer(data.verificationUrl, { width: 140, margin: 1 });

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 0 });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const W = doc.page.width;
    const H = doc.page.height;

    doc.rect(0, 0, W, H).fill('#0b1220');
    doc.rect(28, 28, W - 56, H - 56).lineWidth(2).stroke('#f1be32');
    doc.rect(38, 38, W - 76, H - 76).lineWidth(0.8).stroke('#334155');

    doc.fillColor('#f1be32').font('Helvetica-Bold').fontSize(13)
      .text('EDUNEXUS PRO', 0, 70, { align: 'center', width: W, characterSpacing: 3 });
    doc.fillColor('#e2e8f0').font('Helvetica').fontSize(10)
      .text('VERIFIABLE INTERNSHIP CREDENTIAL', 0, 92, { align: 'center', width: W, characterSpacing: 2 });

    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(34)
      .text('Certificate of Internship', 0, 130, { align: 'center', width: W });

    doc.fillColor('#94a3b8').font('Helvetica').fontSize(12)
      .text('This certifies that', 0, 190, { align: 'center', width: W });

    doc.fillColor('#f8fafc').font('Helvetica-Bold').fontSize(32)
      .text(data.name || 'EduNexus Intern', 0, 216, { align: 'center', width: W });

    doc.fillColor('#94a3b8').font('Helvetica').fontSize(12)
      .text('has successfully completed the internship program', 0, 268, { align: 'center', width: W });

    doc.fillColor('#f1be32').font('Helvetica-Bold').fontSize(21)
      .text(data.programTitle || 'Internship Program', 60, 296, { align: 'center', width: W - 120 });

    doc.fillColor('#94a3b8').font('Helvetica').fontSize(10)
      .text(`${data.domain || '—'}  ·  ${data.role || '—'}`, 60, 330, { align: 'center', width: W - 120 });

    doc.fillColor('#103a53').rect(70, 365, 240, 72).fill('#111c2e');
    doc.rect(70, 365, 240, 72).lineWidth(0.8).stroke('#334155');
    doc.fillColor('#94a3b8').font('Helvetica-Bold').fontSize(9).text('ROLE / DOMAIN', 86, 378);
    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(14)
      .text(`${data.role || '—'}`, 86, 398, { width: 212, ellipsis: true });

    doc.rect(330, 365, 260, 72).fill('#111c2e');
    doc.rect(330, 365, 260, 72).lineWidth(0.8).stroke('#334155');
    doc.fillColor('#94a3b8').font('Helvetica-Bold').fontSize(9).text('DURATION / PERIOD', 346, 378);
    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(12)
      .text(`${data.duration || '—'}  ·  ${data.completionDate || '—'}`, 346, 398, { width: 232, ellipsis: true });

    doc.rect(610, 365, 280, 72).fill('#111c2e');
    doc.rect(610, 365, 280, 72).lineWidth(0.8).stroke('#334155');
    doc.fillColor('#94a3b8').font('Helvetica-Bold').fontSize(9).text('CREDENTIAL ID', 626, 378);
    doc.fillColor('#7dd3fc').font('Courier-Bold').fontSize(10).text(data.credentialId, 626, 398, { width: 250 });

    doc.image(qrBuffer, W - 150, H - 190, { width: 96, height: 96 });
    doc.fillColor('#94a3b8').font('Helvetica').fontSize(8)
      .text('Scan to verify', W - 160, H - 88, { width: 116, align: 'center' });
    doc.fillColor('#7dd3fc').font('Helvetica').fontSize(8)
      .text(data.verificationUrl, 70, H - 108, { width: W - 260 });
    doc.fillColor('#64748b').font('Helvetica').fontSize(9)
      .text('This credential is publicly verifiable at the URL above. EduNexus Pro Credential Registry.', 70, H - 90, { width: W - 260 });

    doc.moveTo(W - 320, H - 210).lineTo(W - 190, H - 210).lineWidth(0.8).stroke('#64748b');
    doc.fillColor('#cbd5e1').font('Helvetica-Bold').fontSize(9)
      .text('Authorized Signatory', W - 340, H - 200, { width: 180, align: 'center' });
    doc.fillColor('#94a3b8').font('Helvetica').fontSize(8)
      .text('EduNexus Pro', W - 340, H - 186, { width: 180, align: 'center' });

    doc.end();
  });
};
