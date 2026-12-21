import { Link } from 'react-router-dom';
import BackButton from '../components/atoms/BackButton';
import { BookOpen, Award, ShieldCheck, Target, Zap, FileCode2, Users } from 'lucide-react';
import InternshipPrograms from '../components/organisms/InternshipPrograms';

/**
 * TASK 7 — Public "Internship & Industrial Training" page.
 * Honest description of what EduNexus Pro actually offers (industrial training
 * curriculums, hands-on projects, verifiable completion certificates). No fake
 * numbers, no accreditation claims — just the real training model.
 */
const Internship = () => {
  return (
    <div className="min-h-screen bg-nx-bg text-nx-text py-12 px-4 sm:px-6 lg:px-8 selection:bg-blue-500/20 selection:text-nx-signal">
      <div className="max-w-3xl mx-auto space-y-10">

        {/* Navigation */}
        <div className="flex justify-between items-center border-b border-nx-border pb-4">
          <BackButton />
          <span className="text-[12px] font-semibold text-nx-signal bg-nx-signal/10 border border-nx-signal/30 px-2.5 py-0.5 rounded-full">
            Internship
          </span>
        </div>

        {/* Header Hero */}
        <div className="space-y-4 text-center sm:text-left">
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-nx-text leading-none">
            Industrial Training
            <br />
            <span className="text-nx-primary">
              &amp; Internship Experience
            </span>
          </h1>
          <p className="text-nx-text-muted text-sm sm:text-base max-w-2xl leading-relaxed">
            Hands-on, project-based industrial training designed for engineering students —
            from programming and embedded systems to office productivity and ITI trade skills.
          </p>
        </div>

        {/* Available Internship Programs — real, open programs from the API */}
        <InternshipPrograms />

        {/* What you actually get */}
        <div className="bg-nx-surface border border-nx-border rounded-3xl p-6 sm:p-10 space-y-8 backdrop-blur-sm relative overflow-hidden">
          <div className="absolute -right-16 -top-16 w-36 h-36 bg-blue-500/5 rounded-full blur-2xl" />
          <div className="absolute -left-16 -bottom-16 w-36 h-36 bg-emerald-500/5 rounded-full blur-2xl" />

          <div className="space-y-4">
            <h2 className="text-xl sm:text-2xl font-bold text-nx-text flex items-center gap-3">
              <Target size={22} className="text-nx-signal" />
              What the Training Includes
            </h2>
            <p className="text-nx-text-muted text-sm sm:text-base leading-relaxed">
              Every EduNexus Pro training track is a structured industrial curriculum: guided modules,
              hands-on labs and sandboxes, topic quizzes, and a final project submission. Complete the
              track and pay the one-time credential fee to unlock your verifiable course-completion certificate.
            </p>
          </div>

          <hr className="border-nx-border" />

          <div className="grid gap-6 sm:grid-cols-2">

            <div className="p-5 rounded-2xl bg-nx-surface border border-nx-border space-y-3 hover:border-nx-border-strong hover:bg-nx-surface transition-all duration-300">
              <div className="p-2.5 bg-nx-signal/10 border border-nx-signal/30 text-nx-signal rounded-xl w-fit">
                <BookOpen size={20} />
              </div>
              <h3 className="font-bold text-nx-text text-base">Guided Curriculum</h3>
              <p className="text-nx-text-muted text-xs sm:text-sm leading-relaxed">
                Step-by-step modules with industry-relevant topics, ordered so you build one skill on top of the next.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-nx-surface border border-nx-border space-y-3 hover:border-nx-border-strong hover:bg-nx-surface transition-all duration-300">
              <div className="p-2.5 bg-nx-success/10 border border-nx-success/30 text-nx-success rounded-xl w-fit">
                <Award size={20} />
              </div>
              <h3 className="font-bold text-nx-text text-base">Verifiable Certificate</h3>
              <p className="text-nx-text-muted text-xs sm:text-sm leading-relaxed">
                Course-completion certificate with a unique credential ID and QR code — anyone can verify it on the public verification page.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-nx-surface border border-nx-border space-y-3 hover:border-nx-border-strong hover:bg-nx-surface transition-all duration-300">
              <div className="p-2.5 bg-nx-signal/10 border border-nx-signal/30 text-nx-signal rounded-xl w-fit">
                <Zap size={20} />
              </div>
              <h3 className="font-bold text-nx-text text-base">Hands-On Labs &amp; Sandboxes</h3>
              <p className="text-nx-text-muted text-xs sm:text-sm leading-relaxed">
                Interactive circuit simulators, code sandboxes, and project submissions on embedded, IoT, and programming tracks.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-nx-surface border border-nx-border space-y-3 hover:border-nx-border-strong hover:bg-nx-surface transition-all duration-300">
              <div className="p-2.5 bg-nx-accent/10 border border-nx-accent/40 text-nx-primary rounded-xl w-fit">
                <ShieldCheck size={20} />
              </div>
              <h3 className="font-bold text-nx-text text-base">Secure Verification</h3>
              <p className="text-nx-text-muted text-xs sm:text-sm leading-relaxed">
                Every credential carries a unique code that is checked against the registry before it displays as verified.
              </p>
            </div>
          </div>
        </div>

        {/* Next steps */}
        <div className="grid gap-6 sm:grid-cols-3">
          <div className="p-5 rounded-2xl bg-nx-surface border border-nx-border space-y-3">
            <div className="p-2.5 bg-nx-signal/10 border border-nx-signal/30 text-nx-signal rounded-xl w-fit"><Users size={20} /></div>
            <h3 className="font-bold text-nx-text text-sm">1 · Pick a Track</h3>
            <p className="text-nx-text-muted text-xs leading-relaxed">Browse the catalog and choose the training path that fits your goal.</p>
            <Link to="/courses" className="inline-block text-xs font-bold text-nx-signal hover:text-nx-signal uppercase tracking-wider transition-colors">
              Explore Courses →
            </Link>
          </div>
          <div className="p-5 rounded-2xl bg-nx-surface border border-nx-border space-y-3">
            <div className="p-2.5 bg-nx-success/10 border border-nx-success/30 text-nx-success rounded-xl w-fit"><FileCode2 size={20} /></div>
            <h3 className="font-bold text-nx-text text-sm">2 · Learn &amp; Build</h3>
            <p className="text-nx-text-muted text-xs leading-relaxed">Work through modules, pass quizzes, and submit your final project.</p>
          </div>
          <div className="p-5 rounded-2xl bg-nx-surface border border-nx-border space-y-3">
            <div className="p-2.5 bg-nx-accent/10 border border-nx-accent/40 text-nx-primary rounded-xl w-fit"><Award size={20} /></div>
            <h3 className="font-bold text-nx-text text-sm">3 · Unlock &amp; Verify</h3>
            <p className="text-nx-text-muted text-xs leading-relaxed">Unlock your certificate, then let anyone verify it with its credential ID or QR.</p>
            <Link to="/verify" className="inline-block text-xs font-bold text-nx-signal hover:text-nx-signal uppercase tracking-wider transition-colors">
              Verify a Certificate →
            </Link>
          </div>
        </div>

        {/* CTA */}
        <div className="rounded-3xl border border-nx-border bg-nx-surface p-6 sm:p-8 text-center space-y-4">
          <h2 className="text-xl sm:text-2xl font-bold text-nx-text">Ready to start your industrial training?</h2>
          <p className="text-nx-text-muted text-sm">Create a free account and begin your first track today.</p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link to="/register">
              <span className="inline-block px-6 py-3 rounded-xl bg-nx-accent hover:bg-nx-accent-strong text-nx-on-accent font-bold text-sm px-6 py-3 rounded-nx-control transition-colors">
                Get Started — Free
              </span>
            </Link>
            <Link to="/courses">
              <span className="inline-block px-6 py-3 rounded-xl border border-nx-border-strong text-nx-text font-bold text-sm px-6 py-3 rounded-nx-control hover:bg-nx-raised transition-colors">
                Browse Courses
              </span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Internship;
