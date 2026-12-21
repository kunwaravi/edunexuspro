import BackButton from '../components/atoms/BackButton';
import { Scale, ShieldAlert, BookOpen, Award, Shield, FileEdit } from 'lucide-react';

const Terms = () => {
  return (
    <div className="min-h-screen bg-nx-bg text-nx-text py-12 px-4 sm:px-6 lg:px-8 selection:bg-emerald-500/20 selection:text-emerald-300">
      <div className="max-w-3xl mx-auto space-y-8">
        
        {/* Navigation */}
        <div className="flex justify-between items-center border-b border-nx-border pb-4">
          <BackButton />
          <span className="text-[12px] font-semibold text-nx-success bg-emerald-950/30 border border-emerald-900/40 px-2.5 py-0.5 rounded-full">
            Terms of Service
          </span>
        </div>

        {/* Header */}
        <div className="space-y-2">
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-nx-text">
            Terms & <span className="text-nx-signal">Conditions</span>
          </h1>
          <p className="text-nx-text-muted text-xs font-medium uppercase tracking-wider">
            Last Updated: June 2026 • EduNexus Pro
          </p>
        </div>

        {/* Content Card */}
        <div className="bg-nx-surface border border-nx-border rounded-2xl p-6 sm:p-8 space-y-6 backdrop-blur-sm">
          
          {/* 1. Agreement to Terms */}
          <div className="space-y-2">
            <h2 className="text-lg font-bold text-nx-text flex items-center gap-2">
              <Scale size={18} className="text-nx-signal" />
              1. Agreement to Terms
            </h2>
            <p className="text-nx-text-muted text-xs sm:text-sm leading-relaxed">
              By accessing, browsing, registering, or using the <strong>EduNexus Pro</strong> website, you acknowledge that you have read, understood, and agree to be bound by these Terms and Conditions. If you do not agree to these terms, you are not authorized to use this platform.
            </p>
          </div>

          {/* 2. Course Access & Account Policy */}
          <div className="space-y-2">
            <h2 className="text-lg font-bold text-nx-text flex items-center gap-2">
              <Shield size={18} className="text-nx-signal" />
              2. Student Access & Account Sharing
            </h2>
            <p className="text-nx-text-muted text-xs sm:text-sm leading-relaxed">
              Course access is granted exclusively to the registered student who purchased the program. Account sharing is <strong>strictly prohibited</strong>. Any attempt to share credentials, distribute login details, or bypass security validation to allow concurrent usage will result in immediate account suspension, access revocation, and invalidation of any certificates earned.
            </p>
          </div>

          {/* 3. Intellectual Property */}
          <div className="space-y-2">
            <h2 className="text-lg font-bold text-nx-text flex items-center gap-2">
              <BookOpen size={18} className="text-nx-signal" />
              3. Copyright & Intellectual Property
            </h2>
            <p className="text-nx-text-muted text-xs sm:text-sm leading-relaxed">
              All learning resources, videos, slides, source codes, practice arena materials, quiz banks, and documentation provided on this platform are the exclusive intellectual property of <strong>EduNexus Pro</strong>. Copying, recording, screen-capturing, republishing, uploading, distributing, or selling any course content online or offline is strictly prohibited and may attract legal action.
            </p>
          </div>

          {/* 4. Certification Policy */}
          <div className="space-y-2">
            <h2 className="text-lg font-bold text-nx-text flex items-center gap-2">
              <Award size={18} className="text-nx-signal" />
              4. Certification Policy
            </h2>
            <p className="text-nx-text-muted text-xs sm:text-sm leading-relaxed">
              Course Completion Certificates are issued only after the student has successfully completed the required training modules, answered mandatory topics, passed corresponding quizzes, and cleared the internal payment verification audit. Certificates contain a unique ID that remains verifiable live on our database.
            </p>
          </div>

          {/* 5. Policy Updates & Pricing */}
          <div className="space-y-2">
            <h2 className="text-lg font-bold text-nx-text flex items-center gap-2">
              <FileEdit size={18} className="text-nx-signal" />
              5. Right to Update Content & Pricing
            </h2>
            <p className="text-nx-text-muted text-xs sm:text-sm leading-relaxed">
              <strong>EduNexus Pro</strong> reserves the right to update, modify, or discontinue course curriculum, training tracks, pricing details, and policies at any time without prior notice.
            </p>
          </div>

          {/* 6. Misuse & Termination */}
          <div className="space-y-2">
            <h2 className="text-lg font-bold text-nx-text flex items-center gap-2">
              <ShieldAlert size={18} className="text-nx-signal" />
              6. Misuse & Account Termination
            </h2>
            <p className="text-nx-text-muted text-xs sm:text-sm leading-relaxed">
              Any misuse of the platform (including spamming, entering fake UTR payment reference numbers, attempting code injection/SQL injection, harassing support staff, or copying intellectual property) will lead to immediate account suspension or permanent termination of access with no refund eligibility.
            </p>
          </div>

        </div>

      </div>
    </div>
  );
};

export default Terms;
