// Issue #102: internship template. Mirrors Certificate.tsx (training) exactly — keep both visually in sync.
// Consumes GET /api/certificate/internship/:internshipId (owner-or-admin) and renders the
// Internship Completion Certificate with the same frame/colors/fonts/QR/signature/print CSS
// as the training certificate. Only the certificate content differs.
import { useEffect, useState, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { Award, Download, Printer, ShieldCheck } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

const InternshipCertificate = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const certRef = useRef<HTMLDivElement>(null);

  // Extract internshipId from URL query parameters: e.g. /internship-certificate?internshipId=<id>
  const getQueryParam = (name: string) => {
    const match = RegExp('[?&]' + name + '=([^&]*)').exec(window.location.search);
    return match ? decodeURIComponent(match[1]) : null;
  };
  const internshipId = getQueryParam('internshipId');

  useEffect(() => {
    if (!internshipId) {
      setError('No internship selected. Open this page from your internship record.');
      setLoading(false);
      return;
    }

    const fetchData = async () => {
      try {
        const res = await api.get(`/certificate/internship/${internshipId}`);
        setData(res.data);
      } catch (err: any) {
        console.error(err);
        setError(err.response?.data?.message || 'Failed to fetch certificate. Make sure the internship is completed and a certificate has been issued.');
      } finally {
        setLoading(false);
      }
    };
    if (user?.id) {
      fetchData();
    }
  }, [user?.id, internshipId]);

  // P5-005: server-rendered PDF download (same flow as the course certificate).
  const handleDownloadPdf = async () => {
    if (!internshipId || downloadingPdf) return;
    setDownloadingPdf(true);
    setPdfError(null);
    try {
      const res = await api.get(`/certificate/internship/${encodeURIComponent(internshipId)}/pdf`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `EduNexus-Internship-Certificate-${data?.credentialId || internshipId}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      setPdfError(typeof msg === 'string' ? msg : 'Could not download PDF certificate.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 text-center space-y-4 bg-nx-bg min-h-screen text-nx-text-muted">
        <h1 className="sr-only">Internship certificate</h1>
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-nx-accent mx-auto"></div>
        <p className="text-sm font-semibold uppercase tracking-widest">Verifying internship credentials and rendering certified credentials...</p>
      </div>
    );
  }

  // Missing internshipId is a routing error for everyone (including ADMIN preview) —
  // there is no "default internship" the way /certificate defaults to courseId=C.
  if ((error || !data) && (user?.role !== 'ADMIN' || !internshipId)) {
    return (
      <div className="max-w-md mx-auto text-center py-16 space-y-4">
        <h1 className="sr-only">Internship certificate</h1>
        <Award className="text-red-500 mx-auto" size={48} />
        <h2 className="text-xl font-bold">Access Blocked</h2>
        <p className="text-nx-text-muted text-sm">{error || 'Certificate not generated yet.'}</p>
        <button type="button"
          onClick={() => navigate('/dashboard')}
          className="px-6 py-2 bg-slate-800 border border-slate-700 hover:bg-slate-700 rounded-lg text-sm transition"
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  // Fallback for admin preview when the target internship has no certificate data yet.
  // PRIVACY (#100): never inject a fabricated person's identity — use the viewer's OWN
  // fields or neutral placeholders instead.
  const displayData = data || {
    name: user?.name || '—',
    fatherName: user?.fatherName || '—',
    collegeName: user?.collegeName || '—',
    branchName: user?.branchName || '—',
    programTitle: '—',
    domain: '—',
    role: '—',
    duration: '—',
    performanceGrade: null,
    startDate: '—',
    endDate: '—',
    credentialId: '—',
    verificationStatus: 'PENDING',
    internshipId: '—'
  };

  const detailRows: Array<[string, string]> = [
    ['Internship Domain', displayData.domain || '—'],
    ['Role', displayData.role || '—'],
    ['Duration', displayData.duration || '—'],
    ['Internship Period', `${displayData.startDate} — ${displayData.endDate}`],
    ['Certificate ID', displayData.credentialId],
    ['Issue Date', displayData.endDate]
  ];

  return (
    <div className="py-6 flex flex-col items-center max-w-5xl mx-auto px-4 space-y-6 print-container animate-fade-in">
      <h1 className="sr-only">Internship certificate</h1>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@400;700&family=Montserrat:wght@400;600;700&display=swap');

        .cert-body-style {
          font-family: 'Montserrat', sans-serif;
        }

        /* Certificate Container adapted for web + print scaling */
        .certificate-container {
            width: 100%;
            max-width: 950px;
            aspect-ratio: 297 / 210;
            background: radial-gradient(circle, #0a1128 0%, #020617 100%);
            color: #ffffff;
            padding: 55px 65px;
            box-sizing: border-box;
            position: relative;
            border: 8px solid #b392ac;
            overflow: hidden;
            box-shadow: 0 0 50px rgba(0,0,0,0.5);
            display: flex;
            flex-direction: column;
            justify-content: space-between;
        }

        /* Tech/Circuit Style Inner Border Design */
        .certificate-container::before {
            content: '';
            position: absolute;
            top: 15px; left: 15px; right: 15px; bottom: 15px;
            border: 2px solid #d4af37;
            pointer-events: none;
        }

        /* Decorative Corners */
        .corner {
            position: absolute;
            width: 40px;
            height: 40px;
            border: 4px solid #d4af37;
            pointer-events: none;
        }
        .top-left { top: 25px; left: 25px; border-right: none; border-bottom: none; }
        .top-right { top: 25px; right: 25px; border-left: none; border-bottom: none; }
        .bottom-left { bottom: 25px; left: 25px; border-right: none; border-top: none; }
        .bottom-right { bottom: 25px; right: 25px; border-left: none; border-top: none; }

        .content {
            text-align: center;
            position: relative;
            z-index: 2;
            height: 100%;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
        }

        .logo-area {
            font-family: 'Cinzel', serif;
            font-size: 34px;
            font-weight: 700;
            color: #d4af37;
            letter-spacing: 5px;
            margin-top: 5px;
            text-shadow: 0px 0px 10px rgba(212, 175, 55, 0.3);
        }

        .sub-logo {
            font-size: 11px;
            letter-spacing: 4px;
            color: #94a3b8;
            text-transform: uppercase;
            margin-top: 3px;
            margin-bottom: 15px;
        }

        .cert-title {
            font-family: 'Cinzel', serif;
            font-size: 22px;
            color: #ffffff;
            letter-spacing: 2px;
            margin-bottom: 3px;
        }

        .conferred-text {
            font-size: 11px;
            text-transform: uppercase;
            color: #94a3b8;
            letter-spacing: 3px;
            margin-bottom: 10px;
        }

        .student-name {
            font-family: 'Cinzel', serif;
            font-size: 40px;
            font-weight: 700;
            color: #d4af37;
            margin: 10px 0;
            letter-spacing: 2px;
            text-shadow: 0px 2px 4px rgba(0,0,0,0.5);
        }

        .details-text {
            font-size: 14px;
            line-height: 1.7;
            color: #e2e8f0;
            max-width: 800px;
            margin: 0 auto;
        }

        .highlight {
            color: #ffffff;
            font-weight: 600;
        }

        .course-box {
            display: inline-block;
            border: 2px solid #d4af37;
            background: rgba(212, 175, 55, 0.05);
            padding: 8px 30px;
            font-size: 18px;
            font-weight: 600;
            color: #d4af37;
            margin: 15px 0;
            border-radius: 4px;
            letter-spacing: 1px;
        }

        /* Internship detail rows (issue §2 Details Section) — same gold/navy design language */
        .internship-details-box {
            display: flex;
            flex-wrap: wrap;
            justify-content: center;
            align-items: baseline;
            gap: 5px 26px;
            max-width: 800px;
            margin: 4px auto;
            border: 1px solid rgba(212, 175, 55, 0.55);
            background: rgba(212, 175, 55, 0.05);
            border-radius: 6px;
            padding: 9px 18px;
            font-size: 12px;
            line-height: 1.6;
        }

        .id-row {
            white-space: nowrap;
        }

        .id-label {
            color: #94a3b8;
            text-transform: uppercase;
            font-size: 10px;
            letter-spacing: 1px;
            margin-right: 6px;
        }

        .id-value {
            color: #ffffff;
            font-weight: 600;
        }

        .duration-performance {
            font-size: 13px;
            color: #cbd5e1;
            margin-bottom: 25px;
        }

        .footer-section {
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
            padding: 0 20px;
            margin-top: 10px;
        }

        .credential-info {
            text-align: left;
            font-size: 11px;
            color: #64748b;
            line-height: 1.5;
            display: flex;
            align-items: center;
            gap: 15px;
        }

        .qr-code {
            width: 70px;
            height: 70px;
            background: white;
            padding: 5px;
            border-radius: 4px;
            display: flex;
            align-items: center;
            justify-content: center;
        }

        .signature-block {
            text-align: center;
            width: 220px;
        }

        .ceo-signature {
            width: 130px;
            height: 50px;
            object-fit: contain;
            margin-bottom: -5px;
            filter: brightness(0) invert(1);
        }

        .signature-line {
            border: none;
            border-top: 1px solid #64748b;
            margin-bottom: 8px;
            width: 100%;
        }

        .sig-title {
            font-size: 12px;
            font-weight: 600;
            color: #ffffff;
        }

        .sig-company {
            font-size: 10px;
            color: #94a3b8;
        }

        /* Badge Logo - White to match website */
        .cert-badge-logo {
            position: absolute;
            top: 35px;
            right: 45px;
            width: 75px;
            height: 75px;
            object-fit: contain;
            z-index: 10;
            filter: brightness(0) invert(1) drop-shadow(0 0 10px rgba(255, 255, 255, 0.3));
        }

        @media screen and (max-width: 860px) {
            /* Start the wider certificate at the left edge so the entire
               preview is reachable by scrolling (centered flex overflow would
               clip the left side out of the scroll range). */
            .cert-body-style { justify-content: flex-start !important; }
            .certificate-container { min-width: 860px; }
        }

        /* Landscape A4 Print Optimization */
        @media print {
            @page {
                size: A4 landscape;
                margin: 0;
            }
            body, html, #root, .min-h-screen, .container, .mx-auto, .px-4, .py-8 {
                background: #020617 !important;
                margin: 0 !important;
                padding: 0 !important;
                width: 100vw !important;
                height: 100vh !important;
                max-width: none !important;
                min-width: 0 !important;
                overflow: hidden !important;
                box-shadow: none !important;
                transform: none !important;
            }
            nav, button, .no-print, .navbar {
                display: none !important;
            }
            .print-container {
                padding: 0 !important;
                margin: 0 !important;
                width: 100vw !important;
                height: 100vh !important;
                max-width: 100vw !important;
                max-height: 100vh !important;
                display: flex !important;
                justify-content: center !important;
                align-items: center !important;
                background: #020617 !important;
                overflow: hidden !important;
                position: fixed !important;
                left: 0 !important;
                top: 0 !important;
                z-index: 9999999 !important;
            }
            .cert-body-style {
                width: 100% !important;
                height: 100% !important;
                padding: 0 !important;
                margin: 0 !important;
                display: flex !important;
                justify-content: center !important;
                align-items: center !important;
            }
            .certificate-container {
                box-shadow: none !important;
                border-width: 8px !important;
                border-color: #b392ac !important;
                width: 100% !important;
                height: 100% !important;
                max-width: 100% !important;
                max-height: 100% !important;
                padding: 40px 50px !important;
                margin: 0 !important;
                position: relative !important;
                left: auto !important;
                top: auto !important;
                background: radial-gradient(circle, #0a1128 0%, #020617 100%) !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
                page-break-inside: avoid !important;
                break-inside: avoid !important;
                display: flex !important;
                flex-direction: column !important;
                justify-content: space-between !important;
            }
        }
      `}</style>

      {/* Action Navigation Row */}
      <div className="w-full flex flex-wrap justify-between items-center gap-2 no-print">
        <button type="button"
          onClick={() => navigate(user?.role === 'ADMIN' ? '/admin' : '/dashboard')}
          className="flex items-center gap-2 text-nx-text-muted hover:text-nx-text transition text-xs font-semibold"
        >
          ← Return to Console
        </button>
        <span className="text-xs font-semibold text-nx-primary bg-nx-surface px-3 py-1 rounded-full border border-nx-border flex items-center gap-1.5 shadow">
          <ShieldCheck size={14} /> Academic Excellence Verification
        </span>
      </div>

      {/* Scoped CSS Wrapper for Montserrat.
          On narrow screens the fixed-proportion A4 certificate stays at the
          print design size inside a local horizontal scroll region (screen
          only); print/PDF output is unchanged. */}
      <div className="w-full overflow-x-auto print:overflow-visible">
      <div ref={certRef} className="cert-body-style w-full flex justify-center">
        <div className="certificate-container">
            <div className="corner top-left"></div>
            <div className="corner top-right"></div>
            <div className="corner bottom-left"></div>
            <div className="corner bottom-right"></div>

            <img src="/logo.png" alt="Edunexus Logo" width={75} height={75} decoding="async" className="cert-badge-logo" />

            <div className="content">
                <div>
                    <div className="logo-area">EDUNEXUS PRO</div>
                    <div className="sub-logo">Advanced Research & Innovation Portal</div>

                    <div className="cert-title">INTERNSHIP COMPLETION CERTIFICATE</div>
                    <div className="conferred-text">This is proudly conferred upon</div>
                </div>

                <div className="student-name">{displayData.name}</div>

                <div className="details-text">
                    This is to certify that <span className="highlight">{displayData.name}</span>,<br />
                    son/daughter of <span className="highlight">{displayData.fatherName || "N/A"}</span> of <span className="highlight">{displayData.collegeName || "N/A"}</span>, <span className="highlight">{displayData.branchName || "N/A"}</span>,<br />
                    has successfully completed the <span className="highlight">{displayData.domain || "N/A"}</span> Internship with EduNexus Pro during<br />
                    <span className="highlight">{displayData.startDate}</span> to <span className="highlight">{displayData.endDate}</span>.
                </div>

                <div>
                    <div className="course-box">{displayData.programTitle || `${displayData.domain || 'Professional'} Internship`}</div>
                </div>

                <div className="internship-details-box">
                    {detailRows.map(([label, value]) => (
                      <span className="id-row" key={label}>
                        <span className="id-label">{label}</span>
                        <span className="id-value">{value}</span>
                      </span>
                    ))}
                </div>

                <div className="duration-performance">
                    {displayData.performanceGrade ? (
                      <>PERFORMANCE REVIEW: <span className="highlight" style={{ color: '#d4af37' }}>{displayData.performanceGrade}</span></>
                    ) : (
                      <>successfully completed the prescribed internship program</>
                    )}
                </div>

                <div className="footer-section">
                    <div className="credential-info">
                        <div className="qr-code">
                            <QRCodeSVG
                              value={`${window.location.origin}/verify?id=${displayData.credentialId}`}
                              size={60}
                              level="H"
                            />
                        </div>
                        <div>
                            <strong>Credential ID:</strong> {displayData.credentialId}<br />
                            Verify credentials authenticity at:<br />
                            <span style={{ color: '#d4af37' }}>{window.location.host}/verify</span>
                            {/* Issue #101: reflect the persisted verification status on the certificate */}
                            {displayData.verificationStatus && (
                              <div style={{ marginTop: 6 }}>
                                {displayData.verificationStatus === 'VERIFIED' ? (
                                  <span style={{ color: '#4ade80', fontWeight: 700, fontSize: 10 }}>✓ VERIFIED</span>
                                ) : (
                                  <span style={{ color: '#fbbf24', fontWeight: 700, fontSize: 10 }}>⏳ PENDING — AWAITING ADMIN VERIFICATION</span>
                                )}
                              </div>
                            )}
                        </div>
                    </div>

                    <div className="signature-block">
                        <img src="/Vinayak_sign-removebg-preview.png" alt="Vinayak Singh Signature" loading="lazy" decoding="async" className="ceo-signature" />
                        <hr className="signature-line" />
                        <div className="sig-title">Vinayak Singh</div>
                        <div className="sig-company">CEO & Co-Founder, EduNexus Pro</div>
                    </div>
                </div>
            </div>
        </div>
      </div>
      </div>

      {/* Action Printing controls */}
      <div className="w-full flex flex-col items-center gap-4 no-print pt-2">
        <div className="bg-nx-accent/10 border border-nx-accent/40 rounded-2xl p-4 max-w-xl text-center space-y-2">
          <p className="text-[11px] text-nx-primary font-semibold flex items-center justify-center gap-1.5">
            ⚠️ Certificate Download Instructions
          </p>
          <p className="text-xs text-nx-text-muted leading-relaxed">
            Please use a <strong>Desktop or Laptop computer</strong> to download the certificate.
            When the print dialog opens, set the layout orientation to <strong>Landscape (A4)</strong> and check the
            <strong>"Background graphics"</strong> option for high-resolution graphics formatting.
            Mobile download is not supported.
          </p>
        </div>
        {pdfError && <p className="text-xs text-red-400 font-bold">{pdfError}</p>}
        <div className="flex flex-wrap gap-3 justify-center">
          <button type="button"
            onClick={handleDownloadPdf}
            disabled={downloadingPdf || !internshipId || displayData.credentialId === '—'}
            className="bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 px-8 py-3 rounded-xl font-bold flex items-center gap-2 shadow-lg transition text-sm active:scale-95"
          >
            <Download size={18} /> {downloadingPdf ? 'Generating PDF…' : 'Download PDF Certificate'}
          </button>
          <button type="button"
            onClick={() => window.print()}
            className="bg-amber-500 hover:bg-amber-600 text-slate-950 px-8 py-3 rounded-xl font-bold flex items-center gap-2 shadow-lg transition text-sm active:scale-95 shadow-amber-500/10"
          >
            <Printer size={18} /> Print / Export PDF Certificate
          </button>
        </div>
      </div>
    </div>
  );
};

export default InternshipCertificate;
